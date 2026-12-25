const express = require('express')

module.exports = function createStructureCategoryRouter(pool) {
  const router = express.Router()

  const columns = `
    id::text AS id,
    sps_code AS "spsCode",
    name
  `

  function validate(body) {
    const name =
      typeof body?.name === 'string' ? body.name.trim() : ''

    if (!name) {
      return { error: 'Enter Structure Category Name.' }
    }

    return { name }
  }

  function handleError(error, res) {
    console.error('Structure Category request failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the Structure Category request.',
    })
  }

  router.get('/', async (_req, res) => {
    try {
      const result = await pool.query(`
        SELECT ${columns}
        FROM public.watershed_structure_categories
        ORDER BY id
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
        `INSERT INTO public.watershed_structure_categories (name)
         VALUES ($1)
         RETURNING ${columns}`,
        [values.name]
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
        message: 'Invalid Structure Category ID.',
      })
    }

    const values = validate(req.body)

    if (values.error) {
      return res.status(400).json({ message: values.error })
    }

    try {
      const result = await pool.query(
        `UPDATE public.watershed_structure_categories
         SET name = $1
         WHERE id = $2
         RETURNING ${columns}`,
        [values.name, id]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'Structure Category not found.',
        })
      }

      res.json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  return router
}