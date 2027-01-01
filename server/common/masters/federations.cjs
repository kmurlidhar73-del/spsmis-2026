const express = require('express')
const addDeleteRoute = require('./delete-route.cjs')

// Federation Master: the level between Block and Location.
// State > District > Block > Federation > Location.
// Added, changed and deleted by the Super Admin (see access.cjs).
module.exports = function createFederationRouter(pool) {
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
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false

    const date = new Date(`${value}T00:00:00Z`)

    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value &&
      value >= '1900-01-01'
    )
  }

  function text(value) {
    return typeof value === 'string' ? value.trim() : ''
  }

  function validate(body) {
    const name = text(body?.name)
    const shortName = text(body?.shortName).toUpperCase()
    const districtId = text(body?.districtId)
    const blockId = text(body?.blockId)
    const subdistrictId = text(body?.subdistrictId)
    const registrationNumber = text(body?.registrationNumber) || null
    const remark = text(body?.remark)
    const rawDate = text(body?.registrationDate)

    if (!name) return { error: 'Enter the Federation Name.' }

    if (name.length > 200) return { error: 'The Federation Name is too long.' }

    if (!validId(districtId) || !validId(blockId) || !validId(subdistrictId)) {
      return { error: 'Select the District, Block and Sub-District.' }
    }

    if (shortName && !/^[A-Z0-9]{2,6}$/.test(shortName)) {
      return {
        error: 'The Short Name must be 2 to 6 letters or digits (for example BPF).',
      }
    }

    if (registrationNumber && registrationNumber.length > 60) {
      return { error: 'The Registration Number is too long (most 60 letters).' }
    }

    let registrationDate = null

    if (rawDate !== '') {
      if (!validDate(rawDate)) {
        return { error: 'Enter a real Registration Date.' }
      }

      if (rawDate > new Date().toLocaleDateString('en-CA')) {
        return { error: 'The Registration Date cannot be in the future.' }
      }

      registrationDate = rawDate
    }

    return {
      name,
      shortName: shortName || null,
      districtId,
      blockId,
      subdistrictId,
      registrationNumber,
      registrationDate,
      remark,
    }
  }

  function handleError(error, res) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'This Federation Name is already used in the selected Block.',
      })
    }

    if (error.code === '23503') {
      const name = String(error.constraint || '')

      if (name.includes('locations_federation')) {
        return res.status(409).json({
          message:
            'Locations use this Federation, so its District and Block cannot be changed.',
        })
      }

      return res.status(400).json({
        message:
          'Select a Block and a Sub-District that belong to the selected District.',
      })
    }

    if (error.code === '23514') {
      return res.status(400).json({
        message: 'A value is outside the allowed range.',
      })
    }

    console.error('Federation operation failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the Federation request. Please try again.',
    })
  }

  const select = `
    SELECT f.id::text AS id,
           f.sps_code AS "spsCode",
           f.name,
           f.short_name AS "shortName",
           f.district_id::text AS "districtId",
           f.block_id::text AS "blockId",
           f.subdistrict_id::text AS "subdistrictId",
           f.registration_number AS "registrationNumber",
           TO_CHAR(f.registration_date, 'YYYY-MM-DD') AS "registrationDate",
           f.remark,
           d.name AS "districtName",
           s.name AS "stateName",
           b.name AS "blockName",
           sd.name AS "subdistrictName"
    FROM public.federations f
    JOIN public.districts d ON d.id = f.district_id
    JOIN public.states s ON s.id = d.state_id
    JOIN public.blocks b ON b.id = f.block_id
    JOIN public.subdistricts sd ON sd.id = f.subdistrict_id`

  router.get('/', async (_req, res) => {
    try {
      const result = await pool.query(
        `${select} ORDER BY s.name, d.name, b.name, f.name`
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  router.post('/', async (req, res) => {
    const values = validate(req.body)

    if (values.error) return res.status(400).json({ message: values.error })

    try {
      const inserted = await pool.query(
        `INSERT INTO public.federations
           (name, short_name, district_id, block_id, subdistrict_id,
            registration_number, registration_date, remark)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          values.name,
          values.shortName,
          values.districtId,
          values.blockId,
          values.subdistrictId,
          values.registrationNumber,
          values.registrationDate,
          values.remark,
        ]
      )

      const result = await pool.query(`${select} WHERE f.id = $1`, [
        inserted.rows[0].id,
      ])

      res.status(201).json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  router.put('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Federation record ID.' })
    }

    const values = validate(req.body)

    if (values.error) return res.status(400).json({ message: values.error })

    try {
      const updated = await pool.query(
        `UPDATE public.federations
         SET name = $1, short_name = $2, district_id = $3, block_id = $4,
             subdistrict_id = $5, registration_number = $6,
             registration_date = $7, remark = $8, updated_at = now()
         WHERE id = $9
         RETURNING id`,
        [
          values.name,
          values.shortName,
          values.districtId,
          values.blockId,
          values.subdistrictId,
          values.registrationNumber,
          values.registrationDate,
          values.remark,
          req.params.id,
        ]
      )

      if (updated.rows.length === 0) {
        return res.status(404).json({ message: 'Federation record not found.' })
      }

      const result = await pool.query(`${select} WHERE f.id = $1`, [
        updated.rows[0].id,
      ])

      res.json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  addDeleteRoute(router, pool, {
    table: 'public.federations',
    label: 'Federation',
  })

  return router
}
