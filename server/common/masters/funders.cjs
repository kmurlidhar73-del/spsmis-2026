const express = require('express')
const addDeleteRoute = require('./delete-route.cjs')

module.exports = function createFunderRouter(pool) {
  const router = express.Router()

  const columns = `
    id::text AS id,
    sps_code AS "spsCode",
    name,
    short_name AS "shortName"
  `

  function validate(body) {
    const name =
      typeof body?.name === 'string' ? body.name.trim() : ''

    const shortName =
      typeof body?.shortName === 'string'
        ? body.shortName.trim()
        : ''

    if (!name || !shortName) {
      return {
        error: 'Enter Funder Name and Funder Short Name.',
      }
    }

    return { name, shortName }
  }

  function handleError(error, res) {
    console.error('Funder operation failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the Funder request. Please try again.',
    })
  }

  router.get('/', async (_req, res) => {
    try {
      const result = await pool.query(`
        SELECT ${columns}
        FROM public.funders
        ORDER BY name, id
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

    try {
      const result = await pool.query(
        `INSERT INTO public.funders (name, short_name)
         VALUES ($1, $2)
         RETURNING ${columns}`,
        [values.name, values.shortName]
      )

      res.status(201).json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  router.put('/:id', async (req, res) => {
    const id = req.params.id

    if (
      !/^[1-9]\d{0,18}$/.test(id) ||
      BigInt(id) > 9223372036854775807n
    ) {
      return res.status(400).json({
        message: 'Invalid Funder record ID.',
      })
    }

    const values = validate(req.body)

    if (values.error) {
      return res.status(400).json({ message: values.error })
    }

    try {
      const result = await pool.query(
        `UPDATE public.funders
         SET name = $1,
             short_name = $2
         WHERE id = $3
         RETURNING ${columns}`,
        [values.name, values.shortName, id]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'Funder record not found.',
        })
      }

      res.json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  addDeleteRoute(router, pool, { table: 'public.funders', label: 'Funder' })

  return router
}