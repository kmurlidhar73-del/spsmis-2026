const express = require('express')
const { normalizeCensusCode } = require('./census-code.cjs')
const addDeleteRoute = require('./delete-route.cjs')

module.exports = function createSubDistrictRouter(pool) {
  const router = express.Router()
  const maxId = 9223372036854775807n

  function validId(value) {
    return (
      typeof value === 'string' &&
      /^[1-9]\d*$/.test(value) &&
      BigInt(value) <= maxId
    )
  }

  function validate(body) {
    const name =
      typeof body?.name === 'string' ? body.name.trim() : ''

    const censusCode =
      typeof body?.censusCode === 'string'
        ? body.censusCode.trim()
        : ''

    const districtId =
      typeof body?.districtId === 'string'
        ? body.districtId.trim()
        : ''

    const remark =
      typeof body?.remark === 'string' ? body.remark.trim() : ''

    if (!name || !censusCode || !districtId) {
      return {
        error: 'Enter Name, Census Code and select a District.',
      }
    }

    const checked = normalizeCensusCode('subdistrict', censusCode)

    if (checked.error) {
      return { error: checked.error }
    }

    if (!validId(districtId)) {
      return { error: 'Select a valid District.' }
    }

    return { name, censusCode: checked.code, districtId, remark }
  }

  function handleError(error, res) {
    if (
      error.code === '23505' &&
      String(error.constraint).includes('census_code_unique')
    ) {
      return res.status(409).json({
        message: 'This Census Code is already used by another Sub-District.',
      })
    }

    if (error.code === '23505') {
      return res.status(409).json({
        message:
          'This Sub-District Name or Census Code already exists in the selected District.',
      })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message: 'The selected District no longer exists.',
      })
    }

    console.error('Sub-District operation failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the Sub-District request. Please try again.',
    })
  }

  const columns = `
    id::text AS id,
    sps_code AS "spsCode",
    name,
    census_code AS "censusCode",
    district_id::text AS "districtId",
    remark
  `

  router.get('/', async (_req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          b.id::text AS id,
          b.sps_code AS "spsCode",
          b.name,
          b.census_code AS "censusCode",
          b.district_id::text AS "districtId",
          b.remark,
          d.name AS "districtName",
          s.name AS "stateName"
        FROM public.subdistricts b
        JOIN public.districts d ON d.id = b.district_id
        JOIN public.states s ON s.id = d.state_id
        ORDER BY s.name, d.name, b.name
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
        `INSERT INTO public.subdistricts
           (name, census_code, district_id, remark)
         VALUES ($1, $2, $3, $4)
         RETURNING ${columns}`,
        [
          values.name,
          values.censusCode,
          values.districtId,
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
        message: 'Invalid Sub-District record ID.',
      })
    }

    const values = validate(req.body)

    if (values.error) {
      return res.status(400).json({ message: values.error })
    }

    try {
      const result = await pool.query(
        `UPDATE public.subdistricts
         SET name = $1,
             census_code = $2,
             district_id = $3,
             remark = $4
         WHERE id = $5
         RETURNING ${columns}`,
        [
          values.name,
          values.censusCode,
          values.districtId,
          values.remark,
          req.params.id,
        ]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'Sub-District record not found.',
        })
      }

      res.json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  addDeleteRoute(router, pool, { table: 'public.subdistricts', label: 'Sub-District' })

  return router
}