const express = require('express')

// Payment Entry (Watershed > Financial Entry, structure level).
//
// ONE payment = ONE Measurement Book entry (an entry is paid only once).
// A payment has lines: Labour people, S-Labour (skilled) people and Vendor
// bills. Everything that is counted is counted HERE:
//   Payable = Amount - Deduction - Contribution - Maint. Fund   (per line)
//   T. Amount = total of the line Amounts, and so on.
//
// Rules kept here:
//   * Paid = N: the payment can be changed and deleted (by admins).
//     Paid = Y: it is locked. Only Program Admin may correct an ACCOUNT
//     NUMBER of a line (PATCH /:id/accounts), never an amount.
//   * A Labour / S-Labour person comes only from that list of the structure;
//     Labour days + S-Labour days of one person cannot be more than the days
//     of the period.
//   * A purchase bill and a contribution receipt can be mapped once; they are
//     locked (cannot be edited or deleted) while a payment holds them, and
//     free again when the line or the payment is removed.
//   * All payments of a structure together can never be more than the
//     sanctioned estimate amount.
//   * Co-funded: NIL (all to the project donor), FULL (all to the
//     co-funder) or PARTIAL (the typed amount to the co-funder, the rest to
//     the project; never more than T. Amount).
//
// FUTURE (not built): Data Entry submits -> Program Officer submits -> only
// then the demand sheets can be printed. The columns status, submitted_*,
// approved_* exist (migration 051); nothing reads or writes them yet.
//
// Tables: structure_payments, structure_payment_lines (migration 051).
module.exports = function (pool) {
  const router = express.Router()

  const maxId = 9223372036854775807n

  const SANCTIONED = [
    'administratively_sanctioned',
    'pending_competent_authority',
    'approved_by_competent_authority',
  ]

  const MAX_LINES = 600
  const MONEY = /^\d{1,11}(\.\d{1,2})?$/
  const DATE = /^\d{4}-\d{2}-\d{2}$/
  const KINDS = ['LABOUR', 'SKILLED', 'VENDOR']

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

      if (name.includes('mb_entry')) {
        return res.status(409).json({
          message: 'A payment is already made for this Measurement Book entry.',
        })
      }

      if (name.includes('purchase')) {
        return res.status(409).json({
          message: 'A purchase bill is already mapped in another payment.',
        })
      }

      return res.status(409).json({
        message: 'The same person is used twice in one list of the payment.',
      })
    }

    if (error.code === '23514' || error.code === '22003') {
      return res
        .status(400)
        .json({ message: 'A value is outside the allowed range.' })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message: 'A person, Vendor, bill or entry no longer exists.',
      })
    }

    console.error('Payment Entry failed. Code:', error.code)
    res.status(500).json({ message: 'Payment Entry failed. Please try again.' })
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

  const text = (value) => String(value ?? '').trim()
  const cents = (value) => Math.round(Number(value) * 100)
  const money = (centsValue) => (centsValue / 100).toFixed(2)

  // The structure (original estimate) of any revision id, added in
  // Structure Entry and in this Location.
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

  function readQuery(req) {
    const locationId = text(req.query.locationId ?? req.body?.locationId)
    const estimateId = text(req.query.estimateId ?? req.body?.estimateId)

    if (!validId(locationId)) throw httpError(400, 'Invalid Location.')
    if (!validId(estimateId)) throw httpError(400, 'Invalid structure.')

    return { locationId, estimateId }
  }

  // The sanctioned estimate amount of the structure (its latest sanctioned
  // revision).
  async function estimateAmount(db, root) {
    const found = await db.query(
      `SELECT e.grand_total::text AS total
       FROM public.watershed_estimates e
       WHERE COALESCE(e.revision_of, e.id) = $1
         AND e.status = ANY($2::text[])
       ORDER BY e.revision_no DESC
       LIMIT 1`,
      [root, SANCTIONED]
    )

    return found.rows[0]?.total ?? '0'
  }

  // ---- Reading ---------------------------------------------------------

  // For an UNPAID payment the dates and the Measurement amount follow the
  // Measurement Book entry (so a correction there shows here); a PAID
  // payment keeps the saved values.
  const LIST_SQL = `
    SELECT p.id::text AS id,
           en.entry_no AS "entryNo",
           p.mb_entry_id::text AS "mbEntryId",
           to_char(p.created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')
             AS "createdOn",
           to_char(CASE WHEN p.paid THEN p.from_date ELSE en.from_date END,
                   'YYYY-MM-DD') AS "fromDate",
           to_char(CASE WHEN p.paid THEN p.to_date ELSE en.to_date END,
                   'YYYY-MM-DD') AS "toDate",
           to_char(CASE WHEN p.paid THEN p.measure_date ELSE en.measure_date END,
                   'YYYY-MM-DD') AS "measureDate",
           (CASE WHEN p.paid THEN p.measure_amount
                 ELSE COALESCE((SELECT SUM(t.amount)
                                FROM public.structure_mb_tasks t
                                WHERE t.entry_id = en.id), 0) END)::text
             AS "measureAmount",
           p.t_amount::text AS "tAmount",
           p.misc_ded::text AS "miscDed",
           p.contrib_amount::text AS "contribAmount",
           p.maint_fund::text AS "maintFund",
           p.net_amount::text AS "netAmount",
           p.paid,
           to_char(p.paid_date, 'YYYY-MM-DD') AS "paidDate",
           p.requisition_no AS "requisitionNo",
           p.status
    FROM public.structure_payments p
    JOIN public.structure_mb_entries en ON en.id = p.mb_entry_id`

  router.get('/', async (req, res) => {
    try {
      const { locationId, estimateId } = readQuery(req)
      const root = await structureOf(pool, estimateId, locationId)

      const list = await pool.query(
        `${LIST_SQL} WHERE p.estimate_id = $1 ORDER BY en.entry_no, p.id`,
        [root]
      )
      const totals = await pool.query(
        `SELECT COALESCE(SUM(t_amount), 0)::text AS "tAmount",
                COALESCE(SUM(misc_ded), 0)::text AS "miscDed",
                COALESCE(SUM(contrib_amount), 0)::text AS "contribAmount",
                COALESCE(SUM(maint_fund), 0)::text AS "maintFund",
                COALESCE(SUM(net_amount), 0)::text AS "netAmount"
         FROM public.structure_payments WHERE estimate_id = $1`,
        [root]
      )

      res.json({
        payments: list.rows,
        totals: totals.rows[0],
        estimateAmount: await estimateAmount(pool, root),
      })
    } catch (error) {
      handleError(error, res)
    }
  })

  // Measurement Book entries that can still be paid (not mapped to a
  // payment). While editing, the entry of that payment is included.
  router.get('/mb-entries', async (req, res) => {
    try {
      const { locationId, estimateId } = readQuery(req)
      const root = await structureOf(pool, estimateId, locationId)
      const own = validId(text(req.query.paymentId)) ? text(req.query.paymentId) : '0'

      const result = await pool.query(
        `SELECT en.id::text AS id,
                en.entry_no AS "entryNo",
                to_char(en.from_date, 'YYYY-MM-DD') AS "fromDate",
                to_char(en.to_date, 'YYYY-MM-DD') AS "toDate",
                to_char(en.measure_date, 'YYYY-MM-DD') AS "measureDate",
                COALESCE((SELECT SUM(t.amount)
                          FROM public.structure_mb_tasks t
                          WHERE t.entry_id = en.id), 0)::text AS amount
         FROM public.structure_mb_entries en
         WHERE en.estimate_id = $1
           AND NOT EXISTS (
             SELECT 1 FROM public.structure_payments p
             WHERE p.mb_entry_id = en.id AND p.id <> $2::bigint
           )
         ORDER BY en.entry_no`,
        [root, own]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  // Program Officers (Staff Master) of the Location. If no staff is linked
  // to a Program Officer login yet, every active staff of the Location.
  router.get('/approvers', async (req, res) => {
    try {
      const locationId = text(req.query.locationId)

      if (!validId(locationId)) throw httpError(400, 'Invalid Location.')

      const base = `SELECT s.id::text AS id, s.staff_name AS name,
                           s.designation
                    FROM public.staff s
                    WHERE s.location_id = $1 AND s.status = 'Active'`
      const officers = await pool.query(
        `${base}
           AND EXISTS (
             SELECT 1 FROM public.users u
             JOIN public.roles r ON r.id = u.role_id
             WHERE u.staff_id = s.id AND r.code = 'PROGRAM_OFFICER'
           )
         ORDER BY s.staff_name`,
        [locationId]
      )

      if (officers.rows.length > 0) return res.json(officers.rows)

      const everyone = await pool.query(`${base} ORDER BY s.staff_name`, [
        locationId,
      ])

      res.json(everyone.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  // Projects for "Co-Funded By".
  router.get('/co-projects', async (_req, res) => {
    try {
      const result = await pool.query(
        `SELECT id::text AS id, name, sps_code AS "spsCode"
         FROM public.watershed_projects ORDER BY name`
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  // Receipts of one kind of payee that are free (or held by this payment).
  async function freeReceipts(db, root, own, where, params) {
    const result = await db.query(
      `SELECT c.id::text AS id,
              c.member_id::text AS "memberId",
              c.vendor_id::text AS "vendorId",
              c.labour_category AS "labourCategory",
              c.mode,
              c.receipt_no AS "receiptNo",
              to_char(c.receipt_date, 'YYYY-MM-DD') AS "receiptDate",
              c.contribution_amount::text AS amount,
              c.maint_fund::text AS "maintFund"
       FROM public.structure_contributions c
       WHERE c.estimate_id = $1
         AND (c.payment_entry_id IS NULL OR c.payment_entry_id = $2::bigint)
         AND ${where}
       ORDER BY c.receipt_date, c.id`,
      [root, own, ...params]
    )

    return result.rows
  }

  // The people of the Labour or S-Labour list, with the receipts they can
  // still be paid against.
  router.get('/people', async (req, res) => {
    try {
      const { locationId, estimateId } = readQuery(req)
      const kind = text(req.query.kind).toUpperCase()

      if (kind !== 'LABOUR' && kind !== 'SKILLED') {
        throw httpError(400, 'Invalid list.')
      }

      const root = await structureOf(pool, estimateId, locationId)
      const own = validId(text(req.query.paymentId)) ? text(req.query.paymentId) : '0'
      // S-Labour uses the same Labour list of the structure.
      const table = 'structure_labour'

      const people = await pool.query(
        `SELECT m.id::text AS "memberId",
                m.name,
                m.father_husband_name AS "fatherHusbandName",
                m.member_sssm_id AS "sssmId",
                m.account_number AS "accountNumber",
                m.account_holder_name AS "accountHolder",
                b.name AS "bankName"
         FROM public.${table} sl
         JOIN public.members m ON m.id = sl.member_id
         LEFT JOIN public.banks b ON b.id = m.bank_id
         WHERE sl.estimate_id = $1
         ORDER BY m.name, m.id`,
        [root]
      )

      const receipts = await freeReceipts(
        pool,
        root,
        own,
        'c.member_id IS NOT NULL',
        []
      )

      res.json({ people: people.rows, receipts })
    } catch (error) {
      handleError(error, res)
    }
  })

  // Unmapped purchase bills (and free receipts) of the chosen Vendors.
  router.get('/vendor-bills', async (req, res) => {
    try {
      const { locationId, estimateId } = readQuery(req)
      const root = await structureOf(pool, estimateId, locationId)
      const own = validId(text(req.query.paymentId)) ? text(req.query.paymentId) : '0'
      const vendorIds = text(req.query.vendorIds)
        .split(',')
        .filter((id) => validId(id))

      if (vendorIds.length === 0) return res.json({ bills: [], receipts: [] })

      const bills = await pool.query(
        `SELECT p.id::text AS "purchaseId",
                p.purchase_code AS "purchaseCode",
                p.vendor_id::text AS "vendorId",
                v.vendor_name AS "vendorName",
                p.bill_number AS "billNumber",
                to_char(p.bill_date, 'YYYY-MM-DD') AS "billDate",
                p.grand_total::text AS amount
         FROM public.purchases p
         JOIN public.vendors v ON v.id = p.vendor_id
         WHERE p.estimate_id = $1
           AND p.location_id = $2
           AND p.vendor_id = ANY($3::bigint[])
           AND NOT EXISTS (
             SELECT 1 FROM public.structure_payment_lines pl
             WHERE pl.purchase_id = p.id AND pl.payment_id <> $4::bigint
           )
         ORDER BY v.vendor_name, p.bill_date, p.id`,
        [root, locationId, vendorIds, own]
      )

      const receipts = await freeReceipts(
        pool,
        root,
        own,
        'c.vendor_id = ANY($3::bigint[])',
        [vendorIds]
      )

      res.json({ bills: bills.rows, receipts })
    } catch (error) {
      handleError(error, res)
    }
  })

  async function loadPayment(db, id, locationId) {
    const head = await db.query(
      `${LIST_SQL.replace(
        'p.status',
        `p.status,
           p.estimate_id::text AS "estimateId",
           p.location_id::text AS "locationId",
           p.approved_by_staff_id::text AS "approvedByStaffId",
           p.approved_by_name AS "approvedByName",
           p.co_funded AS "coFunded",
           p.co_project_id::text AS "coProjectId",
           (SELECT cp.name FROM public.watershed_projects cp
             WHERE cp.id = p.co_project_id) AS "coProjectName",
           p.co_fund_amount::text AS "coFundAmount",
           p.incl_labour_payment AS "inclLabourPayment",
           p.muster_number AS "musterNumber"`
      )} WHERE p.id = $1 AND p.location_id = $2`,
      [id, locationId]
    )

    if (head.rows.length === 0) throw httpError(404, 'Payment not found.')

    const lines = await db.query(
      `SELECT pl.id::text AS id,
              pl.line_no AS "lineNo",
              pl.kind,
              pl.member_id::text AS "memberId",
              pl.vendor_id::text AS "vendorId",
              pl.purchase_id::text AS "purchaseId",
              pu.bill_number AS "billNumber",
              to_char(pu.bill_date, 'YYYY-MM-DD') AS "billDate",
              pl.payee_code AS "payeeCode",
              pl.payee_name AS "payeeName",
              pl.account_holder AS "accountHolder",
              pl.bank_name AS "bankName",
              pl.branch_name AS "branchName",
              pl.ifsc_code AS "ifscCode",
              pl.account_number AS "accountNumber",
              pl.work_days AS "workDays",
              pl.amount::text AS amount,
              pl.deduction::text AS deduction,
              pl.contrib_amount::text AS "contribAmount",
              pl.maint_fund::text AS "maintFund",
              pl.receipt_numbers AS "receiptNumbers",
              pl.payable::text AS payable,
              COALESCE((SELECT array_agg(c.id::text ORDER BY c.line_no, c.id)
                        FROM public.structure_contributions c
                        WHERE c.payment_line_id = pl.id), '{}')
                AS "contributionIds"
       FROM public.structure_payment_lines pl
       LEFT JOIN public.purchases pu ON pu.id = pl.purchase_id
       WHERE pl.payment_id = $1
       ORDER BY pl.line_no`,
      [id]
    )

    return { ...head.rows[0], lines: lines.rows }
  }

  router.get('/:id', async (req, res) => {
    try {
      const locationId = text(req.query.locationId)

      if (!validId(req.params.id) || !validId(locationId)) {
        throw httpError(400, 'Invalid request.')
      }

      res.json(await loadPayment(pool, req.params.id, locationId))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ---- Saving ----------------------------------------------------------

  function realDate(value, label) {
    const day = text(value)
    const real = new Date(`${day}T00:00:00Z`)

    if (
      !DATE.test(day) ||
      Number.isNaN(real.getTime()) ||
      real.toISOString().slice(0, 10) !== day
    ) {
      throw httpError(400, `${label} is not a valid date.`)
    }

    return day
  }

  function parseBody(body) {
    const mbEntryId = text(body?.mbEntryId)

    if (!validId(mbEntryId)) {
      throw httpError(400, 'Select the Entry ID of the Measurement Book.')
    }

    const paid = body?.paid === true
    const paidDate = paid ? realDate(body?.paidDate, 'Payment date') : null

    const approvedBy = text(body?.approvedByStaffId)

    if (!validId(approvedBy)) {
      throw httpError(400, 'Select Approved By (the Program Officer).')
    }

    const coFunded = text(body?.coFunded).toUpperCase() || 'NIL'

    if (!['NIL', 'FULL', 'PARTIAL'].includes(coFunded)) {
      throw httpError(400, 'Select Co-Funded: Nil, Full or Partial.')
    }

    const coProjectId = text(body?.coProjectId)
    const coFundAmount = text(body?.coFundAmount)

    if (coFunded !== 'NIL' && !validId(coProjectId)) {
      throw httpError(400, 'Select Co-Funded By.')
    }

    if (coFunded === 'PARTIAL' && (!MONEY.test(coFundAmount) || Number(coFundAmount) <= 0)) {
      throw httpError(
        400,
        'Enter the Co-fund amount (more than 0, up to 2 decimals).'
      )
    }

    const requisitionNo = text(body?.requisitionNo)
    const musterNumber = text(body?.musterNumber)

    if (requisitionNo.length > 30) {
      throw httpError(400, 'Requisition No. is too long (30 characters).')
    }

    if (musterNumber.length > 60) {
      throw httpError(400, 'Muster Number is too long (60 characters).')
    }

    const list = body?.lines

    if (!Array.isArray(list) || list.length === 0) {
      throw httpError(400, 'Add at least one Labour, S-Labour or Vendor row.')
    }

    if (list.length > MAX_LINES) {
      throw httpError(400, `A payment can have up to ${MAX_LINES} rows.`)
    }

    const lines = list.map((item, index) => {
      const row = `Row ${index + 1}: `
      const kind = text(item?.kind).toUpperCase()

      if (!KINDS.includes(kind)) throw httpError(400, `${row}invalid row.`)

      const id = text(item?.id)
      const memberId = text(item?.memberId)
      const vendorId = text(item?.vendorId)
      const purchaseId = text(item?.purchaseId)
      const deduction = text(item?.deduction) || '0'
      const contributionIds = Array.isArray(item?.contributionIds)
        ? item.contributionIds.map(text)
        : []

      if (id && !validId(id)) throw httpError(400, `${row}invalid row.`)

      if (!MONEY.test(deduction)) {
        throw httpError(
          400,
          `${row}Deduction must be 0 or more (up to 2 decimals).`
        )
      }

      if (contributionIds.some((value) => !validId(value))) {
        throw httpError(400, `${row}invalid receipt.`)
      }

      if (new Set(contributionIds).size !== contributionIds.length) {
        throw httpError(400, `${row}a receipt is chosen twice.`)
      }

      if (kind === 'VENDOR') {
        if (!validId(vendorId) || !validId(purchaseId)) {
          throw httpError(400, `${row}select the Vendor bill.`)
        }

        return {
          id,
          kind,
          vendorId,
          purchaseId,
          deduction,
          contributionIds,
          position: index + 1,
        }
      }

      const amount = text(item?.amount)
      const workDays = text(item?.workDays)

      if (!validId(memberId)) {
        throw httpError(400, `${row}select the person.`)
      }

      if (!/^\d{1,3}$/.test(workDays)) {
        throw httpError(400, `${row}enter the Work days (whole number).`)
      }

      if (!MONEY.test(amount) || Number(amount) <= 0) {
        throw httpError(
          400,
          `${row}Wages amount must be more than 0 (up to 2 decimals).`
        )
      }

      return {
        id,
        kind,
        memberId,
        workDays: Number(workDays),
        amount,
        deduction,
        contributionIds,
        position: index + 1,
      }
    })

    if (body?.inclLabourPayment === false && lines.some((l) => l.kind === 'LABOUR')) {
      throw httpError(
        400,
        'Incl. Labour Payment is N, so the Labour rows must be removed.'
      )
    }

    return {
      mbEntryId,
      paid,
      paidDate,
      approvedBy,
      coFunded,
      coProjectId: coFunded === 'NIL' ? null : coProjectId,
      coFundAmount: coFunded === 'PARTIAL' ? coFundAmount : null,
      inclLabourPayment: body?.inclLabourPayment !== false,
      requisitionNo,
      musterNumber,
      lines,
    }
  }

  // The bank details of a person or Vendor, as they are today.
  async function bankOfMember(db, memberId) {
    const found = await db.query(
      `SELECT m.name, m.member_sssm_id AS code, m.account_number,
              COALESCE(NULLIF(BTRIM(m.account_holder_name), ''), m.name) AS holder,
              COALESCE(b.name, '') AS bank, COALESCE(b.branch_name, '') AS branch,
              COALESCE(b.ifsc_code, '') AS ifsc
       FROM public.members m
       LEFT JOIN public.banks b ON b.id = m.bank_id
       WHERE m.id = $1`,
      [memberId]
    )

    return found.rows[0]
  }

  async function savePayment(client, req, paymentId) {
    const { locationId, estimateId } = readQuery(req)
    const values = parseBody(req.body)
    const root = await structureOf(client, estimateId, locationId)

    // One save at a time per structure.
    await client.query(
      'SELECT 1 FROM public.structure_register WHERE estimate_id = $1 FOR UPDATE',
      [root]
    )

    let old = null
    const oldLines = new Map()

    if (paymentId) {
      const found = await client.query(
        `SELECT paid, location_id::text AS "locationId",
                estimate_id::text AS root
         FROM public.structure_payments WHERE id = $1 FOR UPDATE`,
        [paymentId]
      )

      if (found.rows.length === 0 || found.rows[0].locationId !== locationId) {
        throw httpError(404, 'Payment not found.')
      }

      old = found.rows[0]

      if (old.root !== root) {
        throw httpError(400, 'This payment belongs to another structure.')
      }

      if (old.paid) {
        throw httpError(
          409,
          'This payment is Paid (Y), so it cannot be changed. Only Program Admin can correct an account number.'
        )
      }

      const had = await client.query(
        `SELECT id::text AS id, member_id::text AS "memberId",
                payee_code, payee_name, account_holder, bank_name,
                branch_name, ifsc_code, account_number
         FROM public.structure_payment_lines WHERE payment_id = $1`,
        [paymentId]
      )

      for (const line of had.rows) oldLines.set(line.id, line)
    }

    // The Measurement Book entry.
    const entry = await client.query(
      `SELECT en.entry_no,
              to_char(en.from_date, 'YYYY-MM-DD') AS "fromDate",
              to_char(en.to_date, 'YYYY-MM-DD') AS "toDate",
              to_char(en.measure_date, 'YYYY-MM-DD') AS "measureDate",
              (en.to_date - en.from_date + 1) AS days,
              COALESCE((SELECT SUM(t.amount)
                        FROM public.structure_mb_tasks t
                        WHERE t.entry_id = en.id), 0)::text AS amount
       FROM public.structure_mb_entries en
       WHERE en.id = $1 AND en.estimate_id = $2`,
      [values.mbEntryId, root]
    )

    if (entry.rows.length === 0) {
      throw httpError(400, 'This Entry ID is not an entry of this structure.')
    }

    const mb = entry.rows[0]

    const taken = await client.query(
      `SELECT 1 FROM public.structure_payments
       WHERE mb_entry_id = $1 AND id <> $2::bigint`,
      [values.mbEntryId, paymentId || '0']
    )

    if (taken.rows.length > 0) {
      throw httpError(
        409,
        `Entry ID ${mb.entry_no} already has a payment. One entry can be paid only once.`
      )
    }

    const future = await client.query(
      `SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date::text AS today`
    )

    if (values.paidDate && values.paidDate > future.rows[0].today) {
      throw httpError(400, 'The Payment date cannot be in the future.')
    }

    // Approved By: a staff member of THIS Location.
    const staff = await client.query(
      `SELECT staff_name FROM public.staff
       WHERE id = $1 AND location_id = $2 AND status = 'Active'`,
      [values.approvedBy, locationId]
    )

    if (staff.rows.length === 0) {
      throw httpError(400, 'Approved By must be a staff member of this Location.')
    }

    // ---- Lines ----------------------------------------------------------
    const usedBills = new Set()
    const usedReceipts = new Set()
    const days = new Map()
    const built = []

    for (const line of values.lines) {
      const row = `Row ${line.position}: `
      const built1 = {
        position: line.position,
        kind: line.kind,
        deduction: line.deduction,
        contributionIds: line.contributionIds,
      }

      if (line.kind === 'VENDOR') {
        if (usedBills.has(line.purchaseId)) {
          throw httpError(400, `${row}the same bill is added twice.`)
        }

        usedBills.add(line.purchaseId)

        const bill = await client.query(
          `SELECT p.grand_total::text AS amount, p.bill_number,
                  v.vendor_name, v.account_number,
                  COALESCE(NULLIF(BTRIM(v.account_holder_name), ''), v.vendor_name)
                    AS holder,
                  COALESCE(b.name, '') AS bank,
                  COALESCE(b.branch_name, '') AS branch,
                  COALESCE(b.ifsc_code, '') AS ifsc,
                  v.id::text AS "vendorId"
           FROM public.purchases p
           JOIN public.vendors v ON v.id = p.vendor_id
           LEFT JOIN public.banks b ON b.id = v.bank_id
           WHERE p.id = $1 AND p.estimate_id = $2 AND p.location_id = $3`,
          [line.purchaseId, root, locationId]
        )

        if (bill.rows.length === 0 || bill.rows[0].vendorId !== line.vendorId) {
          throw httpError(
            400,
            `${row}this bill does not belong to this structure and Vendor.`
          )
        }

        const mapped = await client.query(
          `SELECT 1 FROM public.structure_payment_lines
           WHERE purchase_id = $1 AND payment_id <> $2::bigint`,
          [line.purchaseId, paymentId || '0']
        )

        if (mapped.rows.length > 0) {
          throw httpError(
            409,
            `${row}bill ${bill.rows[0].bill_number} is already mapped in another payment.`
          )
        }

        const b = bill.rows[0]
        const kept = line.id ? oldLines.get(line.id) : null
        const keep = kept && kept.memberId === null && kept.payee_name === b.vendor_name

        if (!kept && !b.account_number) {
          throw httpError(
            400,
            `${row}${b.vendor_name} has no account number in Vendor Master.`
          )
        }

        built1.vendorId = line.vendorId
        built1.purchaseId = line.purchaseId
        built1.memberId = null
        built1.workDays = null
        built1.amount = b.amount
        built1.payeeCode = line.vendorId
        built1.payeeName = b.vendor_name
        built1.holder = keep ? kept.account_holder : b.holder
        built1.bank = keep ? kept.bank_name : b.bank
        built1.branch = keep ? kept.branch_name : b.branch
        built1.ifsc = keep ? kept.ifsc_code : b.ifsc
        built1.account = keep ? kept.account_number : b.account_number
        built1.payeeKey = `V:${line.vendorId}`
      } else {
        const table = 'structure_labour'
        const listed = await client.query(
          `SELECT 1 FROM public.${table}
           WHERE estimate_id = $1 AND member_id = $2`,
          [root, line.memberId]
        )

        if (listed.rows.length === 0) {
          throw httpError(
            400,
            `${row}this person is not in the Labour list of the structure.`
          )
        }

        const person = await bankOfMember(client, line.memberId)

        if (!person) throw httpError(400, `${row}this person no longer exists.`)

        const kept = line.id ? oldLines.get(line.id) : null
        const keep = kept && kept.memberId === line.memberId

        if (!keep && !person.account_number) {
          throw httpError(400, `${row}${person.name} has no account number.`)
        }

        built1.vendorId = null
        built1.purchaseId = null
        built1.memberId = line.memberId
        built1.workDays = line.workDays
        built1.amount = line.amount
        built1.payeeCode = person.code ?? ''
        built1.payeeName = person.name
        built1.holder = keep ? kept.account_holder : person.holder
        built1.bank = keep ? kept.bank_name : person.bank
        built1.branch = keep ? kept.branch_name : person.branch
        built1.ifsc = keep ? kept.ifsc_code : person.ifsc
        built1.account = keep ? kept.account_number : person.account_number
        built1.payeeKey = `M:${line.memberId}`

        days.set(
          line.memberId,
          (days.get(line.memberId) ?? 0) + line.workDays
        )

        if (line.workDays > Number(mb.days)) {
          throw httpError(
            400,
            `${row}Work days (${line.workDays}) are more than the days of the period (${mb.days}).`
          )
        }
      }

      // Receipts chosen for this row.
      let contrib = 0
      let maint = 0
      const numbers = []

      if (line.contributionIds.length > 0) {
        const receipts = await client.query(
          `SELECT id::text AS id, member_id::text AS "memberId",
                  vendor_id::text AS "vendorId", labour_category AS category,
                  receipt_no, contribution_amount::text AS amount,
                  maint_fund::text AS maint,
                  payment_entry_id::text AS "paymentId"
           FROM public.structure_contributions
           WHERE estimate_id = $1 AND id = ANY($2::bigint[])`,
          [root, line.contributionIds]
        )
        const byId = new Map(receipts.rows.map((r) => [r.id, r]))

        for (const id of line.contributionIds) {
          const r = byId.get(id)

          if (!r) throw httpError(400, `${row}a receipt no longer exists.`)

          if (usedReceipts.has(id)) {
            throw httpError(
              400,
              `${row}Receipt ${r.receipt_no} is chosen in another row of this payment.`
            )
          }

          usedReceipts.add(id)

          if (r.paymentId && r.paymentId !== paymentId) {
            throw httpError(
              409,
              `${row}Receipt ${r.receipt_no} is already mapped in another payment.`
            )
          }

          const mine =
            line.kind === 'VENDOR'
              ? r.vendorId === line.vendorId
              : r.memberId === line.memberId

          if (!mine) {
            throw httpError(
              400,
              `${row}Receipt ${r.receipt_no} belongs to someone else.`
            )
          }

          contrib += cents(r.amount)
          maint += cents(r.maint)
          numbers.push(r.receipt_no)
        }
      }

      built1.contrib = contrib
      built1.maint = maint
      built1.receiptNumbers = numbers.join(', ')

      const amountCents = cents(built1.amount)
      const payable = amountCents - cents(line.deduction) - contrib - maint

      if (payable < 0) {
        throw httpError(
          400,
          `${row}Deduction, Contribution and Maint. Fund together are more than the amount.`
        )
      }

      built1.payable = payable
      built.push(built1)
    }

    for (const [memberId, total] of days) {
      if (total > Number(mb.days)) {
        const name = built.find((b) => b.memberId === memberId)?.payeeName
        throw httpError(
          400,
          `${name}: Labour days + S-Labour days (${total}) are more than the days of the period (${mb.days}).`
        )
      }
    }

    const sum = (pick) => built.reduce((all, b) => all + pick(b), 0)
    const tAmount = sum((b) => cents(b.amount))
    const miscDed = sum((b) => cents(b.deduction))
    const contribTotal = sum((b) => b.contrib)
    const maintTotal = sum((b) => b.maint)
    const netTotal = sum((b) => b.payable)

    if (values.coFunded === 'PARTIAL' && cents(values.coFundAmount) > tAmount) {
      throw httpError(
        400,
        'The Co-fund amount cannot be more than the payment amount (T. Amount).'
      )
    }

    // All payments together can never be more than the estimate.
    const others = await client.query(
      `SELECT COALESCE(SUM(t_amount), 0)::text AS total
       FROM public.structure_payments
       WHERE estimate_id = $1 AND id <> $2::bigint`,
      [root, paymentId || '0']
    )
    const limit = cents(await estimateAmount(client, root))
    const afterThis = cents(others.rows[0].total) + tAmount

    if (afterThis > limit) {
      throw httpError(
        409,
        `The payments of this structure would be ${money(afterThis)}, more than the estimate amount ${money(limit)}.`
      )
    }

    // ---- Write ----------------------------------------------------------
    const userId = req.user?.id ?? null
    let id = paymentId

    const fields = [
      values.mbEntryId,
      mb.fromDate,
      mb.toDate,
      mb.measureDate,
      mb.amount,
      values.paid,
      values.paidDate,
      values.requisitionNo,
      values.approvedBy,
      staff.rows[0].staff_name,
      values.coFunded,
      values.coProjectId,
      values.coFundAmount,
      values.inclLabourPayment,
      values.musterNumber,
      money(tAmount),
      money(miscDed),
      money(contribTotal),
      money(maintTotal),
      money(netTotal),
    ]

    if (paymentId) {
      await client.query(
        `UPDATE public.structure_payments
         SET mb_entry_id = $2, from_date = $3::date, to_date = $4::date,
             measure_date = $5::date, measure_amount = $6, paid = $7,
             paid_date = $8::date, requisition_no = $9,
             approved_by_staff_id = $10, approved_by_name = $11,
             co_funded = $12, co_project_id = $13, co_fund_amount = $14,
             incl_labour_payment = $15, muster_number = $16,
             t_amount = $17, misc_ded = $18, contrib_amount = $19,
             maint_fund = $20, net_amount = $21,
             updated_by = $22, updated_at = now()
         WHERE id = $1`,
        [paymentId, ...fields, userId]
      )

      // Free every receipt, then map the chosen ones again below.
      await client.query(
        `UPDATE public.structure_contributions
         SET payment_entry_id = NULL, payment_line_id = NULL
         WHERE payment_entry_id = $1`,
        [paymentId]
      )
      await client.query(
        'DELETE FROM public.structure_payment_lines WHERE payment_id = $1',
        [paymentId]
      )
    } else {
      const created = await client.query(
        `INSERT INTO public.structure_payments
           (estimate_id, location_id, mb_entry_id, from_date, to_date,
            measure_date, measure_amount, paid, paid_date, requisition_no,
            approved_by_staff_id, approved_by_name, co_funded, co_project_id,
            co_fund_amount, incl_labour_payment, muster_number, t_amount,
            misc_ded, contrib_amount, maint_fund, net_amount,
            created_by, updated_by)
         VALUES ($1, $2, $3, $4::date, $5::date, $6::date, $7, $8, $9::date,
                 $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21,
                 $22, $23, $23)
         RETURNING id::text AS id`,
        [root, locationId, ...fields, userId]
      )

      id = created.rows[0].id
    }

    for (const b of built) {
      const inserted = await client.query(
        `INSERT INTO public.structure_payment_lines
           (payment_id, line_no, kind, member_id, vendor_id, purchase_id,
            payee_code, payee_name, account_holder, bank_name, branch_name,
            ifsc_code, account_number, work_days, amount, deduction,
            contrib_amount, maint_fund, receipt_numbers, payable)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14,
                 $15, $16, $17, $18, $19, $20)
         RETURNING id::text AS id`,
        [
          id,
          b.position,
          b.kind,
          b.memberId,
          b.vendorId,
          b.purchaseId,
          String(b.payeeCode ?? ''),
          b.payeeName,
          b.holder ?? '',
          b.bank ?? '',
          b.branch ?? '',
          b.ifsc ?? '',
          b.account,
          b.workDays,
          b.amount,
          b.deduction,
          money(b.contrib),
          money(b.maint),
          b.receiptNumbers,
          money(b.payable),
        ]
      )

      if (b.contributionIds.length > 0) {
        await client.query(
          `UPDATE public.structure_contributions
           SET payment_entry_id = $1, payment_line_id = $2
           WHERE id = ANY($3::bigint[])`,
          [id, inserted.rows[0].id, b.contributionIds]
        )
      }
    }

    return id
  }

  router.post('/', async (req, res) => {
    try {
      const { locationId } = readQuery(req)
      const id = await inTransaction((client) => savePayment(client, req, null))

      res.status(201).json(await loadPayment(pool, id, locationId))
    } catch (error) {
      handleError(error, res)
    }
  })

  router.put('/:id', async (req, res) => {
    try {
      const { locationId } = readQuery(req)

      if (!validId(req.params.id)) throw httpError(400, 'Invalid payment.')

      await inTransaction((client) => savePayment(client, req, req.params.id))

      res.json(await loadPayment(pool, req.params.id, locationId))
    } catch (error) {
      handleError(error, res)
    }
  })

  // Program Admin: correct an ACCOUNT NUMBER of a line (never an amount).
  // Allowed on a Paid payment too. Only this payment changes; the master
  // record stays as it is.
  router.patch('/:id/accounts', async (req, res) => {
    try {
      const locationId = text(req.query.locationId ?? req.body?.locationId)

      if (!validId(req.params.id) || !validId(locationId)) {
        throw httpError(400, 'Invalid request.')
      }

      const list = req.body?.lines

      if (!Array.isArray(list) || list.length === 0 || list.length > MAX_LINES) {
        throw httpError(400, 'Nothing to change.')
      }

      await inTransaction(async (client) => {
        const found = await client.query(
          `SELECT 1 FROM public.structure_payments
           WHERE id = $1 AND location_id = $2 FOR UPDATE`,
          [req.params.id, locationId]
        )

        if (found.rows.length === 0) throw httpError(404, 'Payment not found.')

        for (const item of list) {
          const lineId = text(item?.id)
          const account = text(item?.accountNumber)

          if (!validId(lineId)) throw httpError(400, 'Invalid row.')

          if (!/^[0-9]{9,18}$/.test(account)) {
            throw httpError(
              400,
              'An account number must be 9 to 18 digits (numbers only).'
            )
          }

          const done = await client.query(
            `UPDATE public.structure_payment_lines
             SET account_number = $3
             WHERE id = $1 AND payment_id = $2`,
            [lineId, req.params.id, account]
          )

          if (done.rowCount === 0) throw httpError(404, 'Row not found.')
        }
      })

      res.json(await loadPayment(pool, req.params.id, locationId))
    } catch (error) {
      handleError(error, res)
    }
  })

  // Deleting is an admin job (the access guard). A Paid payment is locked.
  router.delete('/:id', async (req, res) => {
    try {
      const locationId = text(req.query.locationId)

      if (!validId(req.params.id) || !validId(locationId)) {
        throw httpError(400, 'Invalid request.')
      }

      await inTransaction(async (client) => {
        const found = await client.query(
          `SELECT paid FROM public.structure_payments
           WHERE id = $1 AND location_id = $2 FOR UPDATE`,
          [req.params.id, locationId]
        )

        if (found.rows.length === 0) throw httpError(404, 'Payment not found.')

        if (found.rows[0].paid) {
          throw httpError(409, 'A Paid payment cannot be deleted.')
        }

        // Receipts are freed by the foreign keys (ON DELETE SET NULL).
        await client.query('DELETE FROM public.structure_payments WHERE id = $1', [
          req.params.id,
        ])
      })

      res.json({ ok: true })
    } catch (error) {
      handleError(error, res)
    }
  })

  return router
}
