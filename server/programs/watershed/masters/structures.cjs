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

    // Short name (for example NB): capital letters and digits, 2 to 6.
    const shortName =
      typeof body?.shortName === 'string'
        ? body.shortName.trim().toUpperCase()
        : ''

    if (!/^[A-Z0-9]{2,6}$/.test(shortName)) {
      return {
        error:
          'Enter a Short Name of 2 to 6 letters or digits (for example NB).',
      }
    }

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

    return { code, categoryId, name, shortName, remark }
  }

  function handleError(error, res) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: String(error.constraint).includes('short_name')
          ? 'This Short Name is already used by another Structure.'
          : 'This Structure Code already exists.',
      })
    }

    if (error.code === '23514') {
      return res.status(400).json({
        message:
          'Enter a Short Name of 2 to 6 letters or digits (for example NB).',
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
    short_name AS "shortName",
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
          structure.short_name AS "shortName",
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
           (code, category_id, name, short_name, remark)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${columns}`,
        [
          values.code,
          values.categoryId,
          values.name,
          values.shortName,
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
             short_name = $4,
             remark = $5
         WHERE id = $6
         RETURNING ${columns}`,
        [
          values.code,
          values.categoryId,
          values.name,
          values.shortName,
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