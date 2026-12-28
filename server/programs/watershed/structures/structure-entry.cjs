const express = require('express')
const PAGES = require('./structure-pages-config.cjs')

// Structure Entry (Watershed): the construction record kept after an
// estimate is sanctioned. Contour Bund (202) is the first structure.
//
// One structure = one ORIGINAL estimate (the "root"). A revision of the
// estimate belongs to the same structure, so nothing typed here is lost
// when an estimate is revised. The ESTIMATED numbers are never copied: they
// are read, every time, from the latest SANCTIONED revision. Only the
// ACTUAL numbers and the actual participants are saved here.
//
// Tables: structure_contour_bund, structure_participants (migration 041),
// structure_contour_trench and structure_contour_trench_rows (migration 054),
// structure_contour_bund_rows (migration 055), structure_earthen_farm_bunding and
// structure_stone_farm_bunding (migration 056), structure_earthen_dam,
// structure_farm_pond, structure_stop_dam and structure_gabion (migration 059).
module.exports = function (pool) {
  const router = express.Router()

  // The Estimated numbers of Earthen Dam, Farm Pond, Stop Dam and Gabion are
  // worked out on the screen from the sanctioned estimate (the same
  // calculation as the estimate), so the whole estimate is sent along.
  const estimatesApi = require('../estimates/estimates.cjs')(pool)

  const maxId = 9223372036854775807n

  // Basic Details, Participants, Overview and Comparison work for EVERY
  // structure (they use the common estimate fields). Technical Details
  // exist only for the structures listed here.
  // 202 Contour Bund and 201 Contour Trench (each has its own Actual table).
  const PAGE_CODES = Object.keys(PAGES)
  const TECHNICAL = ['202', '201', '203', '211', '210', '204', '209', ...PAGE_CODES]
  const BOULDER = '204'
  const NAALA = '209'
  const BUND = '202'
  const TRENCH = '201'

  // Structures whose participants have a Length (the others have none).
  // Contour Trench (201) and Contour Bund (202) are not here: their length
  // comes from the rows of their Technical Details (page 2).
  const LENGTH = ['203', '210', '211']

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
           OR EXISTS (SELECT 1 FROM public.structure_contour_bund_rows WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_earthen_farm_bunding WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_stone_farm_bunding WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_diversion_drain WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_boulder_check WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_boulder_check_rows WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_earthen_dam WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_farm_pond WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_stop_dam WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_gabion WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_naala_training WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_naala_training_rows WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_contour_trench WHERE estimate_id = $1)
           OR EXISTS (SELECT 1 FROM public.structure_contour_trench_rows WHERE estimate_id = $1)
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

  async function workCompletedDateOf(root) {
    const row = await pool.query(
      `SELECT work_completed_date::text AS "date"
       FROM public.structure_measurement_book WHERE estimate_id = $1`,
      [root]
    )

    return row.rows[0]?.date ?? null
  }

  async function workStatusOf(root) {
    const row = await pool.query(
      `SELECT work_completed FROM public.structure_measurement_book
       WHERE estimate_id = $1`,
      [root]
    )

    return row.rows[0]?.work_completed ? 'completed' : 'ongoing'
  }

  // Contour Trench (201): the Estimated numbers come from the sanctioned
  // estimate (its own table; an estimate saved before migration 023 still
  // keeps them in the JSON column), the Actual numbers and the trench rows
  // are what was saved here. Number of trenches, Total length, Average
  // length and Trenches per ha are calculated on the screen from the rows.
  async function loadTrench(cur, root) {
    const own = await pool.query(
      `SELECT trim_scale(area_ha)::text AS "areaHa",
              trim_scale(net_area_ha)::text AS "netAreaHa",
              trim_scale(slope_pct)::text AS "slopePct",
              trim_scale(top_width_m)::text AS "topWidth",
              trim_scale(bottom_width_m)::text AS "bottomWidth",
              trim_scale(depth_m)::text AS "depth",
              trim_scale(avg_length_m)::text AS "avgLength",
              trim_scale(trenches_per_ha)::text AS "trenchesPerHa"
       FROM public.estimate_contour_trench WHERE estimate_id = $1`,
      [cur.id]
    )

    const old = cur.inputs && typeof cur.inputs === 'object' ? cur.inputs : {}
    const estimated = {}

    for (const key of [
      'areaHa',
      'netAreaHa',
      'slopePct',
      'topWidth',
      'bottomWidth',
      'depth',
      'avgLength',
      'trenchesPerHa',
    ]) {
      const value = own.rows[0] ? own.rows[0][key] : old[key]
      estimated[key] = value === undefined || value === null ? '' : String(value)
    }

    // Same sums as the estimate: trenches per ha x Net area (x Average length).
    const per = Number(estimated.trenchesPerHa)
    const net = Number(estimated.netAreaHa)
    const average = Number(estimated.avgLength)
    const round2 = (value) => String(Math.round(value * 100) / 100)
    const filled = (key) => estimated[key] !== ''

    estimated.totalTrenches =
      filled('trenchesPerHa') && filled('netAreaHa') && Number.isFinite(per * net)
        ? round2(per * net)
        : ''
    estimated.totalLength =
      filled('trenchesPerHa') &&
      filled('netAreaHa') &&
      filled('avgLength') &&
      Number.isFinite(per * net * average)
        ? round2(per * net * average)
        : ''

    const act = await pool.query(
      `SELECT trim_scale(area_ha)::text AS "areaHa",
              trim_scale(net_area_ha)::text AS "netAreaHa",
              trim_scale(slope_pct)::text AS "slopePct",
              trim_scale(top_width_m)::text AS "topWidth",
              trim_scale(bottom_width_m)::text AS "bottomWidth",
              trim_scale(depth_m)::text AS "depth"
       FROM public.structure_contour_trench WHERE estimate_id = $1`,
      [root]
    )

    const actual = {}
    for (const [key] of TRENCH_NUMBERS) actual[key] = act.rows[0]?.[key] ?? ''

    const rows = await pool.query(
      `SELECT trench_count::text AS "trenchCount",
              trim_scale(avg_length_m)::text AS "avgLength",
              trim_scale(latitude)::text AS latitude,
              trim_scale(longitude)::text AS longitude,
              remark
       FROM public.structure_contour_trench_rows
       WHERE estimate_id = $1 ORDER BY row_no`,
      [root]
    )

    return {
      estimated,
      actual,
      rows: rows.rows.map((row) => ({
        trenchCount: row.trenchCount ?? '',
        avgLength: row.avgLength ?? '',
        latitude: row.latitude ?? '',
        longitude: row.longitude ?? '',
        remark: row.remark ?? '',
      })),
    }
  }

  // Earthen Dam (101), Farm Pond (103), Stop Dam (105) and Gabion (205):
  // pages of numbers. Actual = what is saved in the structure's own table
  // (text for the Google Earth link). The Estimated numbers are worked out
  // on the screen from the whole sanctioned estimate sent along.
  async function loadPages(cur, root) {
    const config = PAGES[cur.structure_code]

    if (!config) return null

    const selected = config.fields
      .map(([key, column, , , kind]) =>
        kind === 't'
          ? `${column} AS "${key}"`
          : `trim_scale(${column})::text AS "${key}"`
      )
      .join(', ')
    const act = await pool.query(
      `SELECT ${selected} FROM public.${config.table} WHERE estimate_id = $1`,
      [root]
    )
    const actual = {}

    for (const [key] of config.fields) actual[key] = act.rows[0]?.[key] ?? ''

    return { actual, estimate: await estimatesApi.loadOne(cur.id) }
  }

  // Earthen Farm Bunding (203) and Stone Farm Bunding (211): one simple page
  // of Technical Details. Estimated from the sanctioned estimate, Actual
  // from the structure's own table. Base width and Total length (the sum of
  // the Participants' lengths) are calculated on the screen.
  // [key, label, maximum, whole number?]
  const FIELD_INFO = {
    areaHa: ['Gross area (ha)', 1000000, false],
    topWidth: ['Top width (m)', 100, false],
    bottomWidth: ['Bottom width (m)', 100, false],
    depth: ['Depth (m)', 100, false],
    height: ['Height (m)', 100, false],
    usSlope: ['Upstream (US) side slope', 100, false],
    dsSlope: ['Downstream (DS) side slope', 100, false],
    averageSlopePct: ['Average slope of field (%)', 100, false],
    outletNumber: ['Number of outlets', 100000, true],
  }

  // fields: the boxes on the page in order. 'totalLength' and 'baseWidth'
  // are calculated on the screen. typed: [key, column in the Actual table,
  // column in the estimate table or null].
  const SIMPLE = {
    203: {
      estimateTable: 'estimate_farm_bunding',
      actualTable: 'structure_earthen_farm_bunding',
      fields: [
        'areaHa', 'totalLength', 'topWidth', 'height', 'usSlope', 'dsSlope',
        'baseWidth', 'averageSlopePct', 'outletNumber',
      ],
      columns: {
        areaHa: ['area_ha', 'area_ha'],
        topWidth: ['top_width_m', 'top_width_m'],
        height: ['height_m', 'height_m'],
        usSlope: ['us_slope', 'us_slope'],
        dsSlope: ['ds_slope', 'ds_slope'],
        averageSlopePct: ['average_slope_pct', null],
        outletNumber: ['outlet_number', 'outlet_number'],
        totalLength: [null, 'total_length_m'],
      },
    },
    211: {
      estimateTable: 'estimate_stone_farm_bunding',
      actualTable: 'structure_stone_farm_bunding',
      fields: [
        'areaHa', 'totalLength', 'topWidth', 'height', 'usSlope', 'dsSlope',
        'baseWidth', 'averageSlopePct',
      ],
      columns: {
        areaHa: ['area_ha', 'area_ha'],
        topWidth: ['top_width_m', 'top_width_m'],
        height: ['height_m', 'height_m'],
        usSlope: ['us_slope', 'us_slope'],
        dsSlope: ['ds_slope', 'ds_slope'],
        averageSlopePct: ['average_slope_pct', null],
        totalLength: [null, 'total_length_m'],
      },
    },
    210: {
      estimateTable: 'estimate_diversion_drain',
      actualTable: 'structure_diversion_drain',
      fields: [
        'areaHa', 'totalLength', 'depth', 'topWidth', 'bottomWidth',
        'averageSlopePct',
      ],
      columns: {
        areaHa: ['area_ha', 'area_ha'],
        depth: ['depth_m', 'depth_m'],
        topWidth: ['top_width_m', 'top_width_m'],
        bottomWidth: ['bottom_width_m', 'bottom_width_m'],
        averageSlopePct: ['average_slope_pct', null],
        totalLength: [null, 'total_length_m'],
      },
    },
  }

  // The typed boxes of a structure: [key, actual column, estimate column].
  function simpleTyped(config) {
    return config.fields
      .filter((key) => config.columns[key] && config.columns[key][0])
      .map((key) => [key, config.columns[key][0], config.columns[key][1]])
  }

  async function loadSimple(cur, root) {
    const config = SIMPLE[cur.structure_code]

    if (!config) return null

    const estimateKeys = Object.keys(config.columns).filter(
      (key) => config.columns[key][1]
    )

    const own = await pool.query(
      `SELECT ${estimateKeys
        .map((key) =>
          key === 'outletNumber'
            ? `outlet_number::text AS "${key}"`
            : `trim_scale(${config.columns[key][1]})::text AS "${key}"`
        )
        .join(', ')}
       FROM public.${config.estimateTable} WHERE estimate_id = $1`,
      [cur.id]
    )

    const old = cur.inputs && typeof cur.inputs === 'object' ? cur.inputs : {}
    const estimated = {}

    for (const key of estimateKeys) {
      const value = own.rows[0] ? own.rows[0][key] : old[key]
      estimated[key] = value === undefined || value === null ? '' : String(value)
    }

    const typed = simpleTyped(config)
    const act = await pool.query(
      `SELECT ${typed
        .map(([key, column]) =>
          key === 'outletNumber'
            ? `outlet_number::text AS "${key}"`
            : `trim_scale(${column})::text AS "${key}"`
        )
        .join(', ')}
       FROM public.${config.actualTable} WHERE estimate_id = $1`,
      [root]
    )

    const actual = {}
    for (const [key] of typed) actual[key] = act.rows[0]?.[key] ?? ''

    return { fields: config.fields, estimated, actual }
  }

  // Boulder Check (204): page 1 numbers and page 2 rows. The estimate's
  // length of one check is the chainage span of its Measurement Sheet and
  // its height is the highest reading.
  async function loadBoulder(cur, root) {
    const own = await pool.query(
      `SELECT trim_scale(area_ha)::text AS "areaHa",
              trim_scale(top_width_m)::text AS "topWidth",
              trim_scale(us_slope)::text AS "usSlope",
              trim_scale(ds_slope)::text AS "dsSlope",
              number_of_checks::text AS "numberOfChecks"
       FROM public.estimate_boulder_check WHERE estimate_id = $1`,
      [cur.id]
    )
    const read = await pool.query(
      `SELECT trim_scale(ROUND(MAX(chainage_m) - MIN(chainage_m), 2))::text AS "length",
              trim_scale(MAX(height_m))::text AS "height"
       FROM public.estimate_boulder_check_readings
       WHERE estimate_id = $1 AND chainage_m IS NOT NULL`,
      [cur.id]
    )
    const old = cur.inputs && typeof cur.inputs === 'object' ? cur.inputs : {}
    const estimated = {}

    for (const key of ['areaHa', 'topWidth', 'usSlope', 'dsSlope', 'numberOfChecks']) {
      const value = own.rows[0] ? own.rows[0][key] : old[key]
      estimated[key] = value === undefined || value === null ? '' : String(value)
    }

    estimated.length = read.rows[0]?.length ?? ''
    estimated.height = read.rows[0]?.height ?? ''

    const act = await pool.query(
      `SELECT trim_scale(area_ha)::text AS "areaHa",
              trim_scale(average_slope_pct)::text AS "averageSlopePct",
              trim_scale(top_width_m)::text AS "topWidth",
              trim_scale(us_slope)::text AS "usSlope",
              trim_scale(ds_slope)::text AS "dsSlope"
       FROM public.structure_boulder_check WHERE estimate_id = $1`,
      [root]
    )
    const actual = {}
    for (const key of BOULDER_KEYS.map(([k]) => k)) {
      actual[key] = act.rows[0]?.[key] ?? ''
    }

    const rows = await pool.query(
      `SELECT trim_scale(length_m)::text AS length,
              trim_scale(height_m)::text AS height,
              trim_scale(latitude)::text AS latitude,
              trim_scale(longitude)::text AS longitude,
              remark
       FROM public.structure_boulder_check_rows
       WHERE estimate_id = $1 ORDER BY row_no`,
      [root]
    )

    return {
      estimated,
      actual,
      rows: rows.rows.map((row) => ({
        length: row.length ?? '',
        height: row.height ?? '',
        latitude: row.latitude ?? '',
        longitude: row.longitude ?? '',
        remark: row.remark ?? '',
      })),
    }
  }

  // [key, column, label, maximum]
  const BOULDER_KEYS = [
    ['areaHa', 'area_ha', 'Gross area (ha)', 1000000],
    ['averageSlopePct', 'average_slope_pct', 'Average slope of field (%)', 100],
    ['topWidth', 'top_width_m', 'Top width (m)', 100],
    ['usSlope', 'us_slope', 'Upstream (US) side slope', 100],
    ['dsSlope', 'ds_slope', 'Downstream (DS) side slope', 100],
  ]

  // Naala Training (209): page 1 numbers and page 2 rows. The Estimated
  // left and right side numbers come from the estimate's own table.
  const NAALA_KEYS = [
    ['catchmentHa', 'catchment_ha', 'Catchment area (ha)', 1000000],
    ['nalaSlopePct', 'nala_slope_pct', 'Slope of the nala bed (%)', 100],
  ]

  async function loadNaala(cur, root) {
    const own = await pool.query(
      `SELECT trim_scale(catchment_ha)::text AS "catchmentHa",
              trim_scale(nala_slope_pct)::text AS "nalaSlopePct",
              trim_scale(left_length_m)::text AS "leftLength",
              trim_scale(left_width_m)::text AS "leftWidth",
              trim_scale(left_depth_m)::text AS "leftDepth",
              trim_scale(right_length_m)::text AS "rightLength",
              trim_scale(right_width_m)::text AS "rightWidth",
              trim_scale(right_depth_m)::text AS "rightDepth"
       FROM public.estimate_naala_training WHERE estimate_id = $1`,
      [cur.id]
    )
    const old = cur.inputs && typeof cur.inputs === 'object' ? cur.inputs : {}
    const estimated = {}

    for (const key of [
      'catchmentHa', 'nalaSlopePct', 'leftLength', 'leftWidth', 'leftDepth',
      'rightLength', 'rightWidth', 'rightDepth',
    ]) {
      const value = own.rows[0] ? own.rows[0][key] : old[key]
      estimated[key] = value === undefined || value === null ? '' : String(value)
    }

    const act = await pool.query(
      `SELECT trim_scale(catchment_ha)::text AS "catchmentHa",
              trim_scale(nala_slope_pct)::text AS "nalaSlopePct"
       FROM public.structure_naala_training WHERE estimate_id = $1`,
      [root]
    )
    const actual = {}
    for (const [key] of NAALA_KEYS) actual[key] = act.rows[0]?.[key] ?? ''

    const rows = await pool.query(
      `SELECT side,
              trim_scale(length_m)::text AS length,
              trim_scale(width_m)::text AS width,
              trim_scale(depth_m)::text AS depth,
              trim_scale(latitude)::text AS latitude,
              trim_scale(longitude)::text AS longitude,
              remark
       FROM public.structure_naala_training_rows
       WHERE estimate_id = $1 ORDER BY row_no`,
      [root]
    )

    return {
      estimated,
      actual,
      rows: rows.rows.map((row) => ({
        side: row.side,
        length: row.length ?? '',
        width: row.width ?? '',
        depth: row.depth ?? '',
        latitude: row.latitude ?? '',
        longitude: row.longitude ?? '',
        remark: row.remark ?? '',
      })),
    }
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
              trim_scale(e.skilled_labour_cost)::text AS "skilledLabourCost",
              trim_scale(e.skilled_wage_rate)::text AS "skilledWageRate",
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
    const isBund = cur.structure_code === BUND

    // Estimated technical numbers: the sanctioned estimate's own table.
    const est = isBund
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

    const act = isBund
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

    // Contour Bund (202): the rows of page 2 (Actual total length = their sum).
    const bundRows = isBund
      ? await pool.query(
          `SELECT trim_scale(length_m)::text AS length,
                  trim_scale(latitude)::text AS latitude,
                  trim_scale(longitude)::text AS longitude,
                  remark
           FROM public.structure_contour_bund_rows
           WHERE estimate_id = $1 ORDER BY row_no`,
          [root]
        )
      : { rows: [] }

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

    // ACTUAL money of the structure, worked out from Financial Entry:
    // Labour / Skilled labour / Material = amounts of the saved payments
    // (before deductions), Community contribution = the contribution
    // entries, Co-fund = the co-funded part of the payments.
    const paid = await pool.query(
      `SELECT
         COALESCE(SUM(l.amount) FILTER (WHERE l.kind = 'LABOUR'), 0)::text AS "labour",
         COALESCE(SUM(l.amount) FILTER (WHERE l.kind = 'SKILLED'), 0)::text AS "skilled",
         COALESCE(SUM(l.amount) FILTER (WHERE l.kind = 'VENDOR'), 0)::text AS "material",
         COALESCE(SUM(l.work_days) FILTER (WHERE l.kind = 'LABOUR'), 0)::text AS "labourDays",
         COALESCE(SUM(l.work_days) FILTER (WHERE l.kind = 'SKILLED'), 0)::text AS "skilledDays"
       FROM public.structure_payments p
       JOIN public.structure_payment_lines l ON l.payment_id = p.id
       WHERE p.estimate_id = $1`,
      [root]
    )

    const coFund = await pool.query(
      `SELECT COALESCE(SUM(
                CASE p.co_funded
                  WHEN 'FULL' THEN p.t_amount
                  WHEN 'PARTIAL' THEN p.co_fund_amount
                  ELSE 0 END), 0)::text AS "coFund"
       FROM public.structure_payments p
       WHERE p.estimate_id = $1`,
      [root]
    )

    const contributed = await pool.query(
      `SELECT COALESCE(SUM(contribution_amount), 0)::text AS "community"
       FROM public.structure_contributions WHERE estimate_id = $1`,
      [root]
    )

    return {
      rootId: root,
      labour: labour.rows,
      ...head.rows[0],
      paid: {
        labour: paid.rows[0].labour,
        skilled: paid.rows[0].skilled,
        material: paid.rows[0].material,
        labourDays: paid.rows[0].labourDays,
        skilledDays: paid.rows[0].skilledDays,
        coFund: coFund.rows[0].coFund,
        community: contributed.rows[0].community,
      },
      canRemove: !(await isStarted(pool, root)),
      workStatus: (await workStatusOf(root)),
      workCompletedDate: await workCompletedDateOf(root),
      hasTechnical,
      simple: await loadSimple(cur, root),
      pages: PAGE_CODES.includes(cur.structure_code)
        ? await loadPages(cur, root)
        : null,
      naala: cur.structure_code === NAALA ? await loadNaala(cur, root) : null,
      boulder: cur.structure_code === BOULDER ? await loadBoulder(cur, root) : null,
      bundRows: bundRows.rows.map((row) => ({
        length: row.length ?? '',
        latitude: row.latitude ?? '',
        longitude: row.longitude ?? '',
        remark: row.remark ?? '',
      })),
      trench:
        cur.structure_code === TRENCH
          ? await loadTrench(cur, root)
          : null,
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
    ['areaHa', 'Gross area (ha)', 1000000],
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

        if (cur.structure_code !== BUND) {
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

  // ----- Contour Trench (201): page 1, the typed measurements ----------

  // [key, label, maximum]  (minimum is always 0)
  const TRENCH_NUMBERS = [
    ['areaHa', 'Gross area (ha)', 1000000],
    ['netAreaHa', 'Net area (ha)', 1000000],
    ['slopePct', 'Average slope of field (%)', 100],
    ['topWidth', 'Top width (m)', 100],
    ['bottomWidth', 'Bottom width (m)', 100],
    ['depth', 'Depth (m)', 100],
  ]

  const TRENCH_COLUMNS = {
    areaHa: 'area_ha',
    netAreaHa: 'net_area_ha',
    slopePct: 'slope_pct',
    topWidth: 'top_width_m',
    bottomWidth: 'bottom_width_m',
    depth: 'depth_m',
  }

  function readTrenchNumbers(body) {
    const values = {}

    for (const [key, label, maximum] of TRENCH_NUMBERS) {
      const raw = body?.[key]
      const value = raw === undefined || raw === null ? '' : String(raw).trim()

      if (value === '') {
        values[key] = null
        continue
      }

      if (!/^\d+(\.\d{1,4})?$/.test(value)) {
        return {
          error: `${label} must be a number, zero or more (up to 4 decimals).`,
        }
      }

      if (Number(value) > maximum) {
        return { error: `${label} cannot be more than ${maximum}.` }
      }

      values[key] = value
    }

    if (
      values.areaHa !== null &&
      values.netAreaHa !== null &&
      Number(values.netAreaHa) > Number(values.areaHa)
    ) {
      return { error: 'Net area cannot be more than the Gross area.' }
    }

    if (
      values.topWidth !== null &&
      values.bottomWidth !== null &&
      Number(values.topWidth) < Number(values.bottomWidth)
    ) {
      return { error: 'Top width cannot be smaller than the bottom width.' }
    }

    return { values }
  }

  router.put('/:id/trench', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    const parsed = readTrenchNumbers(req.body)

    if (parsed.error) return res.status(400).json({ message: parsed.error })

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)

        if (cur.structure_code !== TRENCH) {
          throw httpError(400, 'This is not a Contour Trench.')
        }

        const root = rootOf(cur)
        const filter = await filterColumns(client, root)
        const keys = TRENCH_NUMBERS.map(([key]) => key)
        const columns = keys.map((key) => TRENCH_COLUMNS[key])

        await client.query(
          `INSERT INTO public.structure_contour_trench
             (estimate_id, location_sps_code, village_census_code, village_id,
              structure_code, ${columns.join(', ')}, updated_by, updated_at)
           VALUES ($1, $2, $3, $4, $5, ${keys
             .map((_, i) => `$${i + 6}`)
             .join(', ')}, $${keys.length + 6}, NOW())
           ON CONFLICT (estimate_id) DO UPDATE SET
             ${columns.map((c) => `${c} = EXCLUDED.${c}`).join(', ')},
             updated_by = EXCLUDED.updated_by,
             updated_at = NOW()`,
          [
            root,
            filter.location_sps_code,
            filter.village_census_code,
            filter.village_id,
            filter.structure_code,
            ...keys.map((key) => parsed.values[key]),
            req.user?.id ?? null,
          ]
        )
      })

      res.json(await loadStructure(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ----- Contour Trench (201): page 2, the trench rows ------------------

  const MAX_TRENCH_ROWS = 500

  function readTrenchRows(raw) {
    if (raw === undefined || raw === null) return { rows: [] }

    if (!Array.isArray(raw)) return { error: 'The trench rows are not valid.' }

    if (raw.length > MAX_TRENCH_ROWS) {
      return { error: `There can be at most ${MAX_TRENCH_ROWS} trench rows.` }
    }

    const rows = []

    for (const [index, item] of raw.entries()) {
      const text = (value) =>
        value === undefined || value === null ? '' : String(value).trim()

      const count = text(item?.trenchCount)
      const average = text(item?.avgLength)
      const remark = text(item?.remark)
      const latitude = parseCoordinate(item?.latitude, 'Latitude', 90)
      const longitude = parseCoordinate(item?.longitude, 'Longitude', 180)
      const place = `Row ${index + 1}: `

      // A row with nothing typed is left out.
      if (
        count === '' &&
        average === '' &&
        remark === '' &&
        latitude.value === null &&
        longitude.value === null &&
        !latitude.error &&
        !longitude.error
      ) {
        continue
      }

      if (latitude.error) return { error: place + latitude.error }
      if (longitude.error) return { error: place + longitude.error }

      if (count === '' || average === '') {
        return {
          error: `${place}No. of trenches and Avg length are both needed.`,
        }
      }

      if (!/^\d+$/.test(count) || Number(count) > 100000) {
        return {
          error: `${place}No. of trenches must be a whole number up to 100000.`,
        }
      }

      if (!/^\d+(\.\d{1,4})?$/.test(average) || Number(average) > 100000) {
        return {
          error: `${place}Avg length must be a number up to 100000 (up to 4 decimals).`,
        }
      }

      if (remark.length > 500) {
        return { error: `${place}Remark can have at most 500 characters.` }
      }

      rows.push({
        trenchCount: count,
        avgLength: average,
        latitude: latitude.value,
        longitude: longitude.value,
        remark: remark === '' ? null : remark,
      })
    }

    return { rows }
  }

  router.put('/:id/trench-rows', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    const parsed = readTrenchRows(req.body?.rows)

    if (parsed.error) return res.status(400).json({ message: parsed.error })

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)

        if (cur.structure_code !== TRENCH) {
          throw httpError(400, 'This is not a Contour Trench.')
        }

        const root = rootOf(cur)
        const filter = await filterColumns(client, root)

        await client.query(
          'DELETE FROM public.structure_contour_trench_rows WHERE estimate_id = $1',
          [root]
        )

        for (const [index, row] of parsed.rows.entries()) {
          await client.query(
            `INSERT INTO public.structure_contour_trench_rows
               (estimate_id, location_sps_code, village_census_code, village_id,
                structure_code, row_no, trench_count, avg_length_m,
                latitude, longitude, remark)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
            [
              root,
              filter.location_sps_code,
              filter.village_census_code,
              filter.village_id,
              filter.structure_code,
              index + 1,
              row.trenchCount,
              row.avgLength,
              row.latitude,
              row.longitude,
              row.remark,
            ]
          )
        }
      })

      res.json(await loadStructure(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ----- Contour Bund (202): page 2, the bund rows ---------------------
  // (Page 1, the typed numbers, is saved by PUT /:id/technical above.)

  function readBundRows(raw) {
    if (raw === undefined || raw === null) return { rows: [] }

    if (!Array.isArray(raw)) return { error: 'The bund rows are not valid.' }

    if (raw.length > MAX_TRENCH_ROWS) {
      return { error: `There can be at most ${MAX_TRENCH_ROWS} bund rows.` }
    }

    const rows = []

    for (const [index, item] of raw.entries()) {
      const text = (value) =>
        value === undefined || value === null ? '' : String(value).trim()

      const length = text(item?.length)
      const remark = text(item?.remark)
      const latitude = parseCoordinate(item?.latitude, 'Latitude', 90)
      const longitude = parseCoordinate(item?.longitude, 'Longitude', 180)
      const place = `Row ${index + 1}: `

      // A row with nothing typed is left out.
      if (
        length === '' &&
        remark === '' &&
        latitude.value === null &&
        longitude.value === null &&
        !latitude.error &&
        !longitude.error
      ) {
        continue
      }

      if (latitude.error) return { error: place + latitude.error }
      if (longitude.error) return { error: place + longitude.error }

      if (length === '') return { error: `${place}Length is needed.` }

      if (!/^\d+(\.\d{1,4})?$/.test(length) || Number(length) > 10000000) {
        return {
          error: `${place}Length must be a number up to 10000000 (up to 4 decimals).`,
        }
      }

      if (remark.length > 500) {
        return { error: `${place}Remark can have at most 500 characters.` }
      }

      rows.push({
        length,
        latitude: latitude.value,
        longitude: longitude.value,
        remark: remark === '' ? null : remark,
      })
    }

    return { rows }
  }

  router.put('/:id/bund-rows', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    const parsed = readBundRows(req.body?.rows)

    if (parsed.error) return res.status(400).json({ message: parsed.error })

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)

        if (cur.structure_code !== BUND) {
          throw httpError(400, 'This is not a Contour Bund.')
        }

        const root = rootOf(cur)
        const filter = await filterColumns(client, root)

        await client.query(
          'DELETE FROM public.structure_contour_bund_rows WHERE estimate_id = $1',
          [root]
        )

        for (const [index, row] of parsed.rows.entries()) {
          await client.query(
            `INSERT INTO public.structure_contour_bund_rows
               (estimate_id, location_sps_code, village_census_code, village_id,
                structure_code, row_no, length_m, latitude, longitude, remark)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [
              root,
              filter.location_sps_code,
              filter.village_census_code,
              filter.village_id,
              filter.structure_code,
              index + 1,
              row.length,
              row.latitude,
              row.longitude,
              row.remark,
            ]
          )
        }
      })

      res.json(await loadStructure(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ----- Boulder Check (204) -------------------------------------------

  router.put('/:id/boulder', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    const values = {}

    for (const [key, , label, maximum] of BOULDER_KEYS) {
      const raw = req.body?.[key]
      const value = raw === undefined || raw === null ? '' : String(raw).trim()

      if (value === '') {
        values[key] = null
        continue
      }

      if (!/^\d+(\.\d{1,4})?$/.test(value)) {
        return res.status(400).json({
          message: `${label} must be a number, zero or more (up to 4 decimals).`,
        })
      }

      if (Number(value) > maximum) {
        return res.status(400).json({ message: `${label} cannot be more than ${maximum}.` })
      }

      values[key] = value
    }

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)

        if (cur.structure_code !== BOULDER) {
          throw httpError(400, 'This is not a Boulder Check.')
        }

        const root = rootOf(cur)
        const filter = await filterColumns(client, root)
        const columns = BOULDER_KEYS.map(([, column]) => column)

        await client.query(
          `INSERT INTO public.structure_boulder_check
             (estimate_id, location_sps_code, village_census_code, village_id,
              structure_code, ${columns.join(', ')}, updated_by, updated_at)
           VALUES ($1, $2, $3, $4, $5, ${columns
             .map((_, i) => `$${i + 6}`)
             .join(', ')}, $${columns.length + 6}, NOW())
           ON CONFLICT (estimate_id) DO UPDATE SET
             ${columns.map((c) => `${c} = EXCLUDED.${c}`).join(', ')},
             updated_by = EXCLUDED.updated_by,
             updated_at = NOW()`,
          [
            root,
            filter.location_sps_code,
            filter.village_census_code,
            filter.village_id,
            filter.structure_code,
            ...BOULDER_KEYS.map(([key]) => values[key]),
            req.user?.id ?? null,
          ]
        )
      })

      res.json(await loadStructure(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  function readBoulderRows(raw) {
    if (raw === undefined || raw === null) return { rows: [] }

    if (!Array.isArray(raw)) return { error: 'The boulder check rows are not valid.' }

    if (raw.length > MAX_TRENCH_ROWS) {
      return { error: `There can be at most ${MAX_TRENCH_ROWS} boulder checks.` }
    }

    const rows = []
    const text = (value) =>
      value === undefined || value === null ? '' : String(value).trim()

    for (const [index, item] of raw.entries()) {
      const length = text(item?.length)
      const height = text(item?.height)
      const remark = text(item?.remark)
      const latitude = parseCoordinate(item?.latitude, 'Latitude', 90)
      const longitude = parseCoordinate(item?.longitude, 'Longitude', 180)
      const place = `Row ${index + 1}: `

      if (
        length === '' && height === '' && remark === '' &&
        latitude.value === null && longitude.value === null &&
        !latitude.error && !longitude.error
      ) {
        continue
      }

      if (latitude.error) return { error: place + latitude.error }
      if (longitude.error) return { error: place + longitude.error }
      if (length === '') return { error: `${place}Length is needed.` }
      if (height === '') return { error: `${place}Height is needed.` }

      if (!/^\d+(\.\d{1,4})?$/.test(length) || Number(length) > 100000) {
        return { error: `${place}Length must be a number up to 100000 (up to 4 decimals).` }
      }

      if (!/^\d+(\.\d{1,4})?$/.test(height) || Number(height) > 100) {
        return { error: `${place}Height must be a number up to 100 (up to 4 decimals).` }
      }

      if (remark.length > 500) {
        return { error: `${place}Remark can have at most 500 characters.` }
      }

      rows.push({
        length,
        height,
        latitude: latitude.value,
        longitude: longitude.value,
        remark: remark === '' ? null : remark,
      })
    }

    return { rows }
  }

  router.put('/:id/boulder-rows', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    const parsed = readBoulderRows(req.body?.rows)

    if (parsed.error) return res.status(400).json({ message: parsed.error })

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)

        if (cur.structure_code !== BOULDER) {
          throw httpError(400, 'This is not a Boulder Check.')
        }

        const root = rootOf(cur)
        const filter = await filterColumns(client, root)

        await client.query(
          'DELETE FROM public.structure_boulder_check_rows WHERE estimate_id = $1',
          [root]
        )

        for (const [index, row] of parsed.rows.entries()) {
          await client.query(
            `INSERT INTO public.structure_boulder_check_rows
               (estimate_id, location_sps_code, village_census_code, village_id,
                structure_code, row_no, length_m, height_m, latitude, longitude, remark)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
            [
              root,
              filter.location_sps_code,
              filter.village_census_code,
              filter.village_id,
              filter.structure_code,
              index + 1,
              row.length,
              row.height,
              row.latitude,
              row.longitude,
              row.remark,
            ]
          )
        }
      })

      res.json(await loadStructure(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ----- Naala Training (209) --------------------------------------------

  router.put('/:id/naala', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    const values = {}

    for (const [key, , label, maximum] of NAALA_KEYS) {
      const raw = req.body?.[key]
      const value = raw === undefined || raw === null ? '' : String(raw).trim()

      if (value === '') {
        values[key] = null
        continue
      }

      if (!/^\d+(\.\d{1,4})?$/.test(value)) {
        return res.status(400).json({
          message: `${label} must be a number, zero or more (up to 4 decimals).`,
        })
      }

      if (Number(value) > maximum) {
        return res.status(400).json({ message: `${label} cannot be more than ${maximum}.` })
      }

      values[key] = value
    }

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)

        if (cur.structure_code !== NAALA) {
          throw httpError(400, 'This is not a Naala Training.')
        }

        const root = rootOf(cur)
        const filter = await filterColumns(client, root)
        const columns = NAALA_KEYS.map(([, column]) => column)

        await client.query(
          `INSERT INTO public.structure_naala_training
             (estimate_id, location_sps_code, village_census_code, village_id,
              structure_code, ${columns.join(', ')}, updated_by, updated_at)
           VALUES ($1, $2, $3, $4, $5, ${columns
             .map((_, i) => `$${i + 6}`)
             .join(', ')}, $${columns.length + 6}, NOW())
           ON CONFLICT (estimate_id) DO UPDATE SET
             ${columns.map((c) => `${c} = EXCLUDED.${c}`).join(', ')},
             updated_by = EXCLUDED.updated_by,
             updated_at = NOW()`,
          [
            root,
            filter.location_sps_code,
            filter.village_census_code,
            filter.village_id,
            filter.structure_code,
            ...NAALA_KEYS.map(([key]) => values[key]),
            req.user?.id ?? null,
          ]
        )
      })

      res.json(await loadStructure(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  // Earthen Dam, Farm Pond, Stop Dam and Gabion: all pages are saved
  // together (one row in the structure's own table).
  router.put('/:id/pages', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)
        const config = PAGES[cur.structure_code]

        if (!config) {
          throw httpError(400, 'Technical Details are not ready for this structure.')
        }

        const values = {}

        for (const [key, , label, maximum, kind] of config.fields) {
          const raw = req.body?.[key]
          const value = raw === undefined || raw === null ? '' : String(raw).trim()

          if (value === '') {
            values[key] = null
            continue
          }

          if (kind === 't') {
            if (value.length > maximum) {
              throw httpError(400, `${label} cannot be longer than ${maximum} characters.`)
            }

            values[key] = value
            continue
          }

          const pattern = kind === 'i' ? /^\d+$/ : /^\d+(\.\d{1,4})?$/

          if (!pattern.test(value)) {
            throw httpError(
              400,
              kind === 'i'
                ? `${label} must be a whole number.`
                : `${label} must be a number, zero or more (up to 4 decimals).`
            )
          }

          if (Number(value) > maximum) {
            throw httpError(400, `${label} cannot be more than ${maximum}.`)
          }

          values[key] = value
        }

        const root = rootOf(cur)
        const filter = await filterColumns(client, root)
        const columns = config.fields.map(([, column]) => column)

        await client.query(
          `INSERT INTO public.${config.table}
             (estimate_id, location_sps_code, village_census_code, village_id,
              structure_code, ${columns.join(', ')}, updated_by, updated_at)
           VALUES ($1, $2, $3, $4, $5, ${columns
             .map((_, i) => `$${i + 6}`)
             .join(', ')}, $${columns.length + 6}, NOW())
           ON CONFLICT (estimate_id) DO UPDATE SET
             ${columns.map((c) => `${c} = EXCLUDED.${c}`).join(', ')},
             updated_by = EXCLUDED.updated_by,
             updated_at = NOW()`,
          [
            root,
            filter.location_sps_code,
            filter.village_census_code,
            filter.village_id,
            filter.structure_code,
            ...config.fields.map(([key]) => values[key]),
            req.user?.id ?? null,
          ]
        )
      })

      res.json(await loadStructure(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  function readNaalaRows(raw) {
    if (raw === undefined || raw === null) return { rows: [] }

    if (!Array.isArray(raw)) return { error: 'The treatment rows are not valid.' }

    if (raw.length > MAX_TRENCH_ROWS) {
      return { error: `There can be at most ${MAX_TRENCH_ROWS} treatment rows.` }
    }

    const rows = []
    const text = (value) =>
      value === undefined || value === null ? '' : String(value).trim()

    for (const [index, item] of raw.entries()) {
      const side = text(item?.side)
      const length = text(item?.length)
      const width = text(item?.width)
      const depth = text(item?.depth)
      const remark = text(item?.remark)
      const latitude = parseCoordinate(item?.latitude, 'Latitude', 90)
      const longitude = parseCoordinate(item?.longitude, 'Longitude', 180)
      const place = `Row ${index + 1}: `

      // A row with nothing typed is left out (the Side alone is not typing).
      if (
        length === '' && width === '' && depth === '' && remark === '' &&
        latitude.value === null && longitude.value === null &&
        !latitude.error && !longitude.error
      ) {
        continue
      }

      if (latitude.error) return { error: place + latitude.error }
      if (longitude.error) return { error: place + longitude.error }
      if (side !== 'L' && side !== 'R') {
        return { error: `${place}Choose Left or Right.` }
      }

      const checks = [
        ['Length', length, 100000],
        ['Width', width, 1000],
        ['Depth', depth, 100],
      ]

      for (const [label, value, maximum] of checks) {
        if (value === '') return { error: `${place}${label} is needed.` }

        if (!/^\d+(\.\d{1,4})?$/.test(value) || Number(value) > maximum) {
          return {
            error: `${place}${label} must be a number up to ${maximum} (up to 4 decimals).`,
          }
        }
      }

      if (remark.length > 500) {
        return { error: `${place}Remark can have at most 500 characters.` }
      }

      rows.push({
        side,
        length,
        width,
        depth,
        latitude: latitude.value,
        longitude: longitude.value,
        remark: remark === '' ? null : remark,
      })
    }

    return { rows }
  }

  router.put('/:id/naala-rows', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    const parsed = readNaalaRows(req.body?.rows)

    if (parsed.error) return res.status(400).json({ message: parsed.error })

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)

        if (cur.structure_code !== NAALA) {
          throw httpError(400, 'This is not a Naala Training.')
        }

        const root = rootOf(cur)
        const filter = await filterColumns(client, root)

        await client.query(
          'DELETE FROM public.structure_naala_training_rows WHERE estimate_id = $1',
          [root]
        )

        for (const [index, row] of parsed.rows.entries()) {
          await client.query(
            `INSERT INTO public.structure_naala_training_rows
               (estimate_id, location_sps_code, village_census_code, village_id,
                structure_code, row_no, side, length_m, width_m, depth_m,
                latitude, longitude, remark)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
            [
              root,
              filter.location_sps_code,
              filter.village_census_code,
              filter.village_id,
              filter.structure_code,
              index + 1,
              row.side,
              row.length,
              row.width,
              row.depth,
              row.latitude,
              row.longitude,
              row.remark,
            ]
          )
        }
      })

      res.json(await loadStructure(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ----- Earthen Farm Bunding (203) / Stone Farm Bunding (211) / Diversion Drain (210)

  function readSimpleNumbers(config, body) {
    const values = {}

    for (const [key] of simpleTyped(config)) {
      const [label, maximum, whole] = FIELD_INFO[key]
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
            ? `${label} must be a whole number.`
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

  router.put('/:id/simple', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)
        const config = SIMPLE[cur.structure_code]

        if (!config) {
          throw httpError(400, 'Technical Details are not ready for this structure yet.')
        }

        const parsed = readSimpleNumbers(config, req.body)

        if (parsed.error) throw httpError(400, parsed.error)

        const root = rootOf(cur)
        const filter = await filterColumns(client, root)
        const list = simpleTyped(config)
        const columns = list.map(([, column]) => column)

        await client.query(
          `INSERT INTO public.${config.actualTable}
             (estimate_id, location_sps_code, village_census_code, village_id,
              structure_code, ${columns.join(', ')}, updated_by, updated_at)
           VALUES ($1, $2, $3, $4, $5, ${list
             .map((_, i) => `$${i + 6}`)
             .join(', ')}, $${list.length + 6}, NOW())
           ON CONFLICT (estimate_id) DO UPDATE SET
             ${columns.map((c) => `${c} = EXCLUDED.${c}`).join(', ')},
             updated_by = EXCLUDED.updated_by,
             updated_at = NOW()`,
          [
            root,
            filter.location_sps_code,
            filter.village_census_code,
            filter.village_id,
            filter.structure_code,
            ...list.map(([key]) => parsed.values[key]),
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
