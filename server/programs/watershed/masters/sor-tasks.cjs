const express = require('express')

module.exports = function createSorTaskRouter(pool) {
  const router = express.Router({ mergeParams: true })
  const maxId = 9223372036854775807n

  function validId(value) {
    return (
      typeof value === 'string' &&
      /^[1-9]\d*$/.test(value) &&
      BigInt(value) <= maxId
    )
  }

  function text(value) {
    return typeof value === 'string' ? value.trim() : ''
  }

  function validate(body) {
    const pageNumber = text(body?.pageNumber)
    const taskNumber = text(body?.taskNumber)
    const description = text(body?.description)
    const unit = text(body?.unit)
    const remark = text(body?.remark)

    if (!taskNumber || !description || !unit) {
      return {
        error: 'Enter Task Number, Description and Unit.',
      }
    }

    const rawRate = body?.rate
    let rate = null

    if (
      rawRate !== undefined &&
      rawRate !== null &&
      !(typeof rawRate === 'string' && rawRate.trim() === '')
    ) {
      if (
        typeof rawRate !== 'string' &&
        typeof rawRate !== 'number'
      ) {
        return { error: 'Enter a valid Rate.' }
      }

      const rateText = String(rawRate).trim()

      if (!/^\d{1,10}(\.\d{1,4})?$/.test(rateText)) {
        return {
          error:
            'Rate must be a non-negative number with up to 10 digits before and 4 digits after the decimal.',
        }
      }

      rate = rateText
    }

    return {
      pageNumber,
      taskNumber,
      description,
      unit,
      rate,
      remark,
    }
  }

  function handleError(error, res) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'This Task Number already exists in the selected SOR.',
      })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message: 'The selected SOR no longer exists.',
      })
    }

    console.error('SOR Task operation failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the SOR Task request.',
    })
  }

  const columns = `
    id::text AS id,
    sor_entry_id::text AS "sorEntryId",
    page_number AS "pageNumber",
    task_number AS "taskNumber",
    description,
    unit,
    rate,
    remark
  `

  router.use(async (req, res, next) => {
    if (!validId(req.params.sorId)) {
      return res.status(400).json({
        message: 'Invalid SOR.',
      })
    }

    try {
      const result = await pool.query(
        `SELECT id
         FROM public.watershed_sor_entries
         WHERE id = $1`,
        [req.params.sorId]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'SOR not found.',
        })
      }

      next()
    } catch (error) {
      handleError(error, res)
    }
  })

  router.get('/', async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT ${columns}
         FROM public.watershed_sor_tasks
         WHERE sor_entry_id = $1
         ORDER BY task_number, id`,
        [req.params.sorId]
      )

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

      // Coordinate task changes with copying tasks into a new SOR.
      const sor = await client.query(
        `SELECT id
         FROM public.watershed_sor_entries
         WHERE id = $1
         FOR UPDATE`,
        [req.params.sorId]
      )

      if (sor.rows.length === 0) {
        await client.query('ROLLBACK')

        return res.status(404).json({
          message: 'SOR not found.',
        })
      }

      const result = await client.query(
        `INSERT INTO public.watershed_sor_tasks
           (sor_entry_id, page_number, task_number,
            description, unit, rate, remark)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING ${columns}`,
        [
          req.params.sorId,
          values.pageNumber,
          values.taskNumber,
          values.description,
          values.unit,
          values.rate,
          values.remark,
        ]
      )

      await client.query('COMMIT')
      res.status(201).json(result.rows[0])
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
        message: 'Invalid Task record ID.',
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

      const sor = await client.query(
        `SELECT id
         FROM public.watershed_sor_entries
         WHERE id = $1
         FOR UPDATE`,
        [req.params.sorId]
      )

      if (sor.rows.length === 0) {
        await client.query('ROLLBACK')

        return res.status(404).json({
          message: 'SOR not found.',
        })
      }

      const result = await client.query(
        `UPDATE public.watershed_sor_tasks
         SET page_number = $1,
             task_number = $2,
             description = $3,
             unit = $4,
             rate = $5,
             remark = $6
         WHERE id = $7 AND sor_entry_id = $8
         RETURNING ${columns}`,
        [
          values.pageNumber,
          values.taskNumber,
          values.description,
          values.unit,
          values.rate,
          values.remark,
          req.params.id,
          req.params.sorId,
        ]
      )

      if (result.rows.length === 0) {
        await client.query('ROLLBACK')

        return res.status(404).json({
          message: 'Task not found in the selected SOR.',
        })
      }

      await client.query('COMMIT')
      res.json(result.rows[0])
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