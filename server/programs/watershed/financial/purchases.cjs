const express = require('express')
const { assertStockNotNegative } = require('./stock-check.cjs')

// Purchase Entry (Watershed > Financial Entry, Location level).
//
// One bill = one Vendor + one Bill number + one Bill date + ONE structure,
// with one row per Material. The amounts are worked out HERE (the screen
// shows the same figures while typing, but the server is the one that counts):
//   Amount     = Quantity x Rate           (2 decimals)
//   GST amount = Amount x GST % / 100      (2 decimals)
//   Total      = Amount + GST amount
//   Grand Total = sum of the line Totals, rounded to a whole rupee.
//
// Tables: purchases, purchase_items (migration 047).
module.exports = function (pool) {
  const router = express.Router()

  const maxId = 9223372036854775807n

  // The structures that can be bought for are the ones added in Structure
  // Entry (structure_register); the same sanction statuses as Structure Entry.
  const SANCTIONED = [
    'administratively_sanctioned',
    'pending_competent_authority',
    'approved_by_competent_authority',
  ]

  const MAX_ITEMS = 60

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
      const name = String(error.constraint)

      if (name.includes('material')) {
        return res.status(400).json({
          message: 'A Material can be used only once in a bill.',
        })
      }

      return res.status(409).json({
        message:
          'This Vendor, Bill number and Bill date are already saved in another bill.',
      })
    }

    if (error.code === '23514' || error.code === '22003') {
      return res
        .status(400)
        .json({ message: 'A value is outside the allowed range.' })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message: 'The Vendor, Material or Structure no longer exists.',
      })
    }

    console.error('Purchase Entry failed. Code:', error.code)
    res
      .status(500)
      .json({ message: 'Purchase Entry failed. Please try again.' })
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

  // A bill that Payment Entry has mapped (a vendor line of a payment)
  // cannot be edited or deleted by anybody. Removing the line, or deleting
  // the unpaid payment, frees the bill again.
  async function isLocked(db, purchaseId) {
    const found = await db.query(
      `SELECT 1 FROM public.structure_payment_lines
       WHERE purchase_id = $1 LIMIT 1`,
      [purchaseId]
    )

    return found.rows.length > 0
  }

  // ----- reading ------------------------------------------------------

  const headerSql = `
    SELECT p.id::text AS id,
           p.purchase_code AS "purchaseCode",
           p.location_id::text AS "locationId",
           p.bill_number AS "billNumber",
           to_char(p.bill_date, 'YYYY-MM-DD') AS "billDate",
           p.vendor_id::text AS "vendorId",
           v.vendor_name AS "vendorName",
           v.gst_registration_no AS "vendorGst",
           p.estimate_id::text AS "estimateId",
           public.estimate_display_code(r.id) AS "spsCode",
           r.work_name AS "workName",
           vi.name AS "villageName",
           cur.sanction_number AS "sanctionNumber",
           p.remark,
           p.purchase_amount::text AS "purchaseAmount",
           p.total_gst::text AS "totalGst",
           p.grand_total::text AS "grandTotal"
    FROM public.purchases p
    JOIN public.vendors v ON v.id = p.vendor_id
    JOIN public.watershed_estimates r ON r.id = p.estimate_id
    JOIN public.villages vi ON vi.id = r.village_id
    LEFT JOIN LATERAL (
      SELECT c.sanction_number
      FROM public.watershed_estimates c
      WHERE COALESCE(c.revision_of, c.id) = r.id
        AND c.status = ANY($2::text[])
      ORDER BY c.revision_no DESC
      LIMIT 1
    ) cur ON TRUE`

  async function loadPurchase(db, id, locationId) {
    const head = await db.query(
      `${headerSql} WHERE p.id = $1 AND p.location_id = $3`,
      [id, SANCTIONED, locationId]
    )

    if (head.rows.length === 0) {
      throw httpError(404, 'Purchase not found.')
    }

    const items = await db.query(
      `SELECT i.material_id::text AS "materialId",
              m.name AS "materialName",
              i.unit,
              trim_scale(i.quantity)::text AS quantity,
              trim_scale(i.rate)::text AS rate,
              i.amount::text AS amount,
              trim_scale(i.gst_percent)::text AS "gstPercent",
              i.gst_amount::text AS "gstAmount",
              i.total_amount::text AS "totalAmount"
       FROM public.purchase_items i
       JOIN public.materials m ON m.id = i.material_id
       WHERE i.purchase_id = $1
       ORDER BY i.line_no`,
      [id]
    )

    return {
      ...head.rows[0],
      locked: await isLocked(db, id),
      items: items.rows,
    }
  }

  function locationOf(req) {
    const locationId = String(req.query.locationId ?? '')

    if (!validId(locationId)) {
      throw httpError(400, 'Invalid Location.')
    }

    return locationId
  }

  // The list: one row per material of every bill.
  router.get('/', async (req, res) => {
    try {
      const locationId = locationOf(req)

      const result = await pool.query(
        `SELECT p.id::text AS "purchaseId",
                p.purchase_code AS "purchaseCode",
                p.bill_number AS "billNumber",
                to_char(p.bill_date, 'YYYY-MM-DD') AS "billDate",
                v.vendor_name AS "vendorName",
                m.name AS "materialName",
                i.total_amount::text AS amount
         FROM public.purchases p
         JOIN public.purchase_items i ON i.purchase_id = p.id
         JOIN public.vendors v ON v.id = p.vendor_id
         JOIN public.materials m ON m.id = i.material_id
         WHERE p.location_id = $1
         ORDER BY p.bill_date DESC, p.id DESC, i.line_no`,
        [locationId]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  // Is this Vendor + Bill number + Bill date already saved? (asked by the
  // screen while typing, before Save.)
  router.get('/check', async (req, res) => {
    try {
      const locationId = locationOf(req)
      const vendorId = String(req.query.vendorId ?? '')
      const billNumber = String(req.query.billNumber ?? '').trim()
      const billDate = String(req.query.billDate ?? '')
      const exceptId = String(req.query.exceptId ?? '')

      if (
        !validId(vendorId) ||
        !billNumber ||
        !/^\d{4}-\d{2}-\d{2}$/.test(billDate)
      ) {
        return res.json({ exists: false })
      }

      const found = await pool.query(
        `SELECT id::text AS id, purchase_code AS "purchaseCode",
                location_id::text AS "locationId"
         FROM public.purchases
         WHERE vendor_id = $1
           AND UPPER(BTRIM(bill_number)) = UPPER($2)
           AND bill_date = $3::date
           AND ($4 = '' OR id <> $4::bigint)`,
        [vendorId, billNumber, billDate, validId(exceptId) ? exceptId : '']
      )

      if (found.rows.length === 0) return res.json({ exists: false })

      const row = found.rows[0]

      res.json({
        exists: true,
        id: row.locationId === locationId ? row.id : null,
        purchaseCode: row.purchaseCode,
        sameLocation: row.locationId === locationId,
      })
    } catch (error) {
      handleError(error, res)
    }
  })

  router.get('/:id', async (req, res) => {
    try {
      const locationId = locationOf(req)

      if (!validId(req.params.id)) {
        throw httpError(400, 'Invalid Purchase.')
      }

      res.json(await loadPurchase(pool, req.params.id, locationId))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ----- saving -------------------------------------------------------

  const QUANTITY = /^\d{1,11}(\.\d{1,3})?$/
  const MONEY = /^\d{1,11}(\.\d{1,2})?$/
  const PERCENT = /^\d{1,3}(\.\d{1,2})?$/

  function parseBody(body) {
    const text = (value) => String(value ?? '').trim()

    const locationId = text(body?.locationId)
    const vendorId = text(body?.vendorId)
    const estimateId = text(body?.estimateId)
    const billNumber = text(body?.billNumber)
    const billDate = text(body?.billDate)
    const remark = text(body?.remark)

    if (!validId(locationId)) throw httpError(400, 'Invalid Location.')
    if (!validId(vendorId)) throw httpError(400, 'Select the Vendor.')
    if (!validId(estimateId)) throw httpError(400, 'Select the Structure.')
    if (!billNumber) throw httpError(400, 'Enter the Bill number.')
    if (billNumber.length > 40) {
      throw httpError(400, 'The Bill number is too long (40 characters).')
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(billDate)) {
      throw httpError(400, 'Enter the Bill date.')
    }
    if (remark.length > 300) {
      throw httpError(400, 'Remarks are too long (300 characters).')
    }

    const list = body?.items

    if (!Array.isArray(list) || list.length === 0) {
      throw httpError(400, 'Add at least one Material to the bill.')
    }

    if (list.length > MAX_ITEMS) {
      throw httpError(400, `A bill can have at most ${MAX_ITEMS} Materials.`)
    }

    const seen = new Set()
    const items = list.map((item, index) => {
      const materialId = text(item?.materialId)
      const quantity = text(item?.quantity)
      const rate = text(item?.rate)
      const gstPercent = text(item?.gstPercent) || '0'
      const row = `Row ${index + 1}: `

      if (!validId(materialId)) {
        throw httpError(400, `${row}select the Material.`)
      }

      if (seen.has(materialId)) {
        throw httpError(400, 'A Material can be used only once in a bill.')
      }

      seen.add(materialId)

      if (!QUANTITY.test(quantity) || Number(quantity) <= 0) {
        throw httpError(
          400,
          `${row}Quantity must be more than 0 (up to 3 decimals).`
        )
      }

      if (!MONEY.test(rate) || Number(rate) <= 0) {
        throw httpError(
          400,
          `${row}Rate must be more than 0 (up to 2 decimals).`
        )
      }

      if (!PERCENT.test(gstPercent) || Number(gstPercent) > 100) {
        throw httpError(400, `${row}GST % must be from 0 to 100.`)
      }

      return { materialId, quantity, rate, gstPercent }
    })

    return {
      locationId,
      vendorId,
      estimateId,
      billNumber,
      billDate,
      remark,
      items,
    }
  }

  // Checks that need the database; returns the root estimate id.
  async function checkBill(db, values) {
    // Structure: added in Structure Entry, in this Location.
    const structure = await db.query(
      `SELECT r.id::text AS root,
              r.location_id::text AS "locationId",
              ($2::date < r.as_at::date) AS "beforeAs"
       FROM public.watershed_estimates e
       JOIN public.watershed_estimates r
         ON r.id = COALESCE(e.revision_of, e.id)
       WHERE e.id = $1
         AND EXISTS (
           SELECT 1 FROM public.structure_register g WHERE g.estimate_id = r.id
         )`,
      [values.estimateId, values.billDate]
    )

    if (structure.rows.length === 0) {
      throw httpError(400, 'Select a structure that is added in Structure Entry.')
    }

    if (structure.rows[0].locationId !== values.locationId) {
      throw httpError(403, 'This structure belongs to another Location.')
    }

    if (structure.rows[0].beforeAs) {
      throw httpError(
        400,
        'The Bill date cannot be earlier than the Administrative Sanction date of the structure.'
      )
    }

    const future = await db.query(
      `SELECT ($1::date > (now() AT TIME ZONE 'Asia/Kolkata')::date) AS future`,
      [values.billDate]
    )

    if (future.rows[0].future) {
      throw httpError(400, 'The Bill date cannot be in the future.')
    }

    // Vendor, and the GST rule: GST above 0 needs the Vendor's GST number.
    const vendor = await db.query(
      `SELECT vendor_name, COALESCE(BTRIM(gst_registration_no), '') AS gst
       FROM public.vendors WHERE id = $1`,
      [values.vendorId]
    )

    if (vendor.rows.length === 0) {
      throw httpError(400, 'The selected Vendor no longer exists.')
    }

    const hasGst = values.items.some((item) => Number(item.gstPercent) > 0)

    if (hasGst && vendor.rows[0].gst === '') {
      throw httpError(
        400,
        `${vendor.rows[0].vendor_name} has no GST Registration No. in Vendor Master. Add it there, or enter GST as 0.`
      )
    }

    return structure.rows[0].root
  }

  // Writes the bill and its rows. Amounts are worked out by the database.
  async function writeBill(client, values, root, purchaseId) {
    let id = purchaseId

    if (id) {
      await client.query(
        `UPDATE public.purchases
         SET vendor_id = $2, estimate_id = $3, bill_number = $4,
             bill_date = $5::date, remark = $6, updated_at = now()
         WHERE id = $1`,
        [
          id,
          values.vendorId,
          root,
          values.billNumber,
          values.billDate,
          values.remark,
        ]
      )
      await client.query(
        'DELETE FROM public.purchase_items WHERE purchase_id = $1',
        [id]
      )
    } else {
      const created = await client.query(
        `INSERT INTO public.purchases
           (location_id, estimate_id, vendor_id, bill_number, bill_date,
            remark, purchase_amount, total_gst, grand_total)
         VALUES ($1, $2, $3, $4, $5::date, $6, 0, 0, 0)
         RETURNING id::text AS id`,
        [
          values.locationId,
          root,
          values.vendorId,
          values.billNumber,
          values.billDate,
          values.remark,
        ]
      )

      id = created.rows[0].id
    }

    let line = 1

    for (const item of values.items) {
      const done = await client.query(
        `WITH m AS (SELECT unit FROM public.materials WHERE id = $3),
              a AS (SELECT ROUND($4::numeric * $5::numeric, 2) AS amount),
              g AS (
                SELECT a.amount,
                       ROUND(a.amount * $6::numeric / 100, 2) AS gst
                FROM a
              )
         INSERT INTO public.purchase_items
           (purchase_id, line_no, material_id, unit, quantity, rate, amount,
            gst_percent, gst_amount, total_amount)
         SELECT $1, $2, $3, m.unit, $4::numeric, $5::numeric, g.amount,
                $6::numeric, g.gst, g.amount + g.gst
         FROM m, g
         RETURNING id`,
        [
          id,
          line,
          item.materialId,
          item.quantity,
          item.rate,
          item.gstPercent,
        ]
      )

      if (done.rows.length === 0) {
        throw httpError(400, `Row ${line}: the Material no longer exists.`)
      }

      line += 1
    }

    await client.query(
      `UPDATE public.purchases p
       SET purchase_amount = s.amount,
           total_gst = s.gst,
           grand_total = ROUND(s.total, 0)
       FROM (
         SELECT COALESCE(SUM(amount), 0) AS amount,
                COALESCE(SUM(gst_amount), 0) AS gst,
                COALESCE(SUM(total_amount), 0) AS total
         FROM public.purchase_items WHERE purchase_id = $1
       ) s
       WHERE p.id = $1`,
      [id]
    )

    return id
  }

  router.post('/', async (req, res) => {
    try {
      const values = parseBody(req.body)

      const id = await inTransaction(async (client) => {
        const root = await checkBill(client, values)
        return writeBill(client, values, root, null)
      })

      res.status(201).json(await loadPurchase(pool, id, values.locationId))
    } catch (error) {
      handleError(error, res)
    }
  })

  router.put('/:id', async (req, res) => {
    try {
      if (!validId(req.params.id)) {
        throw httpError(400, 'Invalid Purchase.')
      }

      const values = parseBody(req.body)

      await inTransaction(async (client) => {
        await client.query('SELECT pg_advisory_xact_lock($1::bigint)', [
          values.locationId,
        ])

        const found = await client.query(
          'SELECT id, estimate_id::text AS "estimateId" FROM public.purchases WHERE id = $1 AND location_id = $2 FOR UPDATE',
          [req.params.id, values.locationId]
        )

        if (found.rows.length === 0) {
          throw httpError(404, 'Purchase not found.')
        }

        if (await isLocked(client, req.params.id)) {
          throw httpError(
            409,
            'This bill is mapped in Payment Entry, so it cannot be changed.'
          )
        }

        const root = await checkBill(client, values)
        await writeBill(client, values, root, req.params.id)

        // Material Stock: the stock of a material on a structure may not
        // go below 0 because of this change.
        await assertStockNotNegative(
          client,
          [found.rows[0].estimateId, root],
          'Bill not changed.'
        )
      })

      res.json(await loadPurchase(pool, req.params.id, values.locationId))
    } catch (error) {
      handleError(error, res)
    }
  })

  // Only the admins reach this (the access guard); a locked bill is refused.
  router.delete('/:id', async (req, res) => {
    try {
      const locationId = locationOf(req)

      if (!validId(req.params.id)) {
        throw httpError(400, 'Invalid Purchase.')
      }

      await inTransaction(async (client) => {
        await client.query('SELECT pg_advisory_xact_lock($1::bigint)', [
          locationId,
        ])

        const found = await client.query(
          'SELECT id, estimate_id::text AS "estimateId" FROM public.purchases WHERE id = $1 AND location_id = $2 FOR UPDATE',
          [req.params.id, locationId]
        )

        if (found.rows.length === 0) {
          throw httpError(404, 'Purchase not found.')
        }

        if (await isLocked(client, req.params.id)) {
          throw httpError(
            409,
            'This bill is mapped in Payment Entry, so it cannot be deleted.'
          )
        }

        await client.query('DELETE FROM public.purchases WHERE id = $1', [
          req.params.id,
        ])

        await assertStockNotNegative(
          client,
          [found.rows[0].estimateId],
          'Bill not deleted.'
        )
      })

      res.json({ message: 'Purchase deleted.' })
    } catch (error) {
      handleError(error, res)
    }
  })

  return router
}
