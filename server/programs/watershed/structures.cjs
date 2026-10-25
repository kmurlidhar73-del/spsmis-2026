const express = require('express')

module.exports = function createStructureRouter(pool) {
  const router = express.Router()
  const maxId = 9223372036854775807n

  function validId(value) {
    return (
      typeof value === 'string' &&
      /^[1-9]\d{0,18}$/.test(value) &&
      BigInt(value) <= maxId
    )
  }

  function validate(body) {
    const code =
      typeof body?.code === 'string' ? body.code.trim() : ''

    const categoryId =
      typeof body?.categoryId === 'string'
        ? body.categoryId.trim()
        : ''

    const name =
      typeof body?.name === 'string' ? body.name.trim() : ''

    const remark =
      typeof body?.remark === 'string' ? body.remark.trim() : ''

    if (!code || !categoryId || !name) {
      return {
        error: 'Enter Structure Code, select Category and enter Structure Name.',
      }
    }

    if (!/^\d+$/.test(code)) {
      return {
        error: 'Structure Code must contain digits only.',
      }
    }

    if (!validId(categoryId)) {
      return {
        error: 'Select a valid Category.',
      }
    }

    return { code, categoryId, name, remark }
  }

  function handleError(error, res) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'This Structure Code already exists.',
      })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message: 'The selected Category no longer exists.',
      })
    }

    console.error('Structure operation failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the Structure request.',
    })
  }

  const columns = `
    id::text AS id,
    code,
    category_id::text AS "categoryId",
    name,
    remark
  `

  router.get('/', async (_req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          structure.id::text AS id,
          structure.code,
          structure.category_id::text AS "categoryId",
          structure.name,
          structure.remark,
          category.name AS "categoryName"
        FROM public.watershed_structures AS structure
        JOIN public.watershed_structure_categories AS category
          ON category.id = structure.category_id
        ORDER BY
          category.id,
          LENGTH(structure.code),
          structure.code,
          structure.id
      `)

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  router.post('/', async (req, res) => {
    const values = validate(req.body)

    if (values.error) {
      return res.status(400).json({
        message: values.error,
      })
    }

    try {
      const result = await pool.query(
        `INSERT INTO public.watershed_structures
           (code, category_id, name, remark)
         VALUES ($1, $2, $3, $4)
         RETURNING ${columns}`,
        [
          values.code,
          values.categoryId,
          values.name,
          values.remark,
        ]
      )

      res.status(201).json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  router.put('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid Structure record ID.',
      })
    }

    const values = validate(req.body)

    if (values.error) {
      return res.status(400).json({
        message: values.error,
      })
    }

    try {
      const result = await pool.query(
        `UPDATE public.watershed_structures
         SET code = $1,
             category_id = $2,
             name = $3,
             remark = $4
         WHERE id = $5
         RETURNING ${columns}`,
        [
          values.code,
          values.categoryId,
          values.name,
          values.remark,
          req.params.id,
        ]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'Structure record not found.',
        })
      }

      res.json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  return router
}