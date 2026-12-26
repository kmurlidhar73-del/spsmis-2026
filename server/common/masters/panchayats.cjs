const express = require('express')
const addDeleteRoute = require('./delete-route.cjs')

module.exports = function createPanchayatRouter(pool) {
  const router = express.Router({ mergeParams: true })
  const maxId = 9223372036854775807n

  function validId(value) {
    return (
      typeof value === 'string' &&
      value.length <= 19 &&
      /^[1-9]\d*$/.test(value) &&
      BigInt(value) <= maxId
    )
  }

  function validate(body) {
    const name =
      typeof body?.name === 'string' ? body.name.trim() : ''

    const blockId =
      typeof body?.blockId === 'string' ? body.blockId.trim() : ''

    const subdistrictId =
      typeof body?.subdistrictId === 'string'
        ? body.subdistrictId.trim()
        : ''

    const remark =
      typeof body?.remark === 'string' ? body.remark.trim() : ''

    if (!name || !validId(blockId) || !validId(subdistrictId)) {
      return {
        error: 'Enter Panchayat Name and select Block and Sub-District.',
      }
    }

    return { name, blockId, subdistrictId, remark }
  }

  async function resolveDistrict(blockId, subdistrictId) {
    const result = await pool.query(
      `SELECT b.district_id::text AS "districtId"
       FROM public.blocks b
       JOIN public.subdistricts sd
         ON sd.district_id = b.district_id
       WHERE b.id = $1 AND sd.id = $2`,
      [blockId, subdistrictId]
    )

    return result.rows[0]?.districtId
  }

  function handleError(error, res) {
    if (error.code === '23505') {
      return res.status(409).json({
        message:
          'A Panchayat with this name already exists in the same Block and Sub-District.',
      })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message:
          'Check that the Location exists and the selected Block and Sub-District belong to the same District.',
      })
    }

    console.error('Panchayat operation failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the Panchayat request.',
    })
  }

  const columns = `
    id::text AS id,
    sps_code AS "spsCode",
    name,
    district_id::text AS "districtId",
    block_id::text AS "blockId",
    subdistrict_id::text AS "subdistrictId",
    location_id::text AS "locationId",
    location_sps_code AS "locationSpsCode",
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
           p.id::text AS id,
           p.sps_code AS "spsCode",
           p.name,
           p.district_id::text AS "districtId",
           p.block_id::text AS "blockId",
           p.subdistrict_id::text AS "subdistrictId",
           p.location_id::text AS "locationId",
           p.location_sps_code AS "locationSpsCode",
           p.remark,
           b.name AS "blockName",
           sd.name AS "subdistrictName",
           d.name AS "districtName",
           s.name AS "stateName"
         FROM public.panchayats p
         JOIN public.blocks b ON b.id = p.block_id
         JOIN public.subdistricts sd ON sd.id = p.subdistrict_id
         JOIN public.districts d ON d.id = p.district_id
         JOIN public.states s ON s.id = d.state_id
         WHERE p.location_id = $1
         ORDER BY p.name, p.id`,
        [req.params.locationId]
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

    try {
      const districtId = await resolveDistrict(
        values.blockId,
        values.subdistrictId
      )

      if (!districtId) {
        return res.status(400).json({
          message:
            'Choose a Block and Sub-District from the same District.',
        })
      }

      const result = await pool.query(
        `INSERT INTO public.panchayats
           (name, district_id, block_id, subdistrict_id,
            remark, location_id, location_sps_code)
         SELECT $1, $2, $3, $4, $5, l.id, l.sps_code
         FROM public.locations l
         WHERE l.id = $6
         RETURNING ${columns}`,
        [
          values.name,
          districtId,
          values.blockId,
          values.subdistrictId,
          values.remark,
          req.params.locationId,
        ]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'Location not found.',
        })
      }

      res.status(201).json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  router.put('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid Panchayat record ID.',
      })
    }

    const values = validate(req.body)

    if (values.error) {
      return res.status(400).json({ message: values.error })
    }

    try {
      const districtId = await resolveDistrict(
        values.blockId,
        values.subdistrictId
      )

      if (!districtId) {
        return res.status(400).json({
          message:
            'Choose a Block and Sub-District from the same District.',
        })
      }

      const result = await pool.query(
        `UPDATE public.panchayats
         SET name = $1,
             district_id = $2,
             block_id = $3,
             subdistrict_id = $4,
             remark = $5
         WHERE id = $6 AND location_id = $7
         RETURNING ${columns}`,
        [
          values.name,
          districtId,
          values.blockId,
          values.subdistrictId,
          values.remark,
          req.params.id,
          req.params.locationId,
        ]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'Panchayat not found in this Location.',
        })
      }

      res.json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  addDeleteRoute(router, pool, { table: 'public.panchayats', label: 'Panchayat', locationScoped: true })

  return router
}