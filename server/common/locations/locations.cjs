const express = require('express')
const addDeleteRoute = require('../masters/delete-route.cjs')

module.exports = function createLocationRouter(pool) {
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
    if (value.startsWith('0000-')) return false

    const date = new Date(`${value}T00:00:00Z`)

    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    )
  }

  function validate(body) {
    const spsCode =
      typeof body?.spsCode === 'string' ? body.spsCode.trim() : ''

    const name =
      typeof body?.name === 'string' ? body.name.trim() : ''

    const districtId =
      typeof body?.districtId === 'string'
        ? body.districtId.trim()
        : ''

    const blockId =
      typeof body?.blockId === 'string' ? body.blockId.trim() : ''

    const federationId =
      typeof body?.federationId === 'string' ? body.federationId.trim() : ''

    const remark =
      typeof body?.remark === 'string' ? body.remark.trim() : ''

    // Short name (for example BPS): capital letters and digits, 2 to 6.
    const shortName =
      typeof body?.shortName === 'string'
        ? body.shortName.trim().toUpperCase()
        : ''

    const rawDate = body?.startDate
    let startDate = null

    if (rawDate !== undefined && rawDate !== null && rawDate !== '') {
      if (typeof rawDate !== 'string' || !validDate(rawDate)) {
        return { error: 'Enter a valid Location Start Date.' }
      }

      startDate = rawDate
    }

    if (!/^[0-9]{2}$/.test(spsCode)) {
      return { error: 'SPS Code must contain exactly two digits.' }
    }

    if (!name) {
      return { error: 'Enter Location Name.' }
    }

    if (!/^[A-Z0-9]{2,6}$/.test(shortName)) {
      return {
        error:
          'Enter a Short Name of 2 to 6 letters or digits (for example BPS).',
      }
    }

    if (!validId(districtId) || !validId(blockId)) {
      return { error: 'Select a valid District and Block.' }
    }

    if (!validId(federationId)) {
      return { error: 'Select the Federation of this Location.' }
    }

    return {
      spsCode,
      name,
      shortName,
      districtId,
      blockId,
      startDate,
      federationId,
      remark,
    }
  }

  function handleError(error, res) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: String(error.constraint).includes('short_name')
          ? 'This Short Name is already used by another Location.'
          : 'This SPS Code already exists.',
      })
    }

    if (error.code === '23514') {
      return res.status(400).json({
        message:
          'Enter a Short Name of 2 to 6 letters or digits (for example BPS).',
      })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message: String(error.constraint).includes('federation')
          ? 'Select a Federation that belongs to the selected District and Block.'
          : 'Select a Block that belongs to the selected District.',
      })
    }

    if (error.code === '22007' || error.code === '22008') {
      return res.status(400).json({
        message: 'Enter a valid Location Start Date.',
      })
    }

    console.error('Location operation failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the Location request.',
    })
  }

  const columns = `
    id::text AS id,
    sps_code AS "spsCode",
    name,
    short_name AS "shortName",
    district_id::text AS "districtId",
    block_id::text AS "blockId",
    TO_CHAR(start_date, 'YYYY-MM-DD') AS "startDate",
    federation_id::text AS "federationId",
    remark
  `

  router.get('/', async (_req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          l.id::text AS id,
          l.sps_code AS "spsCode",
          l.name,
          l.short_name AS "shortName",
          l.district_id::text AS "districtId",
          l.block_id::text AS "blockId",
          TO_CHAR(l.start_date, 'YYYY-MM-DD') AS "startDate",
          l.federation_id::text AS "federationId",
          f.name AS "federationName",
          l.remark,
          b.name AS "blockName",
          d.name AS "districtName",
          s.name AS "stateName"
        FROM public.locations l
        JOIN public.blocks b ON b.id = l.block_id
        JOIN public.districts d ON d.id = l.district_id
        JOIN public.states s ON s.id = d.state_id
        LEFT JOIN public.federations f ON f.id = l.federation_id
        ORDER BY l.sps_code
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
        `INSERT INTO public.locations
           (sps_code, name, short_name, district_id, block_id, start_date,
            federation_id, remark)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING ${columns}`,
        [
          values.spsCode,
          values.name,
          values.shortName,
          values.districtId,
          values.blockId,
          values.startDate,
          values.federationId,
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
        message: 'Invalid Location record ID.',
      })
    }

    const values = validate(req.body)

    if (values.error) {
      return res.status(400).json({ message: values.error })
    }

    try {
      const result = await pool.query(
        `UPDATE public.locations
         SET sps_code = $1,
             name = $2,
             short_name = $3,
             district_id = $4,
             block_id = $5,
             start_date = $6,
             federation_id = $7,
             remark = $8
         WHERE id = $9
         RETURNING ${columns}`,
        [
          values.spsCode,
          values.name,
          values.shortName,
          values.districtId,
          values.blockId,
          values.startDate,
          values.federationId,
          values.remark,
          req.params.id,
        ]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'Location record not found.',
        })
      }

      res.json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  addDeleteRoute(router, pool, { table: 'public.locations', label: 'Location' })

  return router
}