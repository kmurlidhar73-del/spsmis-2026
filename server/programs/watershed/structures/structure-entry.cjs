const express = require('express')

// Structure Entry (Watershed): the construction record kept after an
// estimate is sanctioned. Contour Bund (202) is the first structure.
//
// One structure = one ORIGINAL estimate (the "root"). A revision of the
// estimate belongs to the same structure, so nothing typed here is lost
// when an estimate is revised. The ESTIMATED numbers are never copied: they
// are read, every time, from the latest SANCTIONED revision. Only the
// ACTUAL numbers and the actual participants are saved here.
//
// Tables: structure_contour_bund, structure_participants (migration 041).
module.exports = function (pool) {
  const router = express.Router()

  const maxId = 9223372036854775807n

  // Basic Details, Participants, Overview and Comparison work for EVERY
  // structure (they use the common estimate fields). Technical Details
  // exist only for the structures listed here.
  const TECHNICAL = ['202']

  // Structures whose participants have a Length (the others have none).
  const LENGTH = ['201', '202', '203', '210', '211']

  // The construction starts once the estimate is administratively
  // sanctioned (or approved by the Competent Authority).
  const SANCTIONED = [
    'administratively_sanctioned',
    'pending_competent_authority',
    'approved_by_competent_authority',
  ]

  const MAX_PARTICIPANTS = 50

  function validId(value) {
    return (
      typeof value === 'string' &&
      /^[1-9]\d*$/.test(value) &&
      BigInt(value) <= maxId
    )
  }

  function httpError(http, message) {
    const error = new Error(message)
    error.http = http
    return error
  }

  function handleError(error, res) {
    if (error.http) {
      return res.status(error.http).json({ message: error.message })
    }

    if (error.code === '23514') {
      return res
        .status(400)
        .json({ message: 'A value is outside the allowed range.' })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message: 'A selected Land Record or Participant no longer exists.',
      })
    }

    if (error.code === '23505') {
      return res.status(400).json({
        message: 'The same Land Record is used in more than one row.',
      })
    }

    console.error('Structure Entry failed. Code:', error.code)
    res.status(500).json({ message: 'Structure Entry failed. Please try again.' })
  }

  async function inTransaction(work) {
    const client = await pool.connect()

    try {
      await client.query('BEGIN')
      const result = await work(client)
      await client.query('COMMIT')
      return result
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {})
      throw error
    } finally {
      client.release()
    }
  }

  // ===== Section 1: finding the structure ==============================

  // The estimate that counts for a structure: the latest SANCTIONED
  // revision of the root of the estimate with this id.
  const currentSql = `
    SELECT cur.*
    FROM public.watershed_estimates src
    JOIN public.watershed_estimates cur
      ON COALESCE(cur.revision_of, cur.id) = COALESCE(src.revision_of, src.id)
    WHERE src.id = $1 AND cur.status = ANY($2::text[])
    ORDER BY cur.revision_no DESC
    LIMIT 1`

  async function currentEstimate(db, id) {
    const result = await db.query(currentSql, [id, SANCTIONED])
    const row = result.rows[0]

    if (row) {
      const added = await db.query(
        'SELECT 1 FROM public.structure_register WHERE estimate_id = $1',
        [rootOf(row)]
      )

      if (added.rows.length === 0) {
        throw httpError(404, 'This structure has not been added yet.')
      }
    }

    if (!row) {
      throw httpError(
        404,
        'This structure is not sanctioned yet, or the estimate was cancelled.'
      )
    }

    return row
  }

  function rootOf(row) {
    return String(row.revision_of ?? row.id)
  }

  // ===== Section 2: the list ===========================================
  // One row per structure, in the shape of the Find Structure window.

  router.get('/', async (req, res) => {
    const locationId = String(req.query.locationId ?? '')

    if (!validId(locationId)) {
      return res.status(400).json({ message: 'Invalid Location.' })
    }

    try {
      const result = await pool.query(
        `SELECT DISTINCT ON (COALESCE(e.revision_of, e.id))
                e.id::text AS id,
                public.estimate_display_code(e.id) AS "spsCode",
                e.status,
                e.structure_code AS "structureCode",
                s.name AS "structureName",
                e.work_name AS "workName",
                v.name AS "villageName",
                p.name AS "panchayatName",
                lr.khasra_no AS "khasraNo",
                lr.land_owner AS "landOwner",
                e.grand_total::text AS "grandTotal",
                e.sanction_number AS "sanctionNumber",
                e.ts_at AS "technicalSanctionAt",
                e.as_at AS "administrativeSanctionAt",
                CASE WHEN mb.work_completed THEN 'completed'
                     ELSE 'ongoing' END AS "workStatus"
         FROM public.watershed_estimates e
         JOIN public.watershed_structures s ON s.code = e.structure_code
         JOIN public.villages v ON v.id = e.village_id
         JOIN public.panchayats p ON p.id = v.panchayat_id
         LEFT JOIN public.land_records lr ON lr.id = e.land_record_id
         LEFT JOIN public.structure_measurement_book mb
           ON mb.estimate_id = COALESCE(e.revision_of, e.id)
         WHERE e.location_id = $1
           AND e.status = ANY($2::text[])
           AND EXISTS (
             SELECT 1 FROM public.structure_register r
             WHERE r.estimate_id = COALESCE(e.revision_of, e.id)
           )
         ORDER BY COALESCE(e.revision_of, e.id), e.revision_no DESC`,
        [locationId, SANCTIONED]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  // ===== Section 2b: Add Structure =====================================
  // Estimates that are READY for construction and not added yet:
  //   - up to the Competent Authority limit (20 lakh): administratively
  //     sanctioned at SPS level is enough
  //   - above the limit: approved by the Competent Authority as well
  // For a revised estimate the latest sanctioned revision counts.

  async function limitAmount(db) {
    const row = await db.query(
      `SELECT value FROM public.system_settings
       WHERE key = 'competent_authority_limit'`
    )
    const value = Number(row.rows[0]?.value)

    return Number.isFinite(value) && value > 0 ? value : 2000000
  }

  const addableSql = `
    SELECT DISTINCT ON (COALESCE(e.revision_of, e.id))
           e.id::text AS id,
           COALESCE(e.revision_of, e.id)::text AS "rootId",
           public.estimate_display_code(e.id) AS "spsCode",
           e.status,
           e.structure_code AS "structureCode",
           s.name AS "structureName",
           e.work_name AS "workName",
           v.name AS "villageName",
           p.name AS "panchayatName",
           lr.khasra_no AS "khasraNo",
           lr.land_owner AS "landOwner",
           e.grand_total::text AS "grandTotal",
           e.sanction_number AS "sanctionNumber",
           e.ts_at AS "technicalSanctionAt",
           e.as_at AS "administrativeSanctionAt"
    FROM public.watershed_estimates e
    JOIN public.watershed_structures s ON s.code = e.structure_code
    JOIN public.villages v ON v.id = e.village_id
    JOIN public.panchayats p ON p.id = v.panchayat_id
    LEFT JOIN public.land_records lr ON lr.id = e.land_record_id
    WHERE e.location_id = $1
      AND e.status = ANY($2::text[])
      AND NOT EXISTS (
        SELECT 1 FROM public.structure_register r
        WHERE r.estimate_id = COALESCE(e.revision_of, e.id)
      )
    ORDER BY COALESCE(e.revision_of, e.id), e.revision_no DESC`

  function isReady(row, limit) {
    return (
      row.status === 'approved_by_competent_authority' ||
      (row.status === 'administratively_sanctioned' &&
        Number(row.grandTotal) <= limit)
    )
  }

  router.get('/addable', async (req, res) => {
    const locationId = String(req.query.locationId ?? '')

    if (!validId(locationId)) {
      return res.status(400).json({ message: 'Invalid Location.' })
    }

    try {
      const limit = await limitAmount(pool)
      const result = await pool.query(addableSql, [locationId, SANCTIONED])

      res.json(
        result.rows
          .filter((row) => isReady(row, limit))
          .map((row) => ({ ...row, workStatus: '' }))
      )
    } catch (error) {
      handleError(error, res)
    }
  })

  router.post('/add', async (req, res) => {
    const locationId = String(req.body?.locationId ?? '')
    const estimateId = String(req.body?.estimateId ?? '')

    if (!validId(locationId) || !validId(estimateId)) {
      return res.status(400).json({ message: 'Invalid structure.' })
    }

    try {
      const limit = await limitAmount(pool)
      const result = await pool.query(addableSql, [locationId, SANCTIONED])
      const row = result.rows.find(
        (item) => item.id === estimateId || item.rootId === estimateId
      )

      if (!row || !isReady(row, limit)) {
        throw httpError(
          400,
          'This estimate is not ready for construction, or it is already added.'
        )
      }

      await pool.query(
        `INSERT INTO public.structure_register (estimate_id, added_by)
         VALUES ($1, $2)
         ON CONFLICT (estimate_id) DO NOTHING`,
        [row.rootId, req.user?.id ?? null]
      )

      res.status(201).json({ id: row.id })
    } catch (error) {
      handleError(error, res)
    }
  })

  // ===== Section 3: one structure ======================================

  const ACTUAL_KEYS = [
    ['areaHa', 'area_ha'],
    ['topWidth', 'top_width_m'],
    ['usSlope', 'us_slope'],
    ['dsSlope', 'ds_slope'],
    ['height', 'height_m'],
    ['outletNumber', 'outlet_number'],
    ['averageSlopePct', 'average_slope_pct'],
  ]

  // What the Labour tab shows for one person (read from the Member).
  const LABOUR_COLUMNS = `
    m.id::text AS "memberId",
    m.name,
    m.father_husband_name AS "fatherHusbandName",
    v.name AS "villageName",
    m.location_id::text AS "locationId",
    l.name AS "locationName",
    m.member_sssm_id AS "memberSssmId",
    m.job_card_member_id AS "jobCardMemberId",
    m.account_number AS "accountNumber"
  `

  // Started = any Actual number or participant is saved. (Measurement
  // Book entries and payments will be added to this check when built.)
  async function isStarted(db, root) {
    const found = await db.query(
      `SELECT EXISTS (SELECT 1 FROM public.structure_contour_bund WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_participants WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_labour WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_payments WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.purchases WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_contributions WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_measurement_book WHERE estimate_id = $1)
              AS started`,
      [root]
    )

    return found.rows[0].started
  }

  async function workStatusOf(root) {
    const row = await pool.query(
      `SELECT work_completed FROM public.structure_measurement_book
       WHERE estimate_id = $1`,
      [root]
    )

    return row.rows[0]?.work_completed ? 'completed' : 'ongoing'
  }

  async function loadStructure(id) {
    const cur = await currentEstimate(pool, id)
    const root = rootOf(cur)

    const head = await pool.query(
      `SELECT public.estimate_display_code(e.id) AS "spsCode",
              e.id::text AS "estimateId",
              e.revision_no AS "revisionNo",
              e.status,
              e.structure_code AS "structureCode",
              s.name AS "structureName",
              e.location_id::text AS "locationId",
              e.village_id::text AS "villageId",
              v.name AS "villageName",
              p.name AS "panchayatName",
              e.project_id::text AS "projectId",
              e.project_name AS "projectName",
              f.name AS "funderName",
              e.work_name AS "workName",
              e.sanction_number AS "sanctionNumber",
              e.ts_at AS "technicalSanctionAt",
              e.as_at AS "administrativeSanctionAt",
              e.ca_at AS "competentApprovalAt",
              e.grand_total::text AS "grandTotal",
              trim_scale(e.labour_cost)::text AS "labourCost",
              trim_scale(e.wage_rate)::text AS "wageRate",
              trim_scale(e.community_contribution)::text AS "communityContribution",
              trim_scale(e.co_fund_amount)::text AS "coFundAmount",
              (SELECT cp.name FROM public.watershed_projects cp
                WHERE cp.id = e.co_project_id) AS "coProjectName"
       FROM public.watershed_estimates e
       JOIN public.watershed_structures s ON s.code = e.structure_code
       JOIN public.villages v ON v.id = e.village_id
       JOIN public.panchayats p ON p.id = v.panchayat_id
       LEFT JOIN public.funders f ON f.id = e.funder_id
       WHERE e.id = $1`,
      [cur.id]
    )

    const hasTechnical = TECHNICAL.includes(cur.structure_code)

    // Estimated technical numbers: the sanctioned estimate's own table.
    const est = hasTechnical
      ? await pool.query(
      `SELECT trim_scale(area_ha)::text AS "areaHa",
              trim_scale(total_length_m)::text AS "totalLength",
              trim_scale(top_width_m)::text AS "topWidth",
              trim_scale(us_slope)::text AS "usSlope",
              trim_scale(ds_slope)::text AS "dsSlope",
              trim_scale(height_m)::text AS "height",
              outlet_number::text AS "outletNumber",
              trim_scale(average_slope_pct)::text AS "averageSlopePct"
       FROM public.estimate_contour_bund WHERE estimate_id = $1`,
          [cur.id]
        )
      : { rows: [] }

    const estimated = {}
    for (const key of [
      'areaHa',
      'totalLength',
      'topWidth',
      'usSlope',
      'dsSlope',
      'height',
      'outletNumber',
      'averageSlopePct',
    ]) {
      estimated[key] = est.rows[0]?.[key] ?? ''
    }

    const estimatedParticipants = await pool.query(
      `SELECT participant_type AS type,
              trim_scale(length_m)::text AS length
       FROM public.estimate_participants
       WHERE estimate_id = $1 ORDER BY row_no`,
      [cur.id]
    )

    const act = hasTechnical
      ? await pool.query(
      `SELECT ${ACTUAL_KEYS.map(
        ([key, column]) =>
          column === 'outlet_number'
            ? `outlet_number::text AS "${key}"`
            : `trim_scale(${column})::text AS "${key}"`
      ).join(', ')}, updated_at AS "updatedAt"
       FROM public.structure_contour_bund WHERE estimate_id = $1`,
          [root]
        )
      : { rows: [] }

    const actual = {}
    for (const [key] of ACTUAL_KEYS) actual[key] = act.rows[0]?.[key] ?? ''

    const people = await pool.query(
      `SELECT land_record_id::text AS "landRecordId",
              member_id::text AS "memberId",
              participant_type AS type,
              trim_scale(length_m)::text AS length,
              trim_scale(latitude)::text AS latitude,
              trim_scale(longitude)::text AS longitude
       FROM public.structure_participants
       WHERE estimate_id = $1 ORDER BY row_no`,
      [root]
    )

    // Labour (workers of this structure), saved as Member ids only; the
    // screen reads the Member's name, IDs and account from the Member list.
    const labour = await pool.query(
      `SELECT ${LABOUR_COLUMNS}
       FROM public.structure_labour sl
       JOIN public.members m ON m.id = sl.member_id
       JOIN public.households h ON h.id = m.household_id
       JOIN public.villages v ON v.id = h.village_id
       JOIN public.locations l ON l.id = m.location_id
       WHERE sl.estimate_id = $1
       ORDER BY m.name, m.father_husband_name, m.id`,
      [root]
    )

    return {
      rootId: root,
      labour: labour.rows,
      ...head.rows[0],
      canRemove: !(await isStarted(pool, root)),
      workStatus: (await workStatusOf(root)),
      hasTechnical,
      hasLength: LENGTH.includes(cur.structure_code),
      estimated,
      estimatedParticipants: estimatedParticipants.rows.map((row) => ({
        type: row.type ?? '',
        length: row.length ?? '',
      })),
      actual,
      participants: people.rows.map((row) => ({
        landRecordId: row.landRecordId ?? '',
        memberId: row.memberId ?? '',
        type: row.type ?? '',
        length: row.length ?? '',
        latitude: row.latitude ?? '',
        longitude: row.longitude ?? '',
      })),
      actualSavedAt: act.rows[0]?.updatedAt ?? null,
    }
  }

  // Remove a structure that is not started (no Actual number, no
  // participant). Later also: no Measurement Book entry, no payment.
  router.delete('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid structure.' })
    }

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)
        const root = rootOf(cur)

        if (await isStarted(client, root)) {
          throw httpError(
            409,
            'This structure is started, so it cannot be removed.'
          )
        }

        await client.query(
          'DELETE FROM public.structure_register WHERE estimate_id = $1',
          [root]
        )
      })

      res.json({ ok: true })
    } catch (error) {
      handleError(error, res)
    }
  })

  router.get('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    try {
      res.json(await loadStructure(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ===== Section 4: saving the Technical Details =======================

  // [key, label, maximum, whole number only?]  (minimum is always 0)
  const ACTUAL_NUMBERS = [
    ['areaHa', 'Area treated (ha)', 1000000],
    ['topWidth', 'Top width (m)', 100],
    ['usSlope', 'Upstream slope', 100],
    ['dsSlope', 'Downstream slope', 100],
    ['height', 'Height (m)', 100],
    ['outletNumber', 'Number of stone outlets', 100000, true],
    ['averageSlopePct', 'Average slope of field (%)', 100],
  ]

  function readActual(body) {
    const values = {}

    for (const [key, label, maximum, whole] of ACTUAL_NUMBERS) {
      const raw = body?.[key]
      const value = raw === undefined || raw === null ? '' : String(raw).trim()

      if (value === '') {
        values[key] = null
        continue
      }

      const pattern = whole ? /^\d+$/ : /^\d+(\.\d{1,4})?$/

      if (!pattern.test(value)) {
        return {
          error: whole
            ? `${label} must be a whole number, zero or more.`
            : `${label} must be a number, zero or more (up to 4 decimals).`,
        }
      }

      if (Number(value) > maximum) {
        return { error: `${label} cannot be more than ${maximum}.` }
      }

      values[key] = value
    }

    return { values }
  }

  async function filterColumns(client, root) {
    const result = await client.query(
      `SELECT structure_code, location_sps_code, village_census_code,
              village_id::text AS village_id
       FROM public.watershed_estimates WHERE id = $1`,
      [root]
    )

    return result.rows[0]
  }

  router.put('/:id/technical', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    const parsed = readActual(req.body)

    if (parsed.error) return res.status(400).json({ message: parsed.error })

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)

        if (!TECHNICAL.includes(cur.structure_code)) {
          throw httpError(
            400,
            'Technical Details are not ready for this structure yet.'
          )
        }

        const root = rootOf(cur)
        const filter = await filterColumns(client, root)

        await client.query(
          `INSERT INTO public.structure_contour_bund
             (estimate_id, location_sps_code, village_census_code, village_id,
              structure_code, ${ACTUAL_KEYS.map(([, c]) => c).join(', ')},
              updated_by, updated_at)
           VALUES ($1, $2, $3, $4, $5, ${ACTUAL_KEYS.map(
             (_, i) => `$${i + 6}`
           ).join(', ')}, $${ACTUAL_KEYS.length + 6}, NOW())
           ON CONFLICT (estimate_id) DO UPDATE SET
             ${ACTUAL_KEYS.map(([, c]) => `${c} = EXCLUDED.${c}`).join(', ')},
             updated_by = EXCLUDED.updated_by,
             updated_at = NOW()`,
          [
            root,
            filter.location_sps_code,
            filter.village_census_code,
            filter.village_id,
            filter.structure_code,
            ...ACTUAL_KEYS.map(([key]) => parsed.values[key]),
            req.user?.id ?? null,
          ]
        )
      })

      res.json(await loadStructure(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ===== Section 5: saving the Participants ============================

  function parseCoordinate(raw, label, limit) {
    const value = raw === undefined || raw === null ? '' : String(raw).trim()

    if (value === '') return { value: null }

    if (!/^-?\d+(\.\d+)?$/.test(value) || Math.abs(Number(value)) > limit) {
      return {
        error: `${label} must be a decimal number between -${limit} and ${limit}.`,
      }
    }

    return { value: Number(value).toFixed(8).replace(/\.?0+$/, '') }
  }

  function optionalId(value) {
    if (value === undefined || value === null || value === '') return null
    return String(value)
  }

  function readParticipants(raw) {
    if (raw === undefined || raw === null) return { rows: [] }

    if (!Array.isArray(raw)) {
      return { error: 'The Participant List is not valid.' }
    }

    if (raw.length > MAX_PARTICIPANTS) {
      return {
        error: `A Participant List can have at most ${MAX_PARTICIPANTS} rows.`,
      }
    }

    const rows = []
    const usedLand = new Set()

    for (let index = 0; index < raw.length; index += 1) {
      const item = raw[index]
      const number = index + 1

      const landRecordId = optionalId(item?.landRecordId)
      if (landRecordId !== null && !validId(landRecordId)) {
        return { error: `Participant ${number}: choose a valid Land Record.` }
      }

      if (landRecordId !== null) {
        if (usedLand.has(landRecordId)) {
          return {
            error: `Participant ${number}: this Land Record is already used in another row.`,
          }
        }

        usedLand.add(landRecordId)
      }

      const memberId = optionalId(item?.memberId)
      if (memberId !== null && !validId(memberId)) {
        return { error: `Participant ${number}: choose a valid Participant.` }
      }

      const type = String(item?.type ?? '').trim()
      if (type !== '' && type !== 'direct' && type !== 'indirect') {
        return { error: `Participant ${number}: choose Direct or Indirect.` }
      }

      const lengthRaw =
        item?.length === undefined || item?.length === null
          ? ''
          : String(item.length).trim()

      if (
        lengthRaw !== '' &&
        (!/^\d+(\.\d+)?$/.test(lengthRaw) || Number(lengthRaw) > 10000000)
      ) {
        return {
          error: `Participant ${number}: Length must be a number, zero or more.`,
        }
      }

      const latitude = parseCoordinate(
        item?.latitude,
        `Participant ${number}: Latitude`,
        90
      )
      if (latitude.error) return { error: latitude.error }

      const longitude = parseCoordinate(
        item?.longitude,
        `Participant ${number}: Longitude`,
        180
      )
      if (longitude.error) return { error: longitude.error }

      rows.push({
        landRecordId: landRecordId ?? '',
        memberId: memberId ?? '',
        type,
        length: lengthRaw,
        latitude: latitude.value ?? '',
        longitude: longitude.value ?? '',
      })
    }

    return { rows }
  }

  router.put('/:id/participants', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    const parsed = readParticipants(req.body?.participants)

    if (parsed.error) return res.status(400).json({ message: parsed.error })

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)
        const root = rootOf(cur)
        const filter = await filterColumns(client, root)
        const locationId = String(cur.location_id)

        const landIds = parsed.rows
          .map((row) => row.landRecordId)
          .filter((id) => id !== '')

        if (landIds.length > 0) {
          const lands = await client.query(
            `SELECT id FROM public.land_records
             WHERE id = ANY($1::bigint[]) AND location_id = $2`,
            [landIds, locationId]
          )

          if (lands.rows.length !== landIds.length) {
            throw httpError(
              400,
              'A Land Record in the Participant List does not belong to this Location.'
            )
          }
        }

        const memberIds = [
          ...new Set(
            parsed.rows.map((row) => row.memberId).filter((id) => id !== '')
          ),
        ]

        if (memberIds.length > 0) {
          const found = await client.query(
            `SELECT id FROM public.members
             WHERE id = ANY($1::bigint[]) AND location_id = $2`,
            [memberIds, locationId]
          )

          if (found.rows.length !== memberIds.length) {
            throw httpError(
              400,
              'A Participant in the Participant List does not belong to this Location.'
            )
          }
        }

        await client.query(
          'DELETE FROM public.structure_participants WHERE estimate_id = $1',
          [root]
        )

        const empty = (value) => (value === '' ? null : value)

        for (let index = 0; index < parsed.rows.length; index += 1) {
          const row = parsed.rows[index]

          await client.query(
            `INSERT INTO public.structure_participants
               (estimate_id, location_sps_code, village_census_code,
                village_id, structure_code, row_no, member_id,
                participant_type, land_record_id, length_m, latitude,
                longitude)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
            [
              root,
              filter.location_sps_code,
              filter.village_census_code,
              filter.village_id,
              filter.structure_code,
              index + 1,
              empty(row.memberId),
              empty(row.type),
              empty(row.landRecordId),
              LENGTH.includes(cur.structure_code) ? empty(row.length) : null,
              empty(row.latitude),
              empty(row.longitude),
            ]
          )
        }
      })

      res.json(await loadStructure(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ===== Section 5: saving the Labour list =============================
  // The whole list is saved at once (Save button). A Member can be in the
  // list only once; every Member must belong to the structure's Location.

  // Labour may come from this structure's own Location or from any other
  // Location that runs the Watershed program.
  async function labourLocationIds(db, ownLocationId) {
    const result = await db.query(
      `SELECT DISTINCT l.id::text AS id
       FROM public.locations l
       JOIN public.location_programs lp ON lp.location_id = l.id
       JOIN public.programs p ON p.id = lp.program_id
       WHERE p.code = 'WS'`
    )

    return [...new Set([String(ownLocationId), ...result.rows.map((r) => r.id)])]
  }

  // The Locations the Labour picker may offer (this structure's own first).
  router.get('/:id/labour-locations', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    try {
      const cur = await currentEstimate(pool, req.params.id)
      const ids = await labourLocationIds(pool, cur.location_id)
      const result = await pool.query(
        `SELECT id::text AS id, name, sps_code AS "spsCode"
         FROM public.locations WHERE id = ANY($1::bigint[]) ORDER BY name`,
        [ids]
      )

      res.json({
        ownLocationId: String(cur.location_id),
        locations: result.rows,
      })
    } catch (error) {
      handleError(error, res)
    }
  })

  // The Members of one allowed Location, for the Labour picker.
  router.get('/:id/labour-members', async (req, res) => {
    const from = String(req.query.from ?? '')

    if (!validId(req.params.id) || !validId(from)) {
      return res.status(400).json({ message: 'Invalid request.' })
    }

    try {
      const cur = await currentEstimate(pool, req.params.id)
      const allowed = await labourLocationIds(pool, cur.location_id)

      if (!allowed.includes(from)) {
        return res.status(400).json({
          message: 'People of that Location cannot be used for this structure.',
        })
      }

      const result = await pool.query(
        `SELECT ${LABOUR_COLUMNS}
         FROM public.members m
         JOIN public.households h ON h.id = m.household_id
         JOIN public.villages v ON v.id = h.village_id
         JOIN public.locations l ON l.id = m.location_id
         WHERE m.location_id = $1
         ORDER BY m.name, m.father_husband_name, m.id`,
        [from]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  // Saves the Labour list (kind LABOUR) or the S-Labour list (kind SKILLED)
  // of a structure. The two lists have the same format and the same rules,
  // but separate records.
  function saveLabourRoute(path, table, bodyKey, kind, label) {
    router.put(path, async (req, res) => {
      if (!validId(req.params.id)) {
        return res.status(400).json({ message: 'Invalid Estimate.' })
      }

      const list = req.body?.[bodyKey]

      if (!Array.isArray(list) || list.length > 5000) {
        return res
          .status(400)
          .json({ message: `The ${label} list is not valid.` })
      }

      const memberIds = []

      for (const item of list) {
        const id = String(item?.memberId ?? '').trim()

        if (!validId(id)) {
          return res
            .status(400)
            .json({ message: `Select a Member for every ${label} row.` })
        }

        if (memberIds.includes(id)) {
          return res.status(400).json({
            message: `The same person cannot be added twice to the ${label} list of one structure.`,
          })
        }

        memberIds.push(id)
      }

      try {
        await inTransaction(async (client) => {
          const cur = await currentEstimate(client, req.params.id)
          const root = rootOf(cur)
          const filter = await filterColumns(client, root)

          if (memberIds.length > 0) {
            const allowed = await labourLocationIds(client, cur.location_id)
            const found = await client.query(
              `SELECT id FROM public.members
               WHERE id = ANY($1::bigint[]) AND location_id = ANY($2::bigint[])`,
              [memberIds, allowed]
            )

            if (found.rows.length !== memberIds.length) {
              throw httpError(
                400,
                `A person in the ${label} list belongs to a Location that cannot be used for this structure.`
              )
            }

            // A payment goes to a bank account, so every person in the
            // list must have one.
            const noAccount = await client.query(
              `SELECT name FROM public.members
               WHERE id = ANY($1::bigint[])
                 AND COALESCE(account_number, '') = ''
               ORDER BY name`,
              [memberIds]
            )

            if (noAccount.rows.length > 0) {
              throw httpError(
                400,
                `${noAccount.rows.map((r) => r.name).join(', ')} ${
                  noAccount.rows.length === 1 ? 'has' : 'have'
                } no account number, so cannot be added. Add the account number in the Household Master first.`
              )
            }
          }

          // A person who already has a payment line or a contribution under
          // this list cannot be taken out of it.
          const inUse = await client.query(
            `SELECT DISTINCT m.name
             FROM public.members m
             WHERE m.id <> ALL($2::bigint[])
               AND (
                 EXISTS (
                   SELECT 1 FROM public.structure_payment_lines pl
                   JOIN public.structure_payments p ON p.id = pl.payment_id
                   WHERE p.estimate_id = $1 AND pl.member_id = m.id
                 )
                 OR EXISTS (
                   SELECT 1 FROM public.structure_contributions c
                   WHERE c.estimate_id = $1 AND c.member_id = m.id
                 )
               )
             ORDER BY m.name`,
            [root, memberIds]
          )

          if (inUse.rows.length > 0) {
            throw httpError(
              409,
              `${inUse.rows.map((r) => r.name).join(', ')} already ${
                inUse.rows.length === 1 ? 'has' : 'have'
              } a contribution or a payment in the ${label} list, so cannot be removed.`
            )
          }

          await client.query(`DELETE FROM public.${table} WHERE estimate_id = $1`, [
            root,
          ])

          for (const memberId of memberIds) {
            await client.query(
              `INSERT INTO public.${table}
                 (estimate_id, location_sps_code, village_census_code,
                  village_id, structure_code, member_id)
               VALUES ($1, $2, $3, $4, $5, $6)`,
              [
                root,
                filter.location_sps_code,
                filter.village_census_code,
                filter.village_id,
                filter.structure_code,
                memberId,
              ]
            )
          }
        })

        res.json(await loadStructure(req.params.id))
      } catch (error) {
        if (error.code === '23505') {
          return res.status(400).json({
            message: `The same person cannot be added twice to the ${label} list of one structure.`,
          })
        }

        handleError(error, res)
      }
    })
  }

  saveLabourRoute('/:id/labour', 'structure_labour', 'labour', 'LABOUR', 'Labour')

  // Measurement Book routes (header, entries) are in their own file.
  require('./measurement-book.cjs')(router, {
    pool,
    validId,
    httpError,
    handleError,
    inTransaction,
    currentEstimate,
    rootOf,
    filterColumns,
  })

  return router
}
