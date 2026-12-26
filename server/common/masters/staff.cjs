
const express = require('express')
const addDeleteRoute = require('./delete-route.cjs')

module.exports = function createStaffRouter(pool) {
  const router = express.Router()

  function validRecordId(value) {
    return (
      typeof value === 'string' &&
      /^[1-9]\d*$/.test(value) &&
      BigInt(value) <= 9223372036854775807n
    )
  }

  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false
    }

    if (value.startsWith('0000-')) return false

    const date = new Date(`${value}T00:00:00Z`)
    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    )
  }

  function validate(body) {
    const staffName =
      typeof body?.staffName === 'string' ? body.staffName.trim() : ''

    const locationId =
      typeof body?.locationId === 'string' ? body.locationId.trim() : ''

    const dateOfJoining = body?.dateOfJoining

    const designation =
      typeof body?.designation === 'string' ? body.designation.trim() : ''

    const qualification =
      typeof body?.qualification === 'string' ? body.qualification.trim() : ''

    const email =
      typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''

    const status =
      body?.status === undefined || body?.status === null || body?.status === ''
        ? 'Active'
        : body.status

    const remarks =
      typeof body?.remarks === 'string' ? body.remarks.trim() : ''

    if (!staffName) return { error: 'Enter Staff Name.' }
    if (!validRecordId(locationId)) {
      return { error: 'Select a valid Location.' }
    }
    if (!validDate(dateOfJoining)) {
      return { error: 'Enter a valid Date of Joining.' }
    }
    if (!designation) return { error: 'Enter Designation / Post.' }
    if (!email) return { error: 'Enter Email (it will be the login ID).' }
    if (
      email.length > 254 ||
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
    ) {
      return { error: 'Enter a valid Email, for example name@example.org.' }
    }
    if (status !== 'Active' && status !== 'Inactive') {
      return { error: 'Select a valid Staff Status.' }
    }

    return {
      staffName,
      locationId,
      dateOfJoining,
      designation,
      email,
      qualification,
      status,
      remarks,
    }
  }

  function handleError(error, res) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'This Email is already used by another Staff record.',
      })
    }

    if (error.code === '23514') {
      return res.status(400).json({
        message: 'Enter a valid Email, for example name@example.org.',
      })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message: 'Select a valid Location.',
      })
    }

    if (error.code === '22007' || error.code === '22008' || error.code === '22009') {
      return res.status(400).json({
        message: 'Enter a valid Date of Joining.',
      })
    }

    console.error('Staff operation failed. Code:', error.code)
    return res.status(500).json({
      message: 'Unable to complete the Staff request. Please try again.',
    })
  }

  const columns = `
    s.id::text AS id,
    s.staff_code AS "staffCode",
    s.staff_name AS "staffName",
    s.location_id::text AS "locationId",
    s.location_sps_code AS "locationSpsCode",
    l.name AS "locationName",
    TO_CHAR(s.date_of_joining, 'YYYY-MM-DD') AS "dateOfJoining",
    s.designation,
    s.email,
    s.qualification,
    s.status,
    s.remarks,
    s.created_at AS "createdAt",
    s.updated_at AS "updatedAt"
  `

  router.get('/', async (req, res) => {
    const status = req.query.status

    if (status !== undefined && status !== 'Active' && status !== 'Inactive') {
      return res.status(400).json({
        message: 'Status filter must be Active or Inactive.',
      })
    }

    try {
      const values = []
      let where = ''

      if (status) {
        values.push(status)
        where = 'WHERE s.status = $1'
      }

      const result = await pool.query(
        `SELECT ${columns}
         FROM public.staff s
         JOIN public.locations l ON l.id = s.location_id
         ${where}
         ORDER BY s.staff_code`,
        values
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  router.get('/:id', async (req, res) => {
    if (!validRecordId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Staff record ID.' })
    }

    try {
      const result = await pool.query(
        `SELECT ${columns}
         FROM public.staff s
         JOIN public.locations l ON l.id = s.location_id
         WHERE s.id = $1`,
        [req.params.id]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({ message: 'Staff record not found.' })
      }

      res.json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  router.post('/', async (req, res) => {
    const values = validate(req.body)
    if (values.error) return res.status(400).json({ message: values.error })

    try {
      const result = await pool.query(
        `INSERT INTO public.staff
           (staff_name, location_id, location_sps_code,
            date_of_joining, designation, qualification, status, remarks,
            email)
         SELECT $1, l.id, l.sps_code, $3, $4, $5, $6, $7, $8
         FROM public.locations l
         WHERE l.id = $2
         RETURNING id::text AS id`,
        [
          values.staffName,
          values.locationId,
          values.dateOfJoining,
          values.designation,
          values.qualification,
          values.status,
          values.remarks,
          values.email,
        ]
      )

      if (result.rows.length === 0) {
        return res.status(400).json({
          message: 'Selected Location does not exist.',
        })
      }

      const staffResult = await pool.query(
        `SELECT ${columns}
         FROM public.staff s
         JOIN public.locations l ON l.id = s.location_id
         WHERE s.id = $1`,
        [result.rows[0].id]
      )

      res.status(201).json(staffResult.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  router.put('/:id', async (req, res) => {
    if (!validRecordId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Staff record ID.' })
    }

    const values = validate(req.body)
    if (values.error) return res.status(400).json({ message: values.error })

    try {
      const result = await pool.query(
        `UPDATE public.staff AS s
         SET staff_name = $1,
             location_id = l.id,
             location_sps_code = l.sps_code,
             date_of_joining = $3,
             designation = $4,
             qualification = $5,
             status = $6,
             remarks = $7,
             email = $9,
             updated_at = NOW()
         FROM public.locations AS l
         WHERE s.id = $8
           AND l.id = $2
         RETURNING s.id::text AS id`,
        [
          values.staffName,
          values.locationId,
          values.dateOfJoining,
          values.designation,
          values.qualification,
          values.status,
          values.remarks,
          req.params.id,
          values.email,
        ]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'Staff record or selected Location not found.',
        })
      }

      const staffResult = await pool.query(
        `SELECT ${columns}
         FROM public.staff s
         JOIN public.locations l ON l.id = s.location_id
         WHERE s.id = $1`,
        [req.params.id]
      )

      res.json(staffResult.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  addDeleteRoute(router, pool, { table: 'public.staff', label: 'Staff' })

  return router
}
