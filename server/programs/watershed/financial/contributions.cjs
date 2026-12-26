const express = require('express')

// Community Contribution entry (Watershed > Financial Entry).
//
// The list of contributions of ONE structure is read and saved as a whole
// (Save at the bottom of the screen), like the Labour tab:
//   GET /?estimateId=&locationId=  the rows of the structure
//   PUT /                          { locationId, estimateId, rows: [...] }
//
// A row that Payment Entry has mapped (payment_entry_id filled) is locked:
// it is never changed, and it can not be removed.
//
// Table: structure_contributions (migration 048).
module.exports = function (pool) {
  const router = express.Router()

  const maxId = 9223372036854775807n
  const MODES = ['LABOUR', 'MATERIAL', 'CASH']
  const MAX_ROWS = 2000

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
        message: 'A Receipt No. is already used in the Watershed program.',
      })
    }

    if (error.code === '23514' || error.code === '22003') {
      return res
        .status(400)
        .json({ message: 'A value is outside the allowed range.' })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message: 'A Vendor, Material or person no longer exists.',
      })
    }

    console.error('Community Contribution failed. Code:', error.code)
    res.status(500).json({
      message: 'Community Contribution failed. Please try again.',
    })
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

  // The structure (original estimate) of any revision id, in this Location,
  // added in Structure Entry.
  async function structureOf(db, estimateId, locationId) {
    const found = await db.query(
      `SELECT COALESCE(e.revision_of, e.id)::text AS root,
              e.location_id::text AS "locationId"
       FROM public.watershed_estimates e
       WHERE e.id = $1
         AND EXISTS (
           SELECT 1 FROM public.structure_register g
           WHERE g.estimate_id = COALESCE(e.revision_of, e.id)
         )`,
      [estimateId]
    )

    if (found.rows.length === 0) {
      throw httpError(404, 'This structure has not been added yet.')
    }

    if (found.rows[0].locationId !== locationId) {
      throw httpError(403, 'This structure belongs to another Location.')
    }

    return found.rows[0].root
  }

  async function loadRows(db, root) {
    const result = await db.query(
      `SELECT c.id::text AS id,
              c.mode,
              c.labour_category AS "labourCategory",
              c.material_id::text AS "materialId",
              mt.name AS "materialName",
              c.book_no AS "bookNo",
              c.receipt_no AS "receiptNo",
              to_char(c.receipt_date, 'YYYY-MM-DD') AS "receiptDate",
              c.contribution_amount::text AS amount,
              c.maint_fund::text AS "maintFund",
              c.member_id::text AS "memberId",
              c.member_sssm_id AS "sssmId",
              m.name AS "labourName",
              c.vendor_id::text AS "vendorId",
              v.vendor_name AS "vendorName",
              c.remark,
              (c.payment_entry_id IS NOT NULL) AS locked
       FROM public.structure_contributions c
       LEFT JOIN public.materials mt ON mt.id = c.material_id
       LEFT JOIN public.members m ON m.id = c.member_id
       LEFT JOIN public.vendors v ON v.id = c.vendor_id
       WHERE c.estimate_id = $1
       ORDER BY c.line_no, c.id`,
      [root]
    )

    return result.rows
  }

  function inputs(req) {
    const locationId = String(req.query.locationId ?? req.body?.locationId ?? '')
    const estimateId = String(req.query.estimateId ?? req.body?.estimateId ?? '')

    if (!validId(locationId)) throw httpError(400, 'Invalid Location.')
    if (!validId(estimateId)) throw httpError(400, 'Invalid structure.')

    return { locationId, estimateId }
  }

  router.get('/', async (req, res) => {
    try {
      const { locationId, estimateId } = inputs(req)
      const root = await structureOf(pool, estimateId, locationId)

      res.json(await loadRows(pool, root))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ----- saving -------------------------------------------------------

  const MONEY = /^\d{1,11}(\.\d{1,2})?$/

  function parseRows(list) {
    if (!Array.isArray(list) || list.length > MAX_ROWS) {
      throw httpError(400, 'The contribution list is not valid.')
    }

    const text = (value) => String(value ?? '').trim()
    const receipts = new Set()

    return list.map((item, index) => {
      const row = `Row ${index + 1}: `
      const id = text(item?.id)
      const mode = text(item?.mode).toUpperCase()
      // No Labour / S-Labour category: a contribution belongs to the person.
      const categoryText = 'LABOUR'
      const materialId = text(item?.materialId)
      const memberId = text(item?.memberId)
      const vendorId = text(item?.vendorId)
      const bookNo = text(item?.bookNo)
      const receiptNo = text(item?.receiptNo)
      const receiptDate = text(item?.receiptDate)
      const amount = text(item?.amount)
      const maintFund = text(item?.maintFund) || '0'
      const remark = text(item?.remark)

      if (id && !validId(id)) throw httpError(400, `${row}invalid row.`)

      if (!MODES.includes(mode)) {
        throw httpError(400, `${row}select the Mode.`)
      }

      if (mode === 'MATERIAL') {
        if (!validId(materialId)) {
          throw httpError(400, `${row}select the Material.`)
        }
      } else if (materialId) {
        throw httpError(400, `${row}Material is only for Mode Material.`)
      }

      if (!['LABOUR', 'SKILLED'].includes(categoryText)) {
        throw httpError(400, `${row}invalid Labour category.`)
      }

      if (Boolean(memberId) === Boolean(vendorId)) {
        throw httpError(
          400,
          `${row}a row needs a Labour person or a Vendor (not both).`
        )
      }

      if (memberId && !validId(memberId)) {
        throw httpError(400, `${row}invalid Labour person.`)
      }

      if (vendorId && !validId(vendorId)) {
        throw httpError(400, `${row}select the Vendor.`)
      }

      if (bookNo.length > 20) {
        throw httpError(400, `${row}Book No. is too long (20 characters).`)
      }

      if (!receiptNo) throw httpError(400, `${row}enter the Receipt No.`)

      if (receiptNo.length > 20) {
        throw httpError(400, `${row}Receipt No. is too long (20 characters).`)
      }

      const key = receiptNo.toUpperCase()

      if (receipts.has(key)) {
        throw httpError(
          400,
          `${row}Receipt No. ${receiptNo} is used twice in this list.`
        )
      }

      receipts.add(key)

      if (!/^\d{4}-\d{2}-\d{2}$/.test(receiptDate)) {
        throw httpError(400, `${row}enter the Receipt Date.`)
      }

      if (!MONEY.test(amount) || Number(amount) <= 0) {
        throw httpError(
          400,
          `${row}Contribution amount must be more than 0 (up to 2 decimals).`
        )
      }

      if (!MONEY.test(maintFund)) {
        throw httpError(
          400,
          `${row}Maint. Fund must be 0 or more (up to 2 decimals).`
        )
      }

      if (remark.length > 200) {
        throw httpError(400, `${row}Remarks are too long (200 characters).`)
      }

      return {
        id,
        mode,
        materialId,
        memberId,
        vendorId,
        // A Vendor row has no Labour category.
        category: memberId ? categoryText : 'LABOUR',
        bookNo,
        receiptNo,
        receiptDate,
        amount,
        maintFund,
        remark,
        position: index + 1,
      }
    })
  }

  router.put('/', async (req, res) => {
    try {
      const { locationId, estimateId } = inputs(req)
      const rows = parseRows(req.body?.rows)

      await inTransaction(async (client) => {
        const root = await structureOf(client, estimateId, locationId)

        // One save at a time per structure.
        await client.query(
          'SELECT 1 FROM public.structure_register WHERE estimate_id = $1 FOR UPDATE',
          [root]
        )

        const existing = await client.query(
          `SELECT id::text AS id, (payment_entry_id IS NOT NULL) AS locked
           FROM public.structure_contributions WHERE estimate_id = $1`,
          [root]
        )
        const known = new Map(existing.rows.map((r) => [r.id, r.locked]))
        const sent = new Set(rows.filter((r) => r.id).map((r) => r.id))

        for (const row of rows) {
          if (row.id && !known.has(row.id)) {
            throw httpError(
              400,
              `Row ${row.position}: this row no longer exists. Reload the list.`
            )
          }
        }

        for (const [id, locked] of known) {
          if (locked && !sent.has(id)) {
            throw httpError(
              409,
              'A contribution that is mapped in Payment Entry cannot be removed.'
            )
          }
        }

        // People: only from this structure's Labour list (category Labour)
        // or S-Labour list (category Skilled Labour). One person may be in
        // both lists, so the lookup is kept per list.
        const people = new Map()
        const LISTS = [
          ['LABOUR', 'structure_labour', 'Labour'],
        ]

        for (const [category, table, label] of LISTS) {
          const ids = [
            ...new Set(
              rows
                .filter((r) => r.memberId && r.category === category)
                .map((r) => r.memberId)
            ),
          ]

          if (ids.length === 0) continue

          const found = await client.query(
            `SELECT m.id::text AS id, m.member_sssm_id, m.job_card_member_id,
                    h.family_sssm_id, h.job_card_number
             FROM public.${table} sl
             JOIN public.members m ON m.id = sl.member_id
             JOIN public.households h ON h.id = m.household_id
             WHERE sl.estimate_id = $1 AND sl.member_id = ANY($2::bigint[])`,
            [root, ids]
          )

          for (const person of found.rows) {
            people.set(`${category}:${person.id}`, person)
          }

          for (const row of rows) {
            if (
              row.memberId &&
              row.category === category &&
              !people.has(`${category}:${row.memberId}`)
            ) {
              throw httpError(
                400,
                `Row ${row.position}: this person is not in the ${label} list of the structure.`
              )
            }
          }
        }

        // Receipt No.: unique in the whole Watershed program.
        for (const row of rows) {
          const clash = await client.query(
            `SELECT 1 FROM public.structure_contributions
             WHERE UPPER(BTRIM(receipt_no)) = UPPER($1)
               AND ($2 = '' OR id <> $2::bigint)
             LIMIT 1`,
            [row.receiptNo, row.id]
          )

          if (clash.rows.length > 0) {
            throw httpError(
              409,
              `Row ${row.position}: Receipt No. ${row.receiptNo} is already used in the Watershed program.`
            )
          }
        }

        const future = await client.query(
          `SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date::text AS today`
        )

        for (const row of rows) {
          if (row.receiptDate > future.rows[0].today) {
            throw httpError(
              400,
              `Row ${row.position}: the Receipt Date cannot be in the future.`
            )
          }
        }

        // Remove the rows that are no longer in the list (none are locked).
        await client.query(
          `DELETE FROM public.structure_contributions
           WHERE estimate_id = $1 AND NOT (id = ANY($2::bigint[]))`,
          [root, [...sent]]
        )

        for (const row of rows) {
          if (row.id && known.get(row.id)) {
            // Locked: only its position may change.
            await client.query(
              'UPDATE public.structure_contributions SET line_no = $2 WHERE id = $1',
              [row.id, row.position]
            )
            continue
          }

          const person = row.memberId
            ? people.get(`${row.category}:${row.memberId}`)
            : null
          const values = [
            row.mode,
            row.mode === 'MATERIAL' ? row.materialId : null,
            row.bookNo,
            row.receiptNo,
            row.receiptDate,
            row.amount,
            row.maintFund,
            row.memberId || null,
            person?.family_sssm_id ?? null,
            person?.job_card_number ?? null,
            person?.member_sssm_id ?? null,
            person?.job_card_member_id ?? null,
            row.vendorId || null,
            row.remark,
            row.position,
            row.category,
          ]

          if (row.id) {
            await client.query(
              `UPDATE public.structure_contributions
               SET mode = $2, material_id = $3, book_no = $4, receipt_no = $5,
                   receipt_date = $6::date, contribution_amount = $7,
                   maint_fund = $8, member_id = $9, family_sssm_id = $10,
                   job_card_number = $11, member_sssm_id = $12,
                   job_card_member_id = $13, vendor_id = $14, remark = $15,
                   line_no = $16, labour_category = $17, updated_at = now()
               WHERE id = $1`,
              [row.id, ...values]
            )
          } else {
            await client.query(
              `INSERT INTO public.structure_contributions
                 (estimate_id, location_id, mode, material_id, book_no,
                  receipt_no, receipt_date, contribution_amount, maint_fund,
                  member_id, family_sssm_id, job_card_number, member_sssm_id,
                  job_card_member_id, vendor_id, remark, line_no,
                  labour_category)
               VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8, $9, $10, $11,
                       $12, $13, $14, $15, $16, $17, $18)`,
              [root, locationId, ...values]
            )
          }
        }
      })

      const root = await structureOf(pool, estimateId, locationId)

      res.json(await loadRows(pool, root))
    } catch (error) {
      handleError(error, res)
    }
  })

  return router
}
