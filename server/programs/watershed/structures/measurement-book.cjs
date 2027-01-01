// Measurement Book (MB) of a structure: header, entries (and later tasks).
//
// These routes are added to the Structure Entry router:
//   GET    /:id/measurement-book                      header + entries + totals
//   PUT    /:id/measurement-book/header               save the header
//   POST   /:id/measurement-book/entries              add an entry
//   PUT    /:id/measurement-book/entries/:entryId     change an entry
//   DELETE /:id/measurement-book/entries/:entryId     delete an entry
//
// :id is the id of any estimate of the structure (original or revision).
// Everything is saved against the ORIGINAL (root) estimate, so a revised
// estimate never loses the Measurement Book.
//
// Who: the Program Officer prepares the Measurement Book. Program Admin may
// only (a) switch "Work completed" off again and (b) change an entry that is
// locked because a payment is mapped to it (no payment exists yet).

module.exports = function addMeasurementBook(router, ctx) {
  const {
    pool,
    validId,
    httpError,
    handleError,
    inTransaction,
    currentEstimate,
    rootOf,
    filterColumns,
  } = ctx

  const DATE = /^\d{4}-\d{2}-\d{2}$/

  function readDate(value, label, required) {
    const text = value === null || value === undefined ? '' : String(value).trim()

    if (text === '') {
      if (required) throw httpError(400, `${label} is required.`)
      return null
    }

    const real = new Date(`${text}T00:00:00Z`)

    if (
      !DATE.test(text) ||
      Number.isNaN(real.getTime()) ||
      real.toISOString().slice(0, 10) !== text
    ) {
      throw httpError(400, `${label} is not a valid date.`)
    }

    return text
  }

  function readPage(value, label) {
    const text = value === null || value === undefined ? '' : String(value).trim()

    if (text === '') return null
    if (!/^[1-9]\d{0,5}$/.test(text) || Number(text) > 100000) {
      throw httpError(400, `${label} must be a whole number from 1 to 100000.`)
    }

    return Number(text)
  }

  async function today(db) {
    const row = await db.query(
      `SELECT to_char((NOW() AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS d`
    )

    return row.rows[0].d
  }

  function notFuture(date, label, now) {
    if (date && date > now) {
      throw httpError(400, `${label} cannot be after today.`)
    }
  }

  // ---- Payment Entry hooks --------------------------------------------
  // An entry is LOCKED when its payment is Paid (Y). A payment that is not
  // paid yet (N) follows the entry (dates and Measurement amount are read
  // from it again), so the Program Officer can still correct the entry.
  async function entryLocked(db, entryId) {
    const found = await db.query(
      `SELECT 1 FROM public.structure_payments
       WHERE mb_entry_id = $1 AND paid LIMIT 1`,
      [entryId]
    )

    return found.rows.length > 0
  }

  // An entry that has a payment (paid or not) cannot be deleted: delete the
  // payment first.
  async function entryHasPayment(db, entryId) {
    const found = await db.query(
      `SELECT 1 FROM public.structure_payments WHERE mb_entry_id = $1 LIMIT 1`,
      [entryId]
    )

    return found.rows.length > 0
  }

  // "Work completed" may be ticked only after the payment of the LAST entry
  // is made (Paid = Y). A structure with no entry yet cannot be completed.
  async function lastEntryPaid(db, root) {
    const last = await db.query(
      `SELECT en.id,
              EXISTS (SELECT 1 FROM public.structure_payments p
                      WHERE p.mb_entry_id = en.id AND p.paid) AS paid
       FROM public.structure_mb_entries en
       WHERE en.estimate_id = $1
       ORDER BY en.entry_no DESC LIMIT 1`,
      [root]
    )

    return last.rows.length > 0 && last.rows[0].paid
  }

  // ---- Reading ---------------------------------------------------------

  const HEADER_SQL = `
    SELECT mbook_no AS "mbookNo",
           page_from AS "pageFrom",
           page_to AS "pageTo",
           to_char(work_start, 'YYYY-MM-DD') AS "workStart",
           work_completed AS "workCompleted",
           to_char(work_completed_date, 'YYYY-MM-DD') AS "workCompletedDate",
           handover,
           to_char(handover_date, 'YYYY-MM-DD') AS "handoverDate"
    FROM public.structure_measurement_book
    WHERE estimate_id = $1`

  const ENTRIES_SQL = `
    SELECT en.id::text AS id,
           en.entry_no AS "entryNo",
           to_char(en.from_date, 'YYYY-MM-DD') AS "fromDate",
           to_char(en.to_date, 'YYYY-MM-DD') AS "toDate",
           to_char(en.measure_date, 'YYYY-MM-DD') AS "measureDate",
           en.sor_entry_id::text AS "sorEntryId",
           so.sps_code AS "sorCode",
           to_char(so.applied_date, 'YYYY-MM-DD') AS "sorAppliedDate",
           d.name AS "sorDistrict",
           COALESCE((SELECT SUM(t.amount) FROM public.structure_mb_tasks t
                     WHERE t.entry_id = en.id), 0)::text AS amount,
           (SELECT COUNT(*) FROM public.structure_mb_tasks t
             WHERE t.entry_id = en.id)::int AS "taskCount"
    FROM public.structure_mb_entries en
    JOIN public.watershed_sor_entries so ON so.id = en.sor_entry_id
    JOIN public.districts d ON d.id = so.district_id
    WHERE en.estimate_id = $1
    ORDER BY en.entry_no`

  async function loadBook(db, cur) {
    const root = rootOf(cur)
    const header = await db.query(HEADER_SQL, [root])
    const entries = await db.query(ENTRIES_SQL, [root])
    const sor = await db.query(
      `SELECT so.sps_code AS code, d.name AS district
       FROM public.watershed_sor_entries so
       JOIN public.districts d ON d.id = so.district_id
       WHERE so.id = $1`,
      [cur.sor_entry_id]
    )

    const rows = []

    for (const row of entries.rows) {
      rows.push({ ...row, locked: await entryLocked(db, row.id) })
    }

    const measured = rows.reduce((sum, row) => sum + Number(row.amount), 0)
    const estimated = Number(cur.grand_total)
    const book = header.rows[0] ?? null

    return {
      header: book,
      entries: rows,
      estimatedTotal: String(cur.grand_total),
      measuredTotal: measured.toFixed(2),
      overEstimate: measured > estimated,
      estimateSorId: String(cur.sor_entry_id),
      estimateSorCode: sor.rows[0]?.code ?? '',
      estimateSorDistrict: sor.rows[0]?.district ?? '',
      canAddEntries: Boolean(book) && !book.workCompleted,
    }
  }

  router.get('/:id/measurement-book', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid structure.' })
    }

    try {
      const cur = await currentEstimate(pool, req.params.id)

      res.json(await loadBook(pool, cur))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ---- Header ----------------------------------------------------------

  router.put('/:id/measurement-book/header', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid structure.' })
    }

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)
        const root = rootOf(cur)
        const body = req.body ?? {}
        const now = await today(client)
        const role = req.user?.roleCode

        const mbookNo = String(body.mbookNo ?? '').trim()

        if (mbookNo === '') throw httpError(400, 'M.Book No. is required.')
        if (mbookNo.length > 40) {
          throw httpError(400, 'M.Book No. is too long.')
        }

        const pageFrom = readPage(body.pageFrom, 'Page from')
        const pageTo = readPage(body.pageTo, 'Page to')

        if (pageFrom && pageTo && pageTo < pageFrom) {
          throw httpError(400, 'Page to cannot be before Page from.')
        }

        const workStart = readDate(body.workStart, 'Work start', true)
        notFuture(workStart, 'Work start', now)

        const completed = body.workCompleted === true
        const completedDate = completed
          ? readDate(body.workCompletedDate, 'Work completed date', true)
          : null
        const handover = body.handover === true
        const handoverDate = handover
          ? readDate(body.handoverDate, 'Hand-over date', true)
          : null

        notFuture(completedDate, 'Work completed date', now)
        notFuture(handoverDate, 'Hand-over date', now)

        const existing = await client.query(
          `SELECT work_completed FROM public.structure_measurement_book
           WHERE estimate_id = $1 FOR UPDATE`,
          [root]
        )
        const was = existing.rows[0]

        // Only Program Admin may switch "Work completed" off again.
        if (was?.work_completed && !completed && role !== 'PROGRAM_ADMIN') {
          throw httpError(
            403,
            'Only Program Admin can switch Work completed off.'
          )
        }

        if (role === 'PROGRAM_ADMIN' && !(was?.work_completed && !completed)) {
          throw httpError(
            403,
            'Only the Program Officer prepares the Measurement Book.'
          )
        }

        const span = await client.query(
          `SELECT to_char(MIN(from_date), 'YYYY-MM-DD') AS first,
                  to_char(MAX(to_date), 'YYYY-MM-DD') AS last
           FROM public.structure_mb_entries WHERE estimate_id = $1`,
          [root]
        )
        const { first, last } = span.rows[0]

        if (first && workStart > first) {
          throw httpError(
            400,
            `Work start cannot be after the first entry (${first}).`
          )
        }

        if (completed) {
          if (completedDate < workStart) {
            throw httpError(
              400,
              'Work completed date cannot be before Work start.'
            )
          }

          if (last && completedDate < last) {
            throw httpError(
              400,
              `Work completed date cannot be before the last entry's To date (${last}).`
            )
          }

          if (!was?.work_completed && !(await lastEntryPaid(client, root))) {
            throw httpError(
              400,
              'Work completed can be ticked only after the last entry is paid.'
            )
          }
        }

        if (handover && handoverDate < workStart) {
          throw httpError(400, 'Hand-over date cannot be before Work start.')
        }

        if (completed && handover && handoverDate < completedDate) {
          throw httpError(
            400,
            'Hand-over date cannot be before the Work completed date.'
          )
        }

        const filter = await filterColumns(client, root)

        await client.query(
          `INSERT INTO public.structure_measurement_book
             (estimate_id, location_sps_code, village_census_code, village_id,
              structure_code, mbook_no, page_from, page_to, work_start,
              work_completed, work_completed_date, handover, handover_date,
              updated_by, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
                   $14, NOW())
           ON CONFLICT (estimate_id) DO UPDATE SET
             mbook_no = EXCLUDED.mbook_no,
             page_from = EXCLUDED.page_from,
             page_to = EXCLUDED.page_to,
             work_start = EXCLUDED.work_start,
             work_completed = EXCLUDED.work_completed,
             work_completed_date = EXCLUDED.work_completed_date,
             handover = EXCLUDED.handover,
             handover_date = EXCLUDED.handover_date,
             updated_by = EXCLUDED.updated_by,
             updated_at = NOW()`,
          [
            root,
            filter.location_sps_code,
            filter.village_census_code,
            filter.village_id,
            filter.structure_code,
            mbookNo,
            pageFrom,
            pageTo,
            workStart,
            completed,
            completedDate,
            handover,
            handoverDate,
            req.user?.id ?? null,
          ]
        )
      })

      const cur = await currentEstimate(pool, req.params.id)
      const book = await loadBook(pool, cur)

      // Material Stock: a warning (never a block) when the work is marked
      // Completed but material is still in stock on the structure.
      if (book.header?.workCompleted) {
        const left = await pool.query(
          `SELECT m.name, m.unit, trim_scale(s.balance)::text AS balance
           FROM public.structure_stock($1::bigint) s
           JOIN public.materials m ON m.id = s.material_id
           WHERE s.balance > 0
           ORDER BY m.name`,
          [rootOf(cur)]
        )

        if (left.rows.length > 0) {
          book.warnings = [
            'Stock remaining: ' +
              left.rows
                .map((row) => `${row.name} ${row.balance} ${row.unit}`)
                .join(', ') +
              '. Transfer, issue or write it off in Material Stock.',
          ]
        }
      }

      res.json(book)
    } catch (error) {
      handleError(error, res)
    }
  })

  // ---- Entries -----------------------------------------------------------

  // Checks one entry (dates and SOR). Returns the cleaned values and
  // the warnings (a warning never blocks saving).
  async function checkEntry(client, cur, root, body, ownId) {
    const now = await today(client)
    const book = await client.query(
      `SELECT to_char(work_start, 'YYYY-MM-DD') AS work_start,
              work_completed
       FROM public.structure_measurement_book WHERE estimate_id = $1
       FOR UPDATE`,
      [root]
    )

    if (book.rows.length === 0) {
      throw httpError(
        400,
        'Save the header (M.Book No. and Work start) before adding entries.'
      )
    }

    if (book.rows[0].work_completed) {
      throw httpError(
        409,
        'Work is Completed. Program Admin must switch Work completed off before entries can change.'
      )
    }

    const from = readDate(body.fromDate, 'From date', true)
    const to = readDate(body.toDate, 'To date', true)
    const measure = readDate(body.measureDate, 'Measure date', true)

    if (from < book.rows[0].work_start) {
      throw httpError(
        400,
        `From date cannot be before Work start (${book.rows[0].work_start}).`
      )
    }

    if (to < from) throw httpError(400, 'To date cannot be before From date.')

    if (measure < to) {
      throw httpError(400, 'Measure date cannot be before the To date.')
    }

    notFuture(from, 'From date', now)
    notFuture(to, 'To date', now)
    notFuture(measure, 'Measure date', now)

    const sorId = String(body.sorEntryId ?? cur.sor_entry_id)

    if (!validId(sorId)) throw httpError(400, 'Select an SOR.')

    const sor = await client.query(
      `SELECT so.id, so.district_id FROM public.watershed_sor_entries so
       WHERE so.id = $1`,
      [sorId]
    )

    if (sor.rows.length === 0) throw httpError(400, 'Select an SOR.')

    const district = await client.query(
      `SELECT b.district_id
       FROM public.locations l
       JOIN public.blocks b ON b.id = l.block_id
       WHERE l.id = $1`,
      [String(cur.location_id)]
    )

    if (
      district.rows[0] &&
      String(district.rows[0].district_id) !== String(sor.rows[0].district_id)
    ) {
      throw httpError(400, 'This SOR belongs to another district.')
    }

    const warnings = []
    const overlap = await client.query(
      `SELECT entry_no FROM public.structure_mb_entries
       WHERE estimate_id = $1 AND sor_entry_id = $2
         AND from_date <= $4::date AND to_date >= $3::date
         AND ($5::bigint IS NULL OR id <> $5::bigint)
       ORDER BY entry_no`,
      [root, sorId, from, to, ownId]
    )

    if (overlap.rows.length > 0) {
      warnings.push(
        `These dates overlap entry ${overlap.rows
          .map((row) => row.entry_no)
          .join(', ')} of the same SOR.`
      )
    }

    return { from, to, measure, sorId, warnings }
  }

  function onlyOfficer(req, locked) {
    const role = req.user?.roleCode

    // A paid entry: only Program Admin may change it.
    if (locked) {
      if (role === 'PROGRAM_ADMIN') return
      throw httpError(403, 'This entry is paid. Only Program Admin can change it.')
    }

    if (role === 'PROGRAM_OFFICER') return

    throw httpError(403, 'Only the Program Officer prepares the Measurement Book.')
  }

  router.post('/:id/measurement-book/entries', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid structure.' })
    }

    try {
      let warnings = []

      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)
        const root = rootOf(cur)

        onlyOfficer(req, false)

        const clean = await checkEntry(client, cur, root, req.body ?? {}, null)
        const filter = await filterColumns(client, root)

        warnings = clean.warnings

        const counter = await client.query(
          `UPDATE public.structure_measurement_book
           SET last_entry_no = last_entry_no + 1
           WHERE estimate_id = $1
           RETURNING last_entry_no`,
          [root]
        )

        await client.query(
          `INSERT INTO public.structure_mb_entries
             (estimate_id, location_sps_code, village_census_code, village_id,
              structure_code, entry_no, from_date, to_date, measure_date,
              sor_entry_id, created_by, updated_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11)`,
          [
            root,
            filter.location_sps_code,
            filter.village_census_code,
            filter.village_id,
            filter.structure_code,
            counter.rows[0].last_entry_no,
            clean.from,
            clean.to,
            clean.measure,
            clean.sorId,
            req.user?.id ?? null,
          ]
        )
      })

      const cur = await currentEstimate(pool, req.params.id)

      res.status(201).json({ ...(await loadBook(pool, cur)), warnings })
    } catch (error) {
      handleError(error, res)
    }
  })

  async function findEntry(client, root, entryId) {
    if (!validId(entryId)) throw httpError(400, 'Invalid entry.')

    const found = await client.query(
      `SELECT id::text AS id, sor_entry_id::text AS sor_entry_id
       FROM public.structure_mb_entries
       WHERE id = $1 AND estimate_id = $2 FOR UPDATE`,
      [entryId, root]
    )

    if (found.rows.length === 0) throw httpError(404, 'Entry not found.')

    return found.rows[0]
  }

  router.put('/:id/measurement-book/entries/:entryId', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid structure.' })
    }

    try {
      let warnings = []

      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)
        const root = rootOf(cur)
        const entry = await findEntry(client, root, req.params.entryId)
        const locked = await entryLocked(client, entry.id)

        onlyOfficer(req, locked)

        const clean = await checkEntry(
          client,
          cur,
          root,
          req.body ?? {},
          entry.id
        )

        warnings = clean.warnings

        if (clean.sorId !== entry.sor_entry_id) {
          const tasks = await client.query(
            'SELECT COUNT(*)::int AS n FROM public.structure_mb_tasks WHERE entry_id = $1',
            [entry.id]
          )

          if (tasks.rows[0].n > 0) {
            if (locked) {
              throw httpError(
                409,
                'The SOR of a paid entry cannot be changed.'
              )
            }

            if (req.body?.clearTasks !== true) {
              const error = httpError(
                409,
                'Changing the SOR clears the task rows of this entry.'
              )

              error.needsClear = true
              throw error
            }

            await client.query(
              'DELETE FROM public.structure_mb_tasks WHERE entry_id = $1',
              [entry.id]
            )
          }
        }

        await client.query(
          `UPDATE public.structure_mb_entries
           SET from_date = $2, to_date = $3, measure_date = $4,
               sor_entry_id = $5, updated_by = $6, updated_at = NOW()
           WHERE id = $1`,
          [
            entry.id,
            clean.from,
            clean.to,
            clean.measure,
            clean.sorId,
            req.user?.id ?? null,
          ]
        )
      })

      const cur = await currentEstimate(pool, req.params.id)

      res.json({ ...(await loadBook(pool, cur)), warnings })
    } catch (error) {
      if (error.needsClear) {
        return res.status(409).json({ message: error.message, needsClear: true })
      }

      handleError(error, res)
    }
  })

  router.delete('/:id/measurement-book/entries/:entryId', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid structure.' })
    }

    try {
      await inTransaction(async (client) => {
        const cur = await currentEstimate(client, req.params.id)
        const root = rootOf(cur)
        const entry = await findEntry(client, root, req.params.entryId)

        if (await entryLocked(client, entry.id)) {
          throw httpError(409, 'A paid entry cannot be deleted.')
        }

        if (await entryHasPayment(client, entry.id)) {
          throw httpError(
            409,
            'This entry has a payment. Delete the payment first.'
          )
        }

        onlyOfficer(req, false)

        const book = await client.query(
          `SELECT work_completed FROM public.structure_measurement_book
           WHERE estimate_id = $1`,
          [root]
        )

        if (book.rows[0]?.work_completed) {
          throw httpError(
            409,
            'Work is Completed. Program Admin must switch Work completed off before entries can change.'
          )
        }

        await client.query(
          'DELETE FROM public.structure_mb_entries WHERE id = $1',
          [entry.id]
        )
      })

      const cur = await currentEstimate(pool, req.params.id)

      res.json(await loadBook(pool, cur))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ---- Tasks of an entry -------------------------------------------------
  //   GET /:id/measurement-book/entries/:entryId/tasks
  //   PUT /:id/measurement-book/entries/:entryId/tasks   (saves ALL rows)
  //
  // A row is: a task of the entry's SOR + Numbers, Length, Width, Depth/Ht,
  // Remarks. The server finds task number, description, unit and rate in the
  // SOR (a row that already exists keeps the rate it was saved with) and
  // calculates Quantity and Amount.
  //
  // Quantity = product of ONLY the filled, non-zero boxes. Blank and 0 are
  // left out of the product. If all four boxes are blank or 0, Quantity is 0.

  const TASKS_SQL = `
    SELECT t.id::text AS id,
           t.sor_task_id::text AS "sorTaskId",
           t.row_no AS "rowNo",
           t.task_number AS "taskNumber",
           t.description,
           t.unit,
           t.rate::text AS rate,
           t.numbers::text AS numbers,
           t.length_m::text AS length,
           t.width_m::text AS width,
           t.depth_m::text AS depth,
           t.quantity::text AS quantity,
           t.amount::text AS amount,
           t.remark
    FROM public.structure_mb_tasks t
    WHERE t.entry_id = $1
    ORDER BY t.row_no`

  function round2(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100
  }

  function dimension(value, label) {
    const text =
      value === null || value === undefined ? '' : String(value).trim()

    if (text === '') return null

    if (!/^\d{1,10}(\.\d{1,4})?$/.test(text)) {
      throw httpError(400, `${label} must be a number (0 or more).`)
    }

    return Number(text)
  }

  function quantityOf(numbers, length, width, depth) {
    const used = [numbers, length, width, depth].filter(
      (value) => value !== null && value !== 0
    )

    if (used.length === 0) return 0

    return round2(used.reduce((product, value) => product * value, 1))
  }

  async function loadTasks(db, entryId) {
    const rows = await db.query(TASKS_SQL, [entryId])

    return rows.rows
  }

  async function entryHeadline(db, root, entryId) {
    const row = await db.query(
      `SELECT en.id::text AS id, en.entry_no AS "entryNo",
              to_char(en.from_date, 'YYYY-MM-DD') AS "fromDate",
              to_char(en.to_date, 'YYYY-MM-DD') AS "toDate",
              to_char(en.measure_date, 'YYYY-MM-DD') AS "measureDate",
              en.sor_entry_id::text AS "sorEntryId",
              so.sps_code AS "sorCode"
       FROM public.structure_mb_entries en
       JOIN public.watershed_sor_entries so ON so.id = en.sor_entry_id
       WHERE en.id = $1 AND en.estimate_id = $2`,
      [entryId, root]
    )

    if (row.rows.length === 0) throw httpError(404, 'Entry not found.')

    return row.rows[0]
  }

  router.get(
    '/:id/measurement-book/entries/:entryId/tasks',
    async (req, res) => {
      if (!validId(req.params.id) || !validId(req.params.entryId)) {
        return res.status(400).json({ message: 'Invalid entry.' })
      }

      try {
        const cur = await currentEstimate(pool, req.params.id)
        const root = rootOf(cur)
        const entry = await entryHeadline(pool, root, req.params.entryId)

        res.json({
          entry: {
            ...entry,
            locked: await entryLocked(pool, entry.id),
          },
          tasks: await loadTasks(pool, entry.id),
          book: await loadBook(pool, cur),
        })
      } catch (error) {
        handleError(error, res)
      }
    }
  )

  router.put(
    '/:id/measurement-book/entries/:entryId/tasks',
    async (req, res) => {
      if (!validId(req.params.id) || !validId(req.params.entryId)) {
        return res.status(400).json({ message: 'Invalid entry.' })
      }

      try {
        await inTransaction(async (client) => {
          const cur = await currentEstimate(client, req.params.id)
          const root = rootOf(cur)
          const entry = await findEntry(client, root, req.params.entryId)
          const locked = await entryLocked(client, entry.id)

          onlyOfficer(req, locked)

          const book = await client.query(
            `SELECT work_completed FROM public.structure_measurement_book
             WHERE estimate_id = $1`,
            [root]
          )

          if (book.rows[0]?.work_completed) {
            throw httpError(
              409,
              'Work is Completed. Program Admin must switch Work completed off before entries can change.'
            )
          }

          const rows = Array.isArray(req.body?.tasks) ? req.body.tasks : []

          if (rows.length > 500) {
            throw httpError(400, 'Too many task rows in one entry.')
          }

          const old = await client.query(
            `SELECT id::text AS id, sor_task_id::text AS sor_task_id,
                    task_number, description, unit, rate
             FROM public.structure_mb_tasks WHERE entry_id = $1`,
            [entry.id]
          )
          const oldById = new Map(old.rows.map((row) => [row.id, row]))
          const filter = await filterColumns(client, root)
          const clean = []

          for (let index = 0; index < rows.length; index += 1) {
            const row = rows[index] ?? {}
            const label = `Row ${index + 1}`

            if (!validId(String(row.sorTaskId ?? ''))) {
              throw httpError(400, `${label}: choose a task.`)
            }

            const sorTaskId = String(row.sorTaskId)
            const kept = row.id ? oldById.get(String(row.id)) : null
            let source

            if (kept && kept.sor_task_id === sorTaskId) {
              source = {
                task_number: kept.task_number,
                description: kept.description,
                unit: kept.unit,
                rate: kept.rate,
              }
            } else {
              const found = await client.query(
                `SELECT task_number, description, unit, rate
                 FROM public.watershed_sor_tasks
                 WHERE id = $1 AND sor_entry_id = $2`,
                [sorTaskId, entry.sor_entry_id]
              )

              if (found.rows.length === 0) {
                throw httpError(
                  400,
                  `${label}: this task is not in the SOR of this entry.`
                )
              }

              source = found.rows[0]
            }

            if (source.rate === null || source.rate === undefined) {
              throw httpError(
                400,
                `${label}: task ${source.task_number} has no rate in the SOR Master.`
              )
            }

            const numbers = dimension(row.numbers, `${label} Numbers`)
            const length = dimension(row.length, `${label} Length`)
            const width = dimension(row.width, `${label} Width`)
            const depth = dimension(row.depth, `${label} Depth/Ht`)
            const remark = String(row.remark ?? '').trim()

            if (remark.length > 300) {
              throw httpError(400, `${label}: Remarks are too long.`)
            }

            const rate = round2(Number(source.rate))
            const quantity = quantityOf(numbers, length, width, depth)
            if (quantity > 999999999 || round2(quantity * rate) > 99999999999) {
              throw httpError(400, `${label}: the quantity or amount is too large.`)
            }

            clean.push({
              sorTaskId,
              source,
              rate,
              numbers,
              length,
              width,
              depth,
              remark,
              quantity,
              amount: round2(quantity * rate),
            })
          }

          await client.query(
            'DELETE FROM public.structure_mb_tasks WHERE entry_id = $1',
            [entry.id]
          )

          for (let index = 0; index < clean.length; index += 1) {
            const row = clean[index]

            await client.query(
              `INSERT INTO public.structure_mb_tasks
                 (entry_id, estimate_id, location_sps_code,
                  village_census_code, village_id, structure_code, row_no,
                  sor_task_id, task_number, description, unit, rate,
                  numbers, length_m, width_m, depth_m, quantity, amount,
                  remark)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
                       $13, $14, $15, $16, $17, $18, $19)`,
              [
                entry.id,
                root,
                filter.location_sps_code,
                filter.village_census_code,
                filter.village_id,
                filter.structure_code,
                index + 1,
                row.sorTaskId,
                row.source.task_number,
                row.source.description,
                row.source.unit,
                row.rate,
                row.numbers,
                row.length,
                row.width,
                row.depth,
                row.quantity,
                row.amount,
                row.remark,
              ]
            )
          }

          await client.query(
            `UPDATE public.structure_mb_entries
             SET updated_by = $2, updated_at = NOW() WHERE id = $1`,
            [entry.id, req.user?.id ?? null]
          )
        })

        const cur = await currentEstimate(pool, req.params.id)
        const root = rootOf(cur)
        const entry = await entryHeadline(pool, root, req.params.entryId)

        res.json({
          entry: { ...entry, locked: await entryLocked(pool, entry.id) },
          tasks: await loadTasks(pool, entry.id),
          book: await loadBook(pool, cur),
        })
      } catch (error) {
        handleError(error, res)
      }
    }
  )
}
