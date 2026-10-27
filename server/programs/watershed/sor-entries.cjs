const express = require('express')

module.exports = function createSorEntryRouter(pool) {
  const router = express.Router()
  const maxId = 9223372036854775807n

  function validId(value) {
    return (
      typeof value === 'string' &&
      /^[1-9]\d*$/.test(value) &&
      BigInt(value) <= maxId
    )
  }

  function validDate(value) {
    if (
      typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      value.startsWith('0000-')
    ) {
      return false
    }

    const date = new Date(`${value}T00:00:00Z`)

    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    )
  }

  function validate(body) {
    const districtId =
      typeof body?.districtId === 'string'
        ? body.districtId.trim()
        : ''

    const appliedDate = body?.appliedDate

    const remark =
      typeof body?.remark === 'string'
        ? body.remark.trim()
        : ''

    if (!validId(districtId)) {
      return { error: 'Select a valid District.' }
    }

    if (!validDate(appliedDate)) {
      return { error: 'Enter a valid Applied Date.' }
    }

    return { districtId, appliedDate, remark }
  }

  function handleError(error, res) {
    if (error.code === '23503') {
      return res.status(400).json({
        message: 'The selected District or SOR no longer exists.',
      })
    }

    console.error('SOR operation failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the SOR request.',
    })
  }

  const columns = `
    id::text AS id,
    sps_code AS "spsCode",
    TO_CHAR(applied_date, 'YYYY-MM-DD') AS "appliedDate",
    district_id::text AS "districtId",
    remark,
    copied_from_sor_id::text AS "copiedFromSorId"
  `

  router.get('/', async (_req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          e.id::text AS id,
          e.sps_code AS "spsCode",
          TO_CHAR(e.applied_date, 'YYYY-MM-DD') AS "appliedDate",
          e.district_id::text AS "districtId",
          e.remark,
          e.copied_from_sor_id::text AS "copiedFromSorId",
          previous.sps_code AS "copiedFromSorCode",
          d.name AS "districtName",
          s.name AS "stateName",
          (
            SELECT COUNT(*)::int
            FROM public.watershed_sor_tasks t
            WHERE t.sor_entry_id = e.id
          ) AS "taskCount"
        FROM public.watershed_sor_entries e
        JOIN public.districts d ON d.id = e.district_id
        JOIN public.states s ON s.id = d.state_id
        LEFT JOIN public.watershed_sor_entries previous
          ON previous.id = e.copied_from_sor_id
        ORDER BY e.applied_date DESC, e.id DESC
      `)

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  router.post('/', async (req, res) => {
    const values = validate(req.body)

    if (values.error) {
      return res.status(400).json({ message: values.error })
    }

    let client

    try {
      client = await pool.connect()
      await client.query('BEGIN')

      // Serialize new SOR creation for the same District.
      const district = await client.query(
        `SELECT id
         FROM public.districts
         WHERE id = $1
         FOR UPDATE`,
        [values.districtId]
      )

      if (district.rows.length === 0) {
        await client.query('ROLLBACK')

        return res.status(400).json({
          message: 'The selected District no longer exists.',
        })
      }

      // Use the latest saved SOR for this District.
      const previousResult = await client.query(
        `SELECT id, sps_code AS "spsCode"
         FROM public.watershed_sor_entries
         WHERE district_id = $1
         ORDER BY applied_date DESC, id DESC
         LIMIT 1
         FOR UPDATE`,
        [values.districtId]
      )

      const previous = previousResult.rows[0]

      const result = await client.query(
        `INSERT INTO public.watershed_sor_entries
           (applied_date, district_id, remark, copied_from_sor_id)
         VALUES ($1, $2, $3, $4)
         RETURNING ${columns}`,
        [
          values.appliedDate,
          values.districtId,
          values.remark,
          previous?.id ?? null,
        ]
      )

      const saved = result.rows[0]
      let copiedTaskCount = 0

      if (previous) {
        const copied = await client.query(
          `INSERT INTO public.watershed_sor_tasks
             (sor_entry_id, page_number, task_number,
              description, unit, rate, remark)
           SELECT
             $1, page_number, task_number,
             description, unit, NULL, remark
           FROM public.watershed_sor_tasks
           WHERE sor_entry_id = $2
           ORDER BY id`,
          [saved.id, previous.id]
        )

        copiedTaskCount = copied.rowCount
      }

      await client.query('COMMIT')

      res.status(201).json({
        ...saved,
        copiedFromSorCode: previous?.spsCode ?? null,
        copiedTaskCount,
        message:
          copiedTaskCount > 0
            ? `SOR saved. ${copiedTaskCount} tasks copied with empty rates.`
            : 'SOR saved. Add tasks through Task Master.',
      })
    } catch (error) {
      if (client) {
        await client.query('ROLLBACK').catch(() => {})
      }

      handleError(error, res)
    } finally {
      if (client) client.release()
    }
  })

  router.put('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid SOR record ID.',
      })
    }

    const values = validate(req.body)

    if (values.error) {
      return res.status(400).json({ message: values.error })
    }

    let client

    try {
      client = await pool.connect()
      await client.query('BEGIN')

      const existingResult = await client.query(
        `SELECT district_id::text AS "districtId"
         FROM public.watershed_sor_entries
         WHERE id = $1
         FOR UPDATE`,
        [req.params.id]
      )

      const existing = existingResult.rows[0]

      if (!existing) {
        await client.query('ROLLBACK')

        return res.status(404).json({
          message: 'SOR record not found.',
        })
      }

      // Keep copied tasks linked to their original District.
      if (existing.districtId !== values.districtId) {
        await client.query('ROLLBACK')

        return res.status(400).json({
          message:
            'District cannot be changed after saving. Create a new SOR for another District.',
        })
      }

      const result = await client.query(
        `UPDATE public.watershed_sor_entries
         SET applied_date = $1,
             remark = $2
         WHERE id = $3
         RETURNING ${columns}`,
        [values.appliedDate, values.remark, req.params.id]
      )

      await client.query('COMMIT')

      res.json({
        ...result.rows[0],
        message: 'SOR changes saved successfully.',
      })
    } catch (error) {
      if (client) {
        await client.query('ROLLBACK').catch(() => {})
      }

      handleError(error, res)
    } finally {
      if (client) client.release()
    }
  })

  return router
}