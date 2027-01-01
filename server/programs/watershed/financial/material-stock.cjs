const express = require('express')
const { assertStockNotNegative } = require('./stock-check.cjs')

// Material Stock (Watershed > Financial Entry, Location level):
// Issue, Transfer and Write-off of material, per structure.
//
//   Stock of a material on a structure =
//       purchased (Purchase Entry) + received by transfer
//       - issued - transferred out - written off       (never below 0)
//
// One entry = one date + one structure (Transfer: a FROM and a TO structure)
// with one row per Material. Numbers run 1, 2, 3 ... per Location and kind.
// Write-off: Reason and Remarks are compulsory; the value of a row is
// Quantity x the average purchase rate of that material on the structure
// (if the structure has no purchase of it, the Location's average rate).
//
// Tables: stock_entries, stock_entry_items (migration 063).
module.exports = function (pool) {
  const router = express.Router()

  const maxId = 9223372036854775807n
  const KINDS = ['ISSUE', 'TRANSFER', 'WRITEOFF']
  const REASONS = ['Damaged', 'Too small to move', 'Lost or stolen', 'Other']
  const MAX_ITEMS = 60
  const QUANTITY = /^\d{1,11}(\.\d{1,3})?$/

  const SANCTIONED = [
    'administratively_sanctioned',
    'pending_competent_authority',
    'approved_by_competent_authority',
  ]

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

    if (error.code === '23505') {
      return res.status(409).json({
        message: 'Another entry took this number just now. Please save again.',
      })
    }

    if (error.code === '23514' || error.code === '22003') {
      return res
        .status(400)
        .json({ message: 'A value is outside the allowed range.' })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message: 'The Material or Structure no longer exists.',
      })
    }

    console.error('Material Stock failed. Code:', error.code)
    res
      .status(500)
      .json({ message: 'Material Stock failed. Please try again.' })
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

  function locationOf(req) {
    const locationId = String(req.query.locationId ?? '')

    if (!validId(locationId)) throw httpError(400, 'Invalid Location.')

    return locationId
  }

  function kindOf(value) {
    const kind = String(value ?? '').toUpperCase()

    if (!KINDS.includes(kind)) throw httpError(400, 'Invalid entry kind.')

    return kind
  }

  // ----- reading ------------------------------------------------------

  // Stock of one structure, one row per material that has any movement.
  // exceptId: leave one saved entry out (used while that entry is edited).
  router.get('/stock', async (req, res) => {
    try {
      const locationId = locationOf(req)
      const estimateId = String(req.query.estimateId ?? '')
      const exceptId = String(req.query.exceptId ?? '')

      if (!validId(estimateId)) throw httpError(400, 'Select the structure.')

      const root = await rootOf(pool, estimateId, locationId)

      const result = await pool.query(
        `SELECT s.material_id::text AS "materialId",
                m.name AS "materialName",
                m.unit,
                trim_scale(s.purchased)::text AS purchased,
                trim_scale(s.received)::text AS received,
                trim_scale(s.issued)::text AS issued,
                trim_scale(s.transferred_out)::text AS "transferredOut",
                trim_scale(s.written_off)::text AS "writtenOff",
                trim_scale(s.balance)::text AS balance
         FROM public.structure_stock($1::bigint, $2::bigint) s
         JOIN public.materials m ON m.id = s.material_id
         ORDER BY m.name`,
        [root, validId(exceptId) ? exceptId : null]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  // The list: one row per material of every entry of one kind.
  router.get('/', async (req, res) => {
    try {
      const locationId = locationOf(req)
      const kind = kindOf(req.query.kind)

      const result = await pool.query(
        `SELECT e.id::text AS "entryId",
                e.entry_no AS "entryNo",
                to_char(e.entry_date, 'YYYY-MM-DD') AS "entryDate",
                public.estimate_display_code(e.estimate_id) AS "spsCode",
                public.estimate_display_code(e.to_estimate_id) AS "toSpsCode",
                m.name AS "materialName",
                trim_scale(i.quantity)::text AS quantity,
                i.unit,
                i.value_amount::text AS value
         FROM public.stock_entries e
         JOIN public.stock_entry_items i ON i.entry_id = e.id
         JOIN public.materials m ON m.id = i.material_id
         WHERE e.location_id = $1 AND e.kind = $2
         ORDER BY e.entry_date DESC, e.entry_no DESC, i.line_no`,
        [locationId, kind]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  // Write-offs with their values, for the Program Coordinator and the SPS
  // level (a plain list; nothing to approve).
  router.get('/writeoff-summary', async (req, res) => {
    try {
      const locationId = locationOf(req)

      const result = await pool.query(
        `SELECT COUNT(DISTINCT e.id)::int AS entries,
                COALESCE(SUM(i.value_amount), 0)::text AS value
         FROM public.stock_entries e
         JOIN public.stock_entry_items i ON i.entry_id = e.id
         WHERE e.location_id = $1 AND e.kind = 'WRITEOFF'`,
        [locationId]
      )

      res.json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  const structureSql = `
    SELECT r.id::text AS "estimateId",
           public.estimate_display_code(r.id) AS "spsCode",
           r.work_name AS "workName",
           vi.name AS "villageName",
           pa.name AS "panchayatName",
           cur.sanction_number AS "sanctionNumber",
           to_char(cur.as_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')
             AS "asDate"
    FROM public.watershed_estimates r
    JOIN public.villages vi ON vi.id = r.village_id
    JOIN public.panchayats pa ON pa.id = vi.panchayat_id
    LEFT JOIN LATERAL (
      SELECT c.sanction_number, c.as_at
      FROM public.watershed_estimates c
      WHERE COALESCE(c.revision_of, c.id) = r.id
        AND c.status = ANY($2::text[])
      ORDER BY c.revision_no DESC
      LIMIT 1
    ) cur ON TRUE
    WHERE r.id = $1`

  async function loadEntry(db, id, locationId) {
    const head = await db.query(
      `SELECT e.id::text AS id,
              e.kind,
              e.entry_no AS "entryNo",
              to_char(e.entry_date, 'YYYY-MM-DD') AS "entryDate",
              e.estimate_id::text AS "estimateId",
              e.to_estimate_id::text AS "toEstimateId",
              e.reason,
              e.remark
       FROM public.stock_entries e
       WHERE e.id = $1 AND e.location_id = $2`,
      [id, locationId]
    )

    if (head.rows.length === 0) throw httpError(404, 'Entry not found.')

    const row = head.rows[0]
    const from = await db.query(structureSql, [row.estimateId, SANCTIONED])
    const to = row.toEstimateId
      ? await db.query(structureSql, [row.toEstimateId, SANCTIONED])
      : null

    const items = await db.query(
      `SELECT i.material_id::text AS "materialId",
              m.name AS "materialName",
              i.unit,
              trim_scale(i.quantity)::text AS quantity,
              i.value_amount::text AS value
       FROM public.stock_entry_items i
       JOIN public.materials m ON m.id = i.material_id
       WHERE i.entry_id = $1
       ORDER BY i.line_no`,
      [id]
    )

    return {
      ...row,
      structure: from.rows[0] ?? null,
      toStructure: to ? (to.rows[0] ?? null) : null,
      items: items.rows,
    }
  }

  router.get('/:id', async (req, res) => {
    try {
      const locationId = locationOf(req)

      if (!validId(req.params.id)) throw httpError(400, 'Invalid entry.')

      res.json(await loadEntry(pool, req.params.id, locationId))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ----- saving -------------------------------------------------------

  // A structure must be added in Structure Entry and belong to this
  // Location. Returns the ROOT estimate id and its Administrative
  // Sanction date.
  async function rootOf(db, estimateId, locationId) {
    const found = await db.query(
      `SELECT r.id::text AS root, r.location_id::text AS "locationId"
       FROM public.watershed_estimates e
       JOIN public.watershed_estimates r
         ON r.id = COALESCE(e.revision_of, e.id)
       WHERE e.id = $1
         AND EXISTS (
           SELECT 1 FROM public.structure_register g WHERE g.estimate_id = r.id
         )`,
      [estimateId]
    )

    if (found.rows.length === 0) {
      throw httpError(400, 'Select a structure that is added in Structure Entry.')
    }

    if (found.rows[0].locationId !== locationId) {
      throw httpError(403, 'This structure belongs to another Location.')
    }

    return found.rows[0].root
  }

  function parseBody(body, kind) {
    const text = (value) => String(value ?? '').trim()

    const locationId = text(body?.locationId)
    const estimateId = text(body?.estimateId)
    const toEstimateId = text(body?.toEstimateId)
    const entryDate = text(body?.entryDate)
    const reason = text(body?.reason)
    const remark = text(body?.remark)

    if (!validId(locationId)) throw httpError(400, 'Invalid Location.')

    if (!validId(estimateId)) {
      throw httpError(
        400,
        kind === 'TRANSFER' ? 'Select the From structure.' : 'Select the Structure.'
      )
    }

    if (kind === 'TRANSFER') {
      if (!validId(toEstimateId)) throw httpError(400, 'Select the To structure.')
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
      throw httpError(400, 'Enter the Date.')
    }

    if (remark.length > 300) {
      throw httpError(400, 'Remarks are too long (300 characters).')
    }

    if (kind === 'WRITEOFF') {
      if (!REASONS.includes(reason)) throw httpError(400, 'Select the Reason.')
      if (!remark) throw httpError(400, 'Remarks are compulsory for a Write-off.')
    }

    const list = body?.items

    if (!Array.isArray(list) || list.length === 0) {
      throw httpError(400, 'Add at least one Material.')
    }

    if (list.length > MAX_ITEMS) {
      throw httpError(400, `An entry can have at most ${MAX_ITEMS} Materials.`)
    }

    const seen = new Set()
    const items = list.map((item, index) => {
      const materialId = text(item?.materialId)
      const quantity = text(item?.quantity)
      const row = `Row ${index + 1}: `

      if (!validId(materialId)) throw httpError(400, `${row}select the Material.`)

      if (seen.has(materialId)) {
        throw httpError(400, 'A Material can be used only once in an entry.')
      }

      seen.add(materialId)

      if (!QUANTITY.test(quantity) || Number(quantity) <= 0) {
        throw httpError(
          400,
          `${row}Quantity must be more than 0 (up to 3 decimals).`
        )
      }

      return { materialId, quantity }
    })

    return {
      locationId,
      estimateId,
      toEstimateId: kind === 'TRANSFER' ? toEstimateId : '',
      entryDate,
      reason: kind === 'WRITEOFF' ? reason : '',
      remark,
      items,
    }
  }

  // The date may not be in the future or before the structure's AS date.
  async function checkDate(db, root, date, label) {
    const info = await db.query(
      `SELECT ($2::date > (now() AT TIME ZONE 'Asia/Kolkata')::date) AS future,
              ($2::date < (r.as_at AT TIME ZONE 'Asia/Kolkata')::date)
                AS "beforeAs"
       FROM public.watershed_estimates r WHERE r.id = $1`,
      [root, date]
    )

    if (info.rows[0]?.future) {
      throw httpError(400, 'The Date cannot be in the future.')
    }

    if (info.rows[0]?.beforeAs) {
      throw httpError(
        400,
        `The Date cannot be earlier than the Administrative Sanction date of ${label}.`
      )
    }
  }

  async function writeEntry(client, kind, values, root, toRoot, entryId, userId) {
    let id = entryId

    if (id) {
      await client.query(
        `UPDATE public.stock_entries
         SET estimate_id = $2, to_estimate_id = $3, entry_date = $4::date,
             reason = $5, remark = $6, updated_by = $7, updated_at = now()
         WHERE id = $1`,
        [
          id,
          root,
          toRoot,
          values.entryDate,
          values.reason || null,
          values.remark,
          userId,
        ]
      )
      await client.query(
        'DELETE FROM public.stock_entry_items WHERE entry_id = $1',
        [id]
      )
    } else {
      const next = await client.query(
        `SELECT COALESCE(MAX(entry_no), 0) + 1 AS no
         FROM public.stock_entries WHERE location_id = $1 AND kind = $2`,
        [values.locationId, kind]
      )

      const created = await client.query(
        `INSERT INTO public.stock_entries
           (kind, location_id, entry_no, estimate_id, to_estimate_id,
            entry_date, reason, remark, created_by, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6::date, $7, $8, $9, $9)
         RETURNING id::text AS id`,
        [
          kind,
          values.locationId,
          next.rows[0].no,
          root,
          toRoot,
          values.entryDate,
          values.reason || null,
          values.remark,
          userId,
        ]
      )

      id = created.rows[0].id
    }

    let line = 1

    for (const item of values.items) {
      // Write-off value = quantity x average purchase rate (this
      // structure first, else the Location's average, else 0).
      const done = await client.query(
        `WITH m AS (SELECT unit FROM public.materials WHERE id = $3),
              own AS (
                SELECT SUM(pi.amount) AS amt, SUM(pi.quantity) AS qty
                FROM public.purchases p
                JOIN public.purchase_items pi ON pi.purchase_id = p.id
                WHERE p.estimate_id = $5 AND pi.material_id = $3
              ),
              loc AS (
                SELECT SUM(pi.amount) AS amt, SUM(pi.quantity) AS qty
                FROM public.purchases p
                JOIN public.purchase_items pi ON pi.purchase_id = p.id
                WHERE p.location_id = $6 AND pi.material_id = $3
              ),
              rate AS (
                SELECT COALESCE(
                         CASE WHEN own.qty > 0 THEN own.amt / own.qty END,
                         CASE WHEN loc.qty > 0 THEN loc.amt / loc.qty END,
                         0) AS r
                FROM own, loc
              )
         INSERT INTO public.stock_entry_items
           (entry_id, line_no, material_id, unit, quantity, value_amount)
         SELECT $1, $2, $3, m.unit, $4::numeric,
                CASE WHEN $7 = 'WRITEOFF'
                     THEN ROUND($4::numeric * rate.r, 2) END
         FROM m, rate
         RETURNING id`,
        [id, line, item.materialId, item.quantity, root, values.locationId, kind]
      )

      if (done.rows.length === 0) {
        throw httpError(400, `Row ${line}: the Material no longer exists.`)
      }

      line += 1
    }

    return id
  }

  async function save(req, entryId) {
    const kind = kindOf(req.body?.kind ?? req.query.kind)
    const values = parseBody(req.body, kind)
    const userId = req.user?.id ?? null

    const id = await inTransaction(async (client) => {
      // One writer per Location at a time (numbers and stock checks).
      await client.query('SELECT pg_advisory_xact_lock($1::bigint)', [
        values.locationId,
      ])

      if (entryId) {
        const found = await client.query(
          `SELECT kind FROM public.stock_entries
           WHERE id = $1 AND location_id = $2 FOR UPDATE`,
          [entryId, values.locationId]
        )

        if (found.rows.length === 0) throw httpError(404, 'Entry not found.')

        if (found.rows[0].kind !== kind) {
          throw httpError(400, 'Invalid entry kind.')
        }
      }

      const root = await rootOf(client, values.estimateId, values.locationId)
      let toRoot = null

      await checkDate(
        client,
        root,
        values.entryDate,
        kind === 'TRANSFER' ? 'the From structure' : 'the structure'
      )

      if (kind === 'TRANSFER') {
        toRoot = await rootOf(client, values.toEstimateId, values.locationId)

        if (toRoot === root) {
          throw httpError(400, 'From and To structure cannot be the same.')
        }

        await checkDate(client, toRoot, values.entryDate, 'the To structure')
      }

      const id = await writeEntry(
        client,
        kind,
        values,
        root,
        toRoot,
        entryId,
        userId
      )

      // When an entry is EDITED, the old structure(s) also lose or regain
      // stock, so check the old ones too.
      await assertStockNotNegative(
        client,
        [root, toRoot, ...(entryId ? req._oldRoots ?? [] : [])],
        'Not saved.'
      )

      return id
    })

    return { id, locationId: values.locationId }
  }

  router.post('/', async (req, res) => {
    try {
      const saved = await save(req, null)

      res.status(201).json(await loadEntry(pool, saved.id, saved.locationId))
    } catch (error) {
      handleError(error, res)
    }
  })

  router.put('/:id', async (req, res) => {
    try {
      if (!validId(req.params.id)) throw httpError(400, 'Invalid entry.')

      // The structures the entry had before this change.
      const before = await pool.query(
        'SELECT estimate_id::text AS a, to_estimate_id::text AS b FROM public.stock_entries WHERE id = $1',
        [req.params.id]
      )

      req._oldRoots = before.rows.flatMap((row) => [row.a, row.b])

      const saved = await save(req, req.params.id)

      res.json(await loadEntry(pool, saved.id, saved.locationId))
    } catch (error) {
      handleError(error, res)
    }
  })

  // Only the admins reach this (the access guard). Deleting an Issue,
  // Transfer-out or Write-off gives the stock back. Deleting a Transfer
  // takes the stock back from the To structure, so that must not go below 0.
  router.delete('/:id', async (req, res) => {
    try {
      const locationId = locationOf(req)

      if (!validId(req.params.id)) throw httpError(400, 'Invalid entry.')

      await inTransaction(async (client) => {
        await client.query('SELECT pg_advisory_xact_lock($1::bigint)', [
          locationId,
        ])

        const found = await client.query(
          `SELECT estimate_id::text AS a, to_estimate_id::text AS b
           FROM public.stock_entries
           WHERE id = $1 AND location_id = $2 FOR UPDATE`,
          [req.params.id, locationId]
        )

        if (found.rows.length === 0) throw httpError(404, 'Entry not found.')

        await client.query('DELETE FROM public.stock_entries WHERE id = $1', [
          req.params.id,
        ])

        await assertStockNotNegative(
          client,
          [found.rows[0].a, found.rows[0].b],
          'Not deleted.'
        )
      })

      res.json({ message: 'Entry deleted.' })
    } catch (error) {
      handleError(error, res)
    }
  })

  return router
}
