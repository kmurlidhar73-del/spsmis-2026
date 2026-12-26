const { normalizeCensusCode } = require('./census-code.cjs')
const express = require('express')

module.exports = function createVillageRouter(pool) {
  const router = express.Router({ mergeParams: true })
  const maxId = 9223372036854775807n

  function validId(value) {
    return (
      typeof value === 'string' &&
      /^[1-9]\d*$/.test(value) &&
      BigInt(value) <= maxId
    )
  }

  function coordinate(value, min, max) {
    if (value === '' || value === null || value === undefined) {
      return null
    }

    if (typeof value !== 'string' && typeof value !== 'number') {
      throw new Error('Enter valid coordinates.')
    }

    if (typeof value === 'string' && value.trim() === '') {
      return null
    }

    const number = Number(value)

    if (!Number.isFinite(number) || number < min || number > max) {
      throw new Error(`Coordinate must be between ${min} and ${max}.`)
    }

    return number
  }

  function validate(body) {
    const name =
      typeof body?.name === 'string' ? body.name.trim() : ''

    const censusCode =
      typeof body?.censusCode === 'string'
        ? body.censusCode.trim()
        : ''

    const panchayatId =
      typeof body?.panchayatId === 'string'
        ? body.panchayatId.trim()
        : ''

    const remark =
      typeof body?.remark === 'string' ? body.remark.trim() : ''

    if (!name || !validId(panchayatId)) {
      throw new Error(
        'Enter Village Name, a Census Code and select a Panchayat.'
      )
    }

    const checked = normalizeCensusCode('village', censusCode)

    if (checked.error) {
      throw new Error(checked.error)
    }

    return {
      name,
      censusCode: checked.code,
      panchayatId,
      latitude: coordinate(body?.latitude, -90, 90),
      longitude: coordinate(body?.longitude, -180, 180),
      remark,
    }
  }

  function handleError(error, res) {
    if (error.code === '23505') {
      const census = String(error.constraint).includes('census_code')

      return res.status(409).json({
        message: census
          ? 'This Census Code is already used by another Village.'
          : 'A Village with this name already exists in this Panchayat.',
      })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message: 'The selected Location or Panchayat no longer exists.',
      })
    }

    console.error('Village operation failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the Village request.',
    })
  }

  const columns = `
    id::text AS id,
    sps_code AS "spsCode",
    name,
    census_code AS "censusCode",
    panchayat_id::text AS "panchayatId",
    location_id::text AS "locationId",
    location_sps_code AS "locationSpsCode",
    latitude,
    longitude,
    remark
  `

  router.use(async (req, res, next) => {
    if (!validId(req.params.locationId)) {
      return res.status(400).json({
        message: 'Invalid Location.',
      })
    }

    try {
      const result = await pool.query(
        'SELECT id FROM public.locations WHERE id = $1',
        [req.params.locationId]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'Location not found.',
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
        `SELECT
           v.id::text AS id,
           v.sps_code AS "spsCode",
           v.name,
           v.census_code AS "censusCode",
           v.panchayat_id::text AS "panchayatId",
           v.location_id::text AS "locationId",
           v.location_sps_code AS "locationSpsCode",
           v.latitude,
           v.longitude,
           v.remark,
           p.name AS "panchayatName",
           sd.name AS "subdistrictName",
           b.name AS "blockName",
           d.name AS "districtName"
         FROM public.villages v
         JOIN public.panchayats p ON p.id = v.panchayat_id
         JOIN public.subdistricts sd ON sd.id = p.subdistrict_id
         JOIN public.blocks b ON b.id = p.block_id
         JOIN public.districts d ON d.id = p.district_id
         WHERE v.location_id = $1
         ORDER BY v.name`,
        [req.params.locationId]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  router.post('/', async (req, res) => {
    let values

    try {
      values = validate(req.body)
    } catch (error) {
      return res.status(400).json({ message: error.message })
    }

    try {
      const result = await pool.query(
            `INSERT INTO public.villages
            (name, census_code, panchayat_id, location_id,
            location_sps_code, latitude, longitude, remark)
         SELECT $1, $2, $3, l.id, l.sps_code, $5, $6, $7
         FROM public.locations AS l
         WHERE l.id = $4
         RETURNING ${columns}`,
        [
          values.name,
          values.censusCode,
          values.panchayatId,
          req.params.locationId,
          values.latitude,
          values.longitude,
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
        message: 'Invalid Village record ID.',
      })
    }

    let values

    try {
      values = validate(req.body)
    } catch (error) {
      return res.status(400).json({ message: error.message })
    }

    try {
      const result = await pool.query(
        `UPDATE public.villages
         SET name = $1,
             census_code = $2,
             panchayat_id = $3,
             latitude = $4,
             longitude = $5,
             remark = $6
         WHERE id = $7 AND location_id = $8
         RETURNING ${columns}`,
        [
          values.name,
          values.censusCode,
          values.panchayatId,
          values.latitude,
          values.longitude,
          values.remark,
          req.params.id,
          req.params.locationId,
        ]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'Village not found in this Location.',
        })
      }

      res.json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  router.delete('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid Village record ID.',
      })
    }

    try {
      const result = await pool.query(
        `DELETE FROM public.villages
         WHERE id = $1 AND location_id = $2
         RETURNING id`,
        [req.params.id, req.params.locationId]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'Village not found in this Location.',
        })
      }

      res.json({ message: 'Village deleted.' })
    } catch (error) {
      if (error.code === '23503') {
        return res.status(409).json({
          message:
            'This Village is in use (estimates, land or household records) and cannot be deleted.',
        })
      }

      handleError(error, res)
    }
  })

  return router
}