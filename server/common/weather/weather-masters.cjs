const express = require('express')

// Weather Entry MASTERS: the Well Master and the Rain Gauge Master.
//
//   Who creates / changes / deletes them: the Watershed Program Admin
//   (and the Super Admin). Checked in this file, because the general
//   access rules only know "admin", not "admin of Watershed".
//   Who may read them: everybody who can open the Location (the program
//   screens use the same lists later to add a well or a station).
//
// A well or station can be HELD by one program at a time (program_id is
// filled). A held one cannot be deleted. A well or station that already
// has data (details, irrigation, readings) cannot be deleted either.
//
// Tables: wells, rain_gauges (migration 061). Mounted at
// /api/weather-masters.
module.exports = function (pool) {
  const router = express.Router()

  const maxId = 9223372036854775807n

  function validId(value) {
    return (
      typeof value === 'string' &&
      /^[1-9]\d*$/.test(value) &&
      BigInt(value) <= maxId
    )
  }

  function httpError(http, message) {
    const error = new Error(message)
    error.http = http
    return error
  }

  function handleError(error, res) {
    if (error.http) {
      return res.status(error.http).json({ message: error.message })
    }

    if (error.code === '23505') {
      const name = String(error.constraint)

      if (name === 'wells_number_unique') {
        return res.status(409).json({
          message: 'This Well Number is already used in this Location.',
        })
      }

      if (name === 'rain_gauges_code_unique') {
        return res.status(409).json({
          message: 'This Station Code is already used in this Location.',
        })
      }

      return res.status(409).json({ message: 'This record already exists.' })
    }

    if (error.code === '23514' || error.code === '22003') {
      return res
        .status(400)
        .json({ message: 'A value is outside the allowed range.' })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message: 'The Village or Participant no longer exists.',
      })
    }

    console.error('Weather Master failed. Code:', error.code)
    res.status(500).json({ message: 'Weather Master failed. Please try again.' })
  }

  // ---- who may change a master --------------------------------------

  async function requireWatershedAdmin(req, res, next) {
    try {
      const user = req.user

      if (user.roleCode === 'SUPER_ADMIN') return next()

      if (user.roleCode !== 'PROGRAM_ADMIN') {
        return res.status(403).json({
          message: 'Only the Watershed Program Admin can change this master.',
        })
      }

      const result = await pool.query(
        `SELECT 1
         FROM public.user_programs up
         JOIN public.programs p ON p.id = up.program_id
         WHERE up.user_id = $1 AND p.code = 'WS'
         LIMIT 1`,
        [user.id]
      )

      if (result.rows.length === 0) {
        return res.status(403).json({
          message: 'Only the Watershed Program Admin can change this master.',
        })
      }

      next()
    } catch (error) {
      handleError(error, res)
    }
  }

  // Reading is open; every change goes through the check above.
  router.use((req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') return next()

    return requireWatershedAdmin(req, res, next)
  })

  // A Program Admin works only on Locations that run Watershed.
  async function checkAdminLocation(req, locationId) {
    if (req.user.roleCode === 'SUPER_ADMIN') return

    const result = await pool.query(
      `SELECT 1
       FROM public.location_programs lp
       JOIN public.programs p ON p.id = lp.program_id
       WHERE lp.location_id = $1 AND p.code = 'WS'
       LIMIT 1`,
      [locationId]
    )

    if (result.rows.length === 0) {
      throw httpError(403, 'This Location does not run the Watershed program.')
    }
  }

  // ---- small helpers -------------------------------------------------

  // A person working at one Location sees that Location only.
  function listLocation(req) {
    if (req.user.levelCode === 'LOCATION') return String(req.user.locationId)

    const asked = String(req.query.locationId ?? '')

    if (asked === '') return ''
    if (!validId(asked)) throw httpError(400, 'Invalid Location.')

    return asked
  }

  function idOf(req) {
    if (!validId(req.params.id)) throw httpError(400, 'Invalid record.')

    return req.params.id
  }

  function text(value, label, { required = false, max = 200 } = {}) {
    const clean = typeof value === 'string' ? value.trim() : ''

    if (required && clean === '') throw httpError(400, `Enter ${label}.`)
    if (clean.length > max) {
      throw httpError(400, `${label} is too long (most ${max} letters).`)
    }

    return clean
  }

  function idValue(value, label) {
    if (!validId(String(value ?? ''))) throw httpError(400, `Choose ${label}.`)

    return String(value)
  }

  function decimal(value, label, min, max) {
    if (value === '' || value === null || value === undefined) return null

    const number = Number(value)

    if (!Number.isFinite(number) || number < min || number > max) {
      throw httpError(400, `${label} must be between ${min} and ${max}.`)
    }

    return number
  }

  function todayText() {
    const now = new Date()
    const pad = (n) => String(n).padStart(2, '0')

    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  }

  function validDate(textValue) {
    if (typeof textValue !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(textValue)) {
      return false
    }

    const date = new Date(`${textValue}T00:00:00Z`)

    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === textValue
    )
  }

  function pastDate(value, label) {
    if (value === '' || value === null || value === undefined) return null

    const date = String(value).trim()

    if (!validDate(date)) throw httpError(400, `Enter a real ${label}.`)
    if (Number(date.slice(0, 4)) < 1990) {
      throw httpError(400, `The ${label} cannot be before 1990.`)
    }
    if (date > todayText()) {
      throw httpError(400, `The ${label} cannot be in the future.`)
    }

    return date
  }

  // The Village must belong to the chosen Location.
  async function checkVillage(client, villageId, locationId) {
    const found = await client.query(
      'SELECT 1 FROM public.villages WHERE id = $1 AND location_id = $2',
      [villageId, locationId]
    )

    if (found.rows.length === 0) {
      throw httpError(400, 'This Village does not belong to the chosen Location.')
    }
  }

  // The Participant must belong to the chosen Location.
  async function checkMember(client, memberId, locationId) {
    const found = await client.query(
      `SELECT name FROM public.members WHERE id = $1 AND location_id = $2`,
      [memberId, locationId]
    )

    if (found.rows.length === 0) {
      throw httpError(
        400,
        'This Participant does not belong to the chosen Location.'
      )
    }

    return found.rows[0].name
  }

  // ---- lists for the dropdowns ----------------------------------------

  // Locations the signed-in person can make a well or station for: the
  // Locations that run Watershed (the Super Admin sees every Location).
  router.get('/locations', async (req, res) => {
    try {
      const everyLocation = req.user.roleCode === 'SUPER_ADMIN'
      const result = await pool.query(
        `SELECT l.id::text AS id, l.sps_code AS "spsCode", l.name
         FROM public.locations l
         WHERE $1::boolean OR EXISTS (
           SELECT 1
           FROM public.location_programs lp
           JOIN public.programs p ON p.id = lp.program_id
           WHERE lp.location_id = l.id AND p.code = 'WS'
         )
         ORDER BY l.name`,
        [everyLocation]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  router.get('/villages', async (req, res) => {
    try {
      const locationId = listLocation(req)

      if (locationId === '') throw httpError(400, 'Choose a Location.')

      const result = await pool.query(
        `SELECT v.id::text AS id, v.name, p.name AS "panchayatName"
         FROM public.villages v
         JOIN public.panchayats p ON p.id = v.panchayat_id
         WHERE v.location_id = $1
         ORDER BY v.name`,
        [locationId]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  // The Participants of a Location (search window for Owner / Farmer).
  router.get('/members', async (req, res) => {
    try {
      const locationId = listLocation(req)

      if (locationId === '') throw httpError(400, 'Choose a Location.')

      const q = String(req.query.q ?? '').trim()

      if (q.length < 2) return res.json([])

      const result = await pool.query(
        `SELECT m.id::text AS id, m.name,
                m.father_husband_name AS "fatherName",
                v.name AS "villageName"
         FROM public.members m
         JOIN public.households h ON h.id = m.household_id
         LEFT JOIN public.villages v ON v.id = h.village_id
         WHERE m.location_id = $1
           AND (m.name ILIKE $2 OR m.father_husband_name ILIKE $2)
         ORDER BY m.name
         LIMIT 30`,
        [locationId, `%${q.replace(/[%_\\]/g, '\\$&')}%`]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  // ======================= WELL MASTER ==================================

  const wellSql = `
    SELECT w.id::text AS id,
           w.well_code AS "wellCode",
           w.location_id::text AS "locationId",
           l.name AS "locationName",
           l.sps_code AS "locationSpsCode",
           w.village_id::text AS "villageId",
           v.name AS "villageName",
           p.name AS "panchayatName",
           w.well_number AS "wellNumber",
           w.ownership,
           w.owner_name AS "ownerName",
           w.owner_member_id::text AS "ownerMemberId",
           w.main_use AS "mainUse",
           w.remarks,
           pr.code AS "heldBy"
    FROM public.wells w
    JOIN public.locations l ON l.id = w.location_id
    JOIN public.villages v ON v.id = w.village_id
    JOIN public.panchayats p ON p.id = v.panchayat_id
    LEFT JOIN public.programs pr ON pr.id = w.program_id`

  async function readWell(client, id) {
    const result = await client.query(`${wellSql} WHERE w.id = $1`, [id])

    return result.rows[0]
  }

  router.get('/wells', async (req, res) => {
    try {
      const locationId = listLocation(req)
      const result = await pool.query(
        `${wellSql}
         WHERE ($1 = '' OR w.location_id = NULLIF($1, '')::bigint)
         ORDER BY l.name, v.name, w.well_number`,
        [locationId]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  async function wellValues(client, body, locationId) {
    const villageId = idValue(body?.villageId, 'a Village')
    const wellNumber = text(body?.wellNumber, 'Well Number', {
      required: true,
      max: 40,
    })
    const ownership = String(body?.ownership ?? '')
    const mainUse = String(body?.mainUse ?? '')

    if (!['Public', 'Community', 'Private'].includes(ownership)) {
      throw httpError(400, 'Choose the Ownership: Public, Community or Private.')
    }

    if (!['Agriculture', 'Drinking', 'Others'].includes(mainUse)) {
      throw httpError(400, 'Choose the Well Main Use.')
    }

    await checkVillage(client, villageId, locationId)

    let ownerName = ''
    let ownerMemberId = null

    if (ownership === 'Private') {
      ownerMemberId = idValue(body?.ownerMemberId, 'the Owner from the Participants')
      ownerName = await checkMember(client, ownerMemberId, locationId)
    } else {
      ownerName = text(body?.ownerName, 'Owner Name', {
        required: true,
        max: 120,
      })
    }

    return {
      villageId,
      wellNumber,
      ownership,
      ownerName,
      ownerMemberId,
      mainUse,
      remarks: text(body?.remarks, 'Remarks', { max: 500 }),
    }
  }

  router.post('/wells', async (req, res) => {
    const client = await pool.connect()

    try {
      const locationId = idValue(req.body?.locationId, 'a Location')
      await checkAdminLocation(req, locationId)
      const values = await wellValues(client, req.body, locationId)
      const inserted = await client.query(
        `INSERT INTO public.wells
           (location_id, village_id, well_number, ownership, owner_name,
            owner_member_id, main_use, remarks, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          locationId,
          values.villageId,
          values.wellNumber,
          values.ownership,
          values.ownerName,
          values.ownerMemberId,
          values.mainUse,
          values.remarks,
          req.user.id,
        ]
      )

      res.status(201).json(await readWell(client, inserted.rows[0].id))
    } catch (error) {
      handleError(error, res)
    } finally {
      client.release()
    }
  })

  router.put('/wells/:id', async (req, res) => {
    const client = await pool.connect()

    try {
      const id = idOf(req)
      const current = await client.query(
        'SELECT location_id::text AS "locationId" FROM public.wells WHERE id = $1',
        [id]
      )

      if (current.rows.length === 0) throw httpError(404, 'Well not found.')

      // The Location of a saved well never changes.
      const locationId = current.rows[0].locationId
      await checkAdminLocation(req, locationId)
      const values = await wellValues(client, req.body, locationId)

      await client.query(
        `UPDATE public.wells
         SET village_id = $2, well_number = $3, ownership = $4,
             owner_name = $5, owner_member_id = $6, main_use = $7,
             remarks = $8, updated_at = now()
         WHERE id = $1`,
        [
          id,
          values.villageId,
          values.wellNumber,
          values.ownership,
          values.ownerName,
          values.ownerMemberId,
          values.mainUse,
          values.remarks,
        ]
      )

      res.json(await readWell(client, id))
    } catch (error) {
      handleError(error, res)
    } finally {
      client.release()
    }
  })

  router.delete('/wells/:id', async (req, res) => {
    try {
      const id = idOf(req)
      const found = await pool.query(
        `SELECT w.program_id, w.location_id::text AS "locationId",
                EXISTS (SELECT 1 FROM public.well_details d WHERE d.well_id = w.id)
             OR EXISTS (SELECT 1 FROM public.well_irrigation i WHERE i.well_id = w.id)
             OR EXISTS (SELECT 1 FROM public.well_readings r WHERE r.well_id = w.id)
                AS "hasData"
         FROM public.wells w WHERE w.id = $1`,
        [id]
      )

      if (found.rows.length === 0) throw httpError(404, 'Well not found.')

      await checkAdminLocation(req, found.rows[0].locationId)

      if (found.rows[0].program_id !== null) {
        throw httpError(
          409,
          'This well is held by a program. The program must Deselect it first.'
        )
      }

      if (found.rows[0].hasData) {
        throw httpError(
          409,
          'This well already has data. A well with data cannot be deleted.'
        )
      }

      await pool.query('DELETE FROM public.wells WHERE id = $1', [id])
      res.json({ message: 'Well deleted.' })
    } catch (error) {
      handleError(error, res)
    }
  })

  // ===================== RAIN GAUGE MASTER ===============================

  const stationSql = `
    SELECT g.id::text AS id,
           g.station_id AS "stationId",
           g.location_id::text AS "locationId",
           l.name AS "locationName",
           l.sps_code AS "locationSpsCode",
           g.village_id::text AS "villageId",
           v.name AS "villageName",
           p.name AS "panchayatName",
           g.station_code AS "stationCode",
           g.farmer_member_id::text AS "farmerMemberId",
           m.name AS "farmerName",
           trim_scale(g.latitude)::text AS latitude,
           trim_scale(g.longitude)::text AS longitude,
           trim_scale(g.elevation_m)::text AS "elevationM",
           to_char(g.installed_on, 'YYYY-MM-DD') AS "installedOn",
           g.remarks,
           pr.code AS "heldBy"
    FROM public.rain_gauges g
    JOIN public.locations l ON l.id = g.location_id
    JOIN public.villages v ON v.id = g.village_id
    JOIN public.panchayats p ON p.id = v.panchayat_id
    JOIN public.members m ON m.id = g.farmer_member_id
    LEFT JOIN public.programs pr ON pr.id = g.program_id`

  async function readStation(client, id) {
    const result = await client.query(`${stationSql} WHERE g.id = $1`, [id])

    return result.rows[0]
  }

  router.get('/rain-gauges', async (req, res) => {
    try {
      const locationId = listLocation(req)
      const result = await pool.query(
        `${stationSql}
         WHERE ($1 = '' OR g.location_id = NULLIF($1, '')::bigint)
         ORDER BY l.name, v.name, g.station_code`,
        [locationId]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  async function stationValues(client, body, locationId) {
    const villageId = idValue(body?.villageId, 'a Village')
    const stationCode = text(body?.stationCode, 'Station Code', {
      required: true,
      max: 40,
    })
    const farmerMemberId = idValue(body?.farmerMemberId, 'the Farmer from the Participants')

    await checkVillage(client, villageId, locationId)
    await checkMember(client, farmerMemberId, locationId)

    return {
      villageId,
      stationCode,
      farmerMemberId,
      latitude: decimal(body?.latitude, 'Latitude', -90, 90),
      longitude: decimal(body?.longitude, 'Longitude', -180, 180),
      elevationM: decimal(body?.elevationM, 'Elevation', -1000, 9000),
      installedOn: pastDate(body?.installedOn, 'Date of installation'),
      remarks: text(body?.remarks, 'Remarks', { max: 500 }),
    }
  }

  router.post('/rain-gauges', async (req, res) => {
    const client = await pool.connect()

    try {
      const locationId = idValue(req.body?.locationId, 'a Location')
      await checkAdminLocation(req, locationId)
      const values = await stationValues(client, req.body, locationId)
      const inserted = await client.query(
        `INSERT INTO public.rain_gauges
           (location_id, village_id, station_code, farmer_member_id,
            latitude, longitude, elevation_m, installed_on, remarks, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id`,
        [
          locationId,
          values.villageId,
          values.stationCode,
          values.farmerMemberId,
          values.latitude,
          values.longitude,
          values.elevationM,
          values.installedOn,
          values.remarks,
          req.user.id,
        ]
      )

      res.status(201).json(await readStation(client, inserted.rows[0].id))
    } catch (error) {
      handleError(error, res)
    } finally {
      client.release()
    }
  })

  router.put('/rain-gauges/:id', async (req, res) => {
    const client = await pool.connect()

    try {
      const id = idOf(req)
      const current = await client.query(
        'SELECT location_id::text AS "locationId" FROM public.rain_gauges WHERE id = $1',
        [id]
      )

      if (current.rows.length === 0) throw httpError(404, 'Station not found.')

      // The Location of a saved station never changes.
      const locationId = current.rows[0].locationId
      await checkAdminLocation(req, locationId)
      const values = await stationValues(client, req.body, locationId)

      await client.query(
        `UPDATE public.rain_gauges
         SET village_id = $2, station_code = $3, farmer_member_id = $4,
             latitude = $5, longitude = $6, elevation_m = $7,
             installed_on = $8, remarks = $9, updated_at = now()
         WHERE id = $1`,
        [
          id,
          values.villageId,
          values.stationCode,
          values.farmerMemberId,
          values.latitude,
          values.longitude,
          values.elevationM,
          values.installedOn,
          values.remarks,
        ]
      )

      res.json(await readStation(client, id))
    } catch (error) {
      handleError(error, res)
    } finally {
      client.release()
    }
  })

  router.delete('/rain-gauges/:id', async (req, res) => {
    try {
      const id = idOf(req)
      const found = await pool.query(
        `SELECT g.program_id, g.location_id::text AS "locationId",
                EXISTS (SELECT 1 FROM public.rain_readings r WHERE r.rain_gauge_id = g.id)
                  AS "hasData"
         FROM public.rain_gauges g WHERE g.id = $1`,
        [id]
      )

      if (found.rows.length === 0) throw httpError(404, 'Station not found.')

      await checkAdminLocation(req, found.rows[0].locationId)

      if (found.rows[0].program_id !== null) {
        throw httpError(
          409,
          'This station is held by a program. The program must Deselect it first.'
        )
      }

      if (found.rows[0].hasData) {
        throw httpError(
          409,
          'This station already has readings. A station with data cannot be deleted.'
        )
      }

      await pool.query('DELETE FROM public.rain_gauges WHERE id = $1', [id])
      res.json({ message: 'Station deleted.' })
    } catch (error) {
      handleError(error, res)
    }
  })

  return router
}
