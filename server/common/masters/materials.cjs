const express = require('express')
const addDeleteRoute = require('./delete-route.cjs')

// Material Master (Admin level). Only admins add, edit or delete (the
// access guard treats everything not listed there as admin only).

const UNITS = [
  'Nos',
  'Cum',
  'Sqm',
  'Rmt',
  'Kg',
  'Quintal',
  'MT',
  'Litre',
  'Bag',
  'Day',
  'Hours',
]

module.exports = function createMaterialRouter(pool) {
  const router = express.Router()

  const columns = `
    id::text AS id,
    material_code AS "materialCode",
    name,
    unit,
    remark
  `

  function validate(body) {
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    const unit = typeof body?.unit === 'string' ? body.unit.trim() : ''
    const remark = typeof body?.remark === 'string' ? body.remark.trim() : ''

    if (!name) return { error: 'Enter the Material Name.' }
    if (name.length > 120) return { error: 'Material Name is too long.' }
    if (!UNITS.includes(unit)) return { error: 'Select the Unit.' }
    if (remark.length > 300) return { error: 'Remarks are too long.' }

    return { name, unit, remark }
  }

  function handleError(error, res) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'This Material Name already exists.',
      })
    }

    console.error('Material operation failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the Material request. Please try again.',
    })
  }

  router.get('/', async (_req, res) => {
    try {
      const result = await pool.query(`
        SELECT ${columns}
        FROM public.materials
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
        `INSERT INTO public.materials (name, unit, remark)
         VALUES ($1, $2, $3)
         RETURNING ${columns}`,
        [values.name, values.unit, values.remark]
      )

      res.status(201).json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  router.put('/:id', async (req, res) => {
    const id = req.params.id

    if (!/^[1-9]\d{0,17}$/.test(id)) {
      return res.status(400).json({ message: 'Invalid Material record ID.' })
    }

    const values = validate(req.body)

    if (values.error) {
      return res.status(400).json({ message: values.error })
    }

    try {
      const result = await pool.query(
        `UPDATE public.materials
         SET name = $1, unit = $2, remark = $3
         WHERE id = $4
         RETURNING ${columns}`,
        [values.name, values.unit, values.remark, id]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({ message: 'Material not found.' })
      }

      res.json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  addDeleteRoute(router, pool, {
    table: 'public.materials',
    label: 'Material',
  })

  return router
}
