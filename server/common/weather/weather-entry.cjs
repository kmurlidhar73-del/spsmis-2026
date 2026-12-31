const express = require('express')

// Weather Entry, PROGRAM SIDE: the wells and the Rain Gauge stations a
// program team works with.
//
//   The Well Master (Admin) creates wells. A program team ADDS a free well
//   of its Location to its own list ("Add Well" = the program holds it)
//   and can DESELECT it again (releases it; nothing is deleted, so the
//   next program that adds the well sees all the earlier data).
//
//   Who may do what (Authority matrix mock, 30 Dec):
//     Add Well / Deselect ..... Program Officer, Data Entry, Program Admin,
//                               Super Admin (Super Admin can do all that a
//                               Program Admin can do). Same for stations.
//     Fill / change the tabs .. Program Officer, Data Entry
//     Delete an Irrigation row or a Reading ... Program Officer, Data Entry
//     View .................... everybody who can open the Location, but
//                               the data of a well is visible only to the
//                               program that holds it now.
//
// Every row keeps the program (program_id) and the person (entered_by,
// updated_by). Mounted at /api/weather. The program is named by
// programCode (query or body), for example WS = Watershed.
module.exports = function (pool) {
  const router = express.Router()

  const maxId = 9223372036854775807n
  const EDITORS = ['PROGRAM_OFFICER', 'DATA_ENTRY']
  const HOLDERS = ['PROGRAM_OFFICER', 'DATA_ENTRY', 'PROGRAM_ADMIN', 'SUPER_ADMIN']
  const SEASONS = ['Kharif', 'Rabi', 'Summer']
  const METHODS = ['Flood', 'Drip', 'Sprinkler']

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
      return res.status(409).json({
        message: 'This date already has an entry. Select it from the list to edit.',
      })
    }

    if (error.code === '23514' || error.code === '22003') {
      return res
        .status(400)
        .json({ message: 'A value is outside the allowed range.' })
    }

    console.error('Weather Entry failed. Code:', error.code)
    res.status(500).json({ message: 'Weather Entry failed. Please try again.' })
  }

  function wrap(handler) {
    return async (req, res) => {
      try {
        await handler(req, res)
      } catch (error) {
        handleError(error, res)
      }
    }
  }

  // ---- who and where --------------------------------------------------

  function need(req, roles, message) {
    if (!roles.includes(req.user.roleCode)) throw httpError(403, message)
  }

  const noEdit = 'Only the Program Officer and Data Entry can fill or change this.'

  // The program named in the request, checked against the person and the
  // Location. Returns { id, code }.
  async function programFor(req, locationId) {
    const raw = String(req.query.programCode || req.body?.programCode || '')

    if (!/^[A-Z]{1,8}$/.test(raw)) {
      throw httpError(400, 'The program is not named.')
    }

    const found = await pool.query(
      'SELECT id::text AS id, code FROM public.programs WHERE code = $1',
      [raw]
    )

    if (found.rows.length === 0) throw httpError(400, 'Unknown program.')

    const program = found.rows[0]
    const user = req.user
    const seesAll =
      user.roleCode === 'SUPER_ADMIN' ||
      user.roleCode === 'COMPETENT_AUTHORITY'

    if (!seesAll && user.levelCode !== 'GUEST') {
      const mine = await pool.query(
        'SELECT 1 FROM public.user_programs WHERE user_id = $1 AND program_id = $2',
        [user.id, program.id]
      )

      if (mine.rows.length === 0) {
        throw httpError(403, 'You do not have access to this Program.')
      }
    }

    const runs = await pool.query(
      'SELECT 1 FROM public.location_programs WHERE location_id = $1 AND program_id = $2',
      [locationId, program.id]
    )

    if (runs.rows.length === 0) {
      throw httpError(403, 'This Location does not run this Program.')
    }

    return program
  }

  async function checkLocation(req, locationId) {
    const user = req.user

    if (user.levelCode === 'LOCATION') {
      if (String(user.locationId) !== String(locationId)) {
        throw httpError(403, 'This is not your Location.')
      }
    } else if (user.levelCode === 'GUEST') {
      const result = await pool.query(
        'SELECT 1 FROM public.user_locations WHERE user_id = $1 AND location_id = $2',
        [user.id, locationId]
      )

      if (result.rows.length === 0) {
        throw httpError(403, 'This Location is not open to you.')
      }
    }
  }

  // The Location of a list request.
  async function listContext(req) {
    const locationId = String(req.query.locationId || '')

    if (!validId(locationId)) throw httpError(400, 'Choose a Location.')

    await checkLocation(req, locationId)

    return { locationId, program: await programFor(req, locationId) }
  }

  // A well by id; its data may be used only by the program that holds it.
  async function loadWell(req, held) {
    const id = req.params.id

    if (!validId(id)) throw httpError(404, 'Well not found.')

    const result = await pool.query(
      `SELECT w.id::text AS id, w.well_code, w.well_number, w.ownership,
              w.owner_name, w.main_use, w.remarks, w.location_id::text AS location_id,
              w.program_id::text AS program_id,
              v.name AS village_name, pc.name AS panchayat_name
       FROM public.wells w
       JOIN public.villages v ON v.id = w.village_id
       LEFT JOIN public.panchayats pc ON pc.id = v.panchayat_id
       WHERE w.id = $1`,
      [id]
    )

    if (result.rows.length === 0) throw httpError(404, 'Well not found.')

    const well = result.rows[0]

    await checkLocation(req, well.location_id)

    const program = await programFor(req, well.location_id)

    if (held && well.program_id !== program.id) {
      throw httpError(
        409,
        'This well is not in the list of your program (it may have been deselected).'
      )
    }

    return { well, program }
  }

  // ---- value checks ---------------------------------------------------

  function todayIso() {
    return new Date().toLocaleDateString('en-CA')
  }

  function dateValue(value, label) {
    const text = String(value ?? '')

    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      throw httpError(400, `${label}: enter a real date.`)
    }

    const date = new Date(`${text}T00:00:00Z`)

    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) {
      throw httpError(400, `${label}: enter a real date.`)
    }

    if (text < '1990-01-01') {
      throw httpError(400, `${label} cannot be before 1990.`)
    }

    if (text > todayIso()) {
      throw httpError(400, `${label} cannot be in the future.`)
    }

    return text
  }

  // Blank gives null. Otherwise a number inside min and max.
  function numberValue(value, label, min, max) {
    if (value === null || value === undefined || String(value).trim() === '') {
      return null
    }

    const number = Number(value)

    if (!Number.isFinite(number)) {
      throw httpError(400, `${label}: enter a number.`)
    }

    if (min !== undefined && number < min) {
      throw httpError(400, `${label} cannot be less than ${min}.`)
    }

    if (max !== undefined && number > max) {
      throw httpError(400, `${label} cannot be more than ${max}.`)
    }

    return number
  }

  function wholeValue(value, label, min, max) {
    const number = numberValue(value, label, min, max)

    if (number !== null && !Number.isInteger(number)) {
      throw httpError(400, `${label}: enter a whole number.`)
    }

    return number
  }

  function requiredNumber(value, label, min, max) {
    const number = numberValue(value, label, min, max)

    if (number === null) throw httpError(400, `${label} is required.`)

    return number
  }

  function textValue(value, label, max, required) {
    const text = String(value ?? '').trim()

    if (required && text === '') throw httpError(400, `${label} is required.`)

    if (text.length > max) {
      throw httpError(400, `${label} is too long (most ${max} letters).`)
    }

    return text
  }

  function pick(value, allowed, label) {
    if (!allowed.includes(value)) {
      throw httpError(400, `${label}: choose one of ${allowed.join(', ')}.`)
    }

    return value
  }

  function round2(value) {
    return Math.round(value * 100) / 100
  }

  // numeric columns come from pg as strings
  function num(value) {
    return value === null || value === undefined ? null : Number(value)
  }

  // ---- the program's list of wells -----------------------------------

  router.get(
    '/wells',
    wrap(async (req, res) => {
      const { locationId, program } = await listContext(req)

      const result = await pool.query(
        `SELECT w.id::text AS id, w.well_code, w.well_number, w.owner_name,
                v.name AS village_name,
                d.elevation_m,
                last.reading_date::text AS last_date,
                last.water_level_m
         FROM public.wells w
         JOIN public.villages v ON v.id = w.village_id
         LEFT JOIN public.well_details d ON d.well_id = w.id
         LEFT JOIN LATERAL (
           SELECT reading_date, water_level_m
           FROM public.well_readings r
           WHERE r.well_id = w.id
           ORDER BY reading_date DESC
           LIMIT 1
         ) last ON TRUE
         WHERE w.location_id = $1 AND w.program_id = $2
         ORDER BY w.well_number`,
        [locationId, program.id]
      )

      res.json(
        result.rows.map((row) => {
          const level = num(row.water_level_m)
          const elevation = num(row.elevation_m)

          return {
            id: row.id,
            wellCode: row.well_code,
            wellNumber: row.well_number,
            villageName: row.village_name,
            ownerName: row.owner_name,
            lastReadingDate: row.last_date,
            waterLevel: level,
            wlElevation:
              level !== null && elevation !== null
                ? round2(elevation - level)
                : null,
          }
        })
      )
    })
  )

  // Wells of the Location that no program holds (the "Add Well" window).
  router.get(
    '/wells/free',
    wrap(async (req, res) => {
      const { locationId } = await listContext(req)

      const result = await pool.query(
        `SELECT w.id::text AS id, w.well_code, w.well_number, w.ownership,
                w.owner_name, v.name AS village_name
         FROM public.wells w
         JOIN public.villages v ON v.id = w.village_id
         WHERE w.location_id = $1 AND w.program_id IS NULL
         ORDER BY w.well_number`,
        [locationId]
      )

      res.json(
        result.rows.map((row) => ({
          id: row.id,
          wellCode: row.well_code,
          wellNumber: row.well_number,
          ownership: row.ownership,
          ownerName: row.owner_name,
          villageName: row.village_name,
        }))
      )
    })
  )

  router.post(
    '/wells/hold',
    wrap(async (req, res) => {
      need(req, HOLDERS, 'Your role cannot add a well to the list.')

      const locationId = String(req.body?.locationId || '')
      const wellId = String(req.body?.wellId || '')

      if (!validId(locationId) || !validId(wellId)) {
        throw httpError(400, 'Choose a well.')
      }

      await checkLocation(req, locationId)

      const program = await programFor(req, locationId)

      const result = await pool.query(
        `UPDATE public.wells
         SET program_id = $1, updated_at = now()
         WHERE id = $2 AND location_id = $3 AND program_id IS NULL
         RETURNING id`,
        [program.id, wellId, locationId]
      )

      if (result.rows.length === 0) {
        throw httpError(
          409,
          'This well is no longer free (another program may hold it now).'
        )
      }

      res.status(201).json({ message: 'The well is added to your list.' })
    })
  )

  router.post(
    '/wells/:id/deselect',
    wrap(async (req, res) => {
      need(req, HOLDERS, 'Your role cannot deselect a well.')

      const { well, program } = await loadWell(req, true)

      await pool.query(
        `UPDATE public.wells SET program_id = NULL, updated_at = now()
         WHERE id = $1 AND program_id = $2`,
        [well.id, program.id]
      )

      res.json({
        message:
          'The well is released. Its data stays saved for the next program.',
      })
    })
  )

  // ---- one well: header + Basic Details + Water Quality --------------

  function detailsJson(row) {
    const empty = !row

    const get = (key) => (empty ? null : num(row[key]))

    return {
      latitude: get('latitude'),
      longitude: get('longitude'),
      elevation: get('elevation_m'),
      depth: get('depth_m'),
      diameter: get('diameter_m'),
      casingLength: get('casing_length_m'),
      dugYear: empty ? null : row.dug_year,
      preMonsoon: get('pre_monsoon_level_m'),
      postMonsoon: get('post_monsoon_level_m'),
      staticLevel: get('static_water_level_m'),
      inflowDirection: empty ? '' : row.inflow_direction,
      inflowDepth: get('inflow_depth_m'),
      pumpCapacity: get('pump_capacity'),
      landIrrigated: get('land_irrigated_ha'),
      reDeepened: empty ? null : row.re_deepened,
      reDeepenedYear: empty ? null : row.re_deepened_year,
      reDeepenedHow: empty ? '' : row.re_deepened_how,
      horizontalBore: empty ? null : row.horizontal_bore,
      horizontalBoreCount: empty ? null : row.horizontal_bore_count,
      horizontalBoreLength: get('horizontal_bore_length_m'),
      temperature: get('temperature'),
      ph: get('ph'),
      salinity: get('salinity'),
      tds: get('tds'),
      ec: get('ec'),
    }
  }

  router.get(
    '/wells/:id',
    wrap(async (req, res) => {
      const { well, program } = await loadWell(req, true)

      const details = await pool.query(
        'SELECT * FROM public.well_details WHERE well_id = $1',
        [well.id]
      )

      res.json({
        well: {
          id: well.id,
          wellCode: well.well_code,
          wellNumber: well.well_number,
          villageName: well.village_name,
          panchayatName: well.panchayat_name || '',
          ownership: well.ownership,
          ownerName: well.owner_name,
          mainUse: well.main_use,
          remarks: well.remarks,
          programCode: program.code,
        },
        details: detailsJson(details.rows[0]),
      })
    })
  )

  router.put(
    '/wells/:id/details',
    wrap(async (req, res) => {
      need(req, EDITORS, noEdit)

      const { well, program } = await loadWell(req, true)
      const body = req.body || {}
      const year = new Date().getFullYear()

      await pool.query(
        `INSERT INTO public.well_details (well_id, program_id, entered_by, updated_by)
         VALUES ($1, $2, $3, $3)
         ON CONFLICT (well_id) DO NOTHING`,
        [well.id, program.id, req.user.id]
      )

      if (body.section === 'basic') {
        const reDeepened = body.reDeepened || null
        const bore = body.horizontalBore || null

        if (reDeepened !== null) pick(reDeepened, ['Y', 'N'], 'Re-deepening')
        if (bore !== null) pick(bore, ['Y', 'N'], 'Horizontal bore')

        const reYear = wholeValue(body.reDeepenedYear, 'Re-deepening year', 1800, year)
        const reHow = textValue(body.reDeepenedHow, 'How it was re-deepened', 300)
        const boreCount = wholeValue(body.horizontalBoreCount, 'Number of horizontal bores', 0, 1000)
        const boreLength = numberValue(body.horizontalBoreLength, 'Length of horizontal bore', 0, 100000)

        if (reDeepened === 'Y' && (reYear === null || reHow === '')) {
          throw httpError(
            400,
            'Re-deepening: enter the year and how it was re-deepened.'
          )
        }

        if (bore === 'Y' && (boreCount === null || boreLength === null)) {
          throw httpError(
            400,
            'Horizontal bore: enter the number and the length.'
          )
        }

        await pool.query(
          `UPDATE public.well_details SET
             latitude = $2, longitude = $3, elevation_m = $4,
             depth_m = $5, diameter_m = $6, casing_length_m = $7, dug_year = $8,
             pre_monsoon_level_m = $9, post_monsoon_level_m = $10,
             static_water_level_m = $11, inflow_direction = $12,
             inflow_depth_m = $13, pump_capacity = $14, land_irrigated_ha = $15,
             re_deepened = $16, re_deepened_year = $17, re_deepened_how = $18,
             horizontal_bore = $19, horizontal_bore_count = $20,
             horizontal_bore_length_m = $21,
             updated_by = $22, updated_at = now()
           WHERE well_id = $1`,
          [
            well.id,
            numberValue(body.latitude, 'Latitude', -90, 90),
            numberValue(body.longitude, 'Longitude', -180, 180),
            numberValue(body.elevation, 'Well Elevation', -1000, 10000),
            numberValue(body.depth, 'Depth', 0, 10000),
            numberValue(body.diameter, 'Diameter', 0, 1000),
            numberValue(body.casingLength, 'Depth / length of casing', 0, 10000),
            wholeValue(body.dugYear, 'Year the well was dug', 1800, year),
            numberValue(body.preMonsoon, 'Pre-monsoon level', -1000, 1000),
            numberValue(body.postMonsoon, 'Post-monsoon level', -1000, 1000),
            numberValue(body.staticLevel, 'Static water level', -1000, 1000),
            textValue(body.inflowDirection, 'Direction of inflows', 120),
            numberValue(body.inflowDepth, 'Depth of inflows', 0, 10000),
            numberValue(body.pumpCapacity, 'Pump capacity and discharge', 0, 1000000),
            numberValue(body.landIrrigated, 'Total land irrigated', 0, 100000),
            reDeepened,
            reDeepened === 'Y' ? reYear : null,
            reDeepened === 'Y' ? reHow : '',
            bore,
            bore === 'Y' ? boreCount : null,
            bore === 'Y' ? boreLength : null,
            req.user.id,
          ]
        )
      } else if (body.section === 'quality') {
        await pool.query(
          `UPDATE public.well_details SET
             temperature = $2, ph = $3, salinity = $4, tds = $5, ec = $6,
             updated_by = $7, updated_at = now()
           WHERE well_id = $1`,
          [
            well.id,
            numberValue(body.temperature, 'Temperature', -50, 200),
            numberValue(body.ph, 'pH', 0, 14),
            numberValue(body.salinity, 'Salinity', 0, 100000),
            numberValue(body.tds, 'TDS', 0, 1000000),
            numberValue(body.ec, 'EC', 0, 1000000),
            req.user.id,
          ]
        )
      } else {
        throw httpError(400, 'Nothing to save.')
      }

      const saved = await pool.query(
        'SELECT * FROM public.well_details WHERE well_id = $1',
        [well.id]
      )

      res.json(detailsJson(saved.rows[0]))
    })
  )

  // ---- C Irrigation ----------------------------------------------------

  function irrigationJson(row) {
    return {
      id: row.id,
      season: row.season,
      crop: row.crop,
      areaHa: num(row.area_ha),
      waterNos: row.water_nos,
      pumpHours: num(row.pump_hours),
      method: row.irrigation_method,
      surveyDate: row.survey_date,
      surveyor: row.surveyor,
      programCode: row.program_code,
    }
  }

  const irrigationSelect = `
    SELECT i.id::text AS id, i.season, i.crop, i.area_ha, i.water_nos,
           i.pump_hours, i.irrigation_method, i.survey_date::text AS survey_date,
           i.surveyor, p.code AS program_code
    FROM public.well_irrigation i
    LEFT JOIN public.programs p ON p.id = i.program_id`

  router.get(
    '/wells/:id/irrigation',
    wrap(async (req, res) => {
      const { well } = await loadWell(req, true)

      const result = await pool.query(
        `${irrigationSelect}
         WHERE i.well_id = $1
         ORDER BY i.survey_date DESC, i.id DESC`,
        [well.id]
      )

      res.json(result.rows.map(irrigationJson))
    })
  )

  function irrigationValues(body) {
    return [
      pick(body.season, SEASONS, 'Season'),
      textValue(body.crop, 'Name of Crop', 80, true),
      numberValue(body.areaHa, 'Area', 0, 100000),
      wholeValue(body.waterNos, 'No. of irrigation', 0, 1000),
      numberValue(body.pumpHours, 'Pump Hrs', 0, 100000),
      pick(body.method, METHODS, 'Irrigation Method'),
      dateValue(body.surveyDate, 'Survey Date'),
      textValue(body.surveyor, 'Name of Surveyor', 120),
    ]
  }

  router.post(
    '/wells/:id/irrigation',
    wrap(async (req, res) => {
      need(req, EDITORS, noEdit)

      const { well, program } = await loadWell(req, true)
      const values = irrigationValues(req.body || {})

      const result = await pool.query(
        `INSERT INTO public.well_irrigation
           (well_id, season, crop, area_ha, water_nos, pump_hours,
            irrigation_method, survey_date, surveyor,
            program_id, entered_by, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11)
         RETURNING id::text AS id`,
        [well.id, ...values, program.id, req.user.id]
      )

      res.status(201).json({ id: result.rows[0].id })
    })
  )

  router.put(
    '/wells/:id/irrigation/:rowId',
    wrap(async (req, res) => {
      need(req, EDITORS, noEdit)

      const { well } = await loadWell(req, true)

      if (!validId(req.params.rowId)) throw httpError(404, 'Row not found.')

      const values = irrigationValues(req.body || {})

      const result = await pool.query(
        `UPDATE public.well_irrigation SET
           season = $3, crop = $4, area_ha = $5, water_nos = $6,
           pump_hours = $7, irrigation_method = $8, survey_date = $9,
           surveyor = $10, updated_by = $11, updated_at = now()
         WHERE id = $1 AND well_id = $2
         RETURNING id`,
        [req.params.rowId, well.id, ...values, req.user.id]
      )

      if (result.rows.length === 0) throw httpError(404, 'Row not found.')

      res.json({ message: 'Saved.' })
    })
  )

  router.delete(
    '/wells/:id/irrigation/:rowId',
    wrap(async (req, res) => {
      need(req, EDITORS, noEdit)

      const { well } = await loadWell(req, true)

      if (!validId(req.params.rowId)) throw httpError(404, 'Row not found.')

      const result = await pool.query(
        'DELETE FROM public.well_irrigation WHERE id = $1 AND well_id = $2 RETURNING id',
        [req.params.rowId, well.id]
      )

      if (result.rows.length === 0) throw httpError(404, 'Row not found.')

      res.json({ message: 'Deleted.' })
    })
  )

  // ---- D Readings -------------------------------------------------------

  async function elevationOf(wellId) {
    const result = await pool.query(
      'SELECT elevation_m FROM public.well_details WHERE well_id = $1',
      [wellId]
    )

    return result.rows.length === 0 ? null : num(result.rows[0].elevation_m)
  }

  router.get(
    '/wells/:id/readings',
    wrap(async (req, res) => {
      const { well } = await loadWell(req, true)
      const elevation = await elevationOf(well.id)

      const result = await pool.query(
        `SELECT r.id::text AS id, r.reading_date::text AS reading_date,
                r.water_level_m, r.reader, r.remarks, p.code AS program_code
         FROM public.well_readings r
         LEFT JOIN public.programs p ON p.id = r.program_id
         WHERE r.well_id = $1
         ORDER BY r.reading_date DESC`,
        [well.id]
      )

      res.json({
        elevation,
        rows: result.rows.map((row) => {
          const level = num(row.water_level_m)

          return {
            id: row.id,
            date: row.reading_date,
            waterLevel: level,
            wlElevation: elevation === null ? null : round2(elevation - level),
            reader: row.reader,
            remarks: row.remarks,
            programCode: row.program_code,
          }
        }),
      })
    })
  )

  function readingValues(body) {
    return [
      dateValue(body.date, 'Date'),
      requiredNumber(body.waterLevel, 'Water Level', -1000, 1000),
      textValue(body.reader, 'Reader', 120),
      textValue(body.remarks, 'Remarks', 300),
    ]
  }

  router.post(
    '/wells/:id/readings',
    wrap(async (req, res) => {
      need(req, EDITORS, noEdit)

      const { well, program } = await loadWell(req, true)
      const values = readingValues(req.body || {})

      const result = await pool.query(
        `INSERT INTO public.well_readings
           (well_id, reading_date, water_level_m, reader, remarks,
            program_id, entered_by, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $7)
         RETURNING id::text AS id`,
        [well.id, ...values, program.id, req.user.id]
      )

      res.status(201).json({ id: result.rows[0].id })
    })
  )

  router.put(
    '/wells/:id/readings/:rowId',
    wrap(async (req, res) => {
      need(req, EDITORS, noEdit)

      const { well } = await loadWell(req, true)

      if (!validId(req.params.rowId)) throw httpError(404, 'Reading not found.')

      const values = readingValues(req.body || {})

      const result = await pool.query(
        `UPDATE public.well_readings SET
           reading_date = $3, water_level_m = $4, reader = $5, remarks = $6,
           updated_by = $7, updated_at = now()
         WHERE id = $1 AND well_id = $2
         RETURNING id`,
        [req.params.rowId, well.id, ...values, req.user.id]
      )

      if (result.rows.length === 0) throw httpError(404, 'Reading not found.')

      res.json({ message: 'Saved.' })
    })
  )

  router.delete(
    '/wells/:id/readings/:rowId',
    wrap(async (req, res) => {
      need(req, EDITORS, noEdit)

      const { well } = await loadWell(req, true)

      if (!validId(req.params.rowId)) throw httpError(404, 'Reading not found.')

      const result = await pool.query(
        'DELETE FROM public.well_readings WHERE id = $1 AND well_id = $2 RETURNING id',
        [req.params.rowId, well.id]
      )

      if (result.rows.length === 0) throw httpError(404, 'Reading not found.')

      res.json({ message: 'Deleted.' })
    })
  )

  // =====================================================================
  // RAIN GAUGE stations of a program (same pattern as the wells)
  // =====================================================================

  // A station by id; its readings may be used only by the program that
  // holds it now.
  async function loadStation(req, held) {
    const id = req.params.id

    if (!validId(id)) throw httpError(404, 'Station not found.')

    const result = await pool.query(
      `SELECT g.id::text AS id, g.station_id, g.station_code, g.latitude,
              g.longitude, g.location_id::text AS location_id,
              g.program_id::text AS program_id,
              v.name AS village_name, m.name AS farmer_name
       FROM public.rain_gauges g
       JOIN public.villages v ON v.id = g.village_id
       JOIN public.members m ON m.id = g.farmer_member_id
       WHERE g.id = $1`,
      [id]
    )

    if (result.rows.length === 0) throw httpError(404, 'Station not found.')

    const station = result.rows[0]

    await checkLocation(req, station.location_id)

    const program = await programFor(req, station.location_id)

    if (held && station.program_id !== program.id) {
      throw httpError(
        409,
        'This station is not in the list of your program (it may have been deselected).'
      )
    }

    return { station, program }
  }

  router.get(
    '/rain-gauges',
    wrap(async (req, res) => {
      const { locationId, program } = await listContext(req)

      const result = await pool.query(
        `SELECT g.id::text AS id, g.station_id, g.station_code,
                v.name AS village_name, m.name AS farmer_name,
                last.reading_date::text AS last_date, last.rain_mm
         FROM public.rain_gauges g
         JOIN public.villages v ON v.id = g.village_id
         JOIN public.members m ON m.id = g.farmer_member_id
         LEFT JOIN LATERAL (
           SELECT reading_date, rain_mm
           FROM public.rain_readings r
           WHERE r.rain_gauge_id = g.id
           ORDER BY reading_date DESC
           LIMIT 1
         ) last ON TRUE
         WHERE g.location_id = $1 AND g.program_id = $2
         ORDER BY g.station_code`,
        [locationId, program.id]
      )

      res.json(
        result.rows.map((row) => ({
          id: row.id,
          stationId: row.station_id,
          stationCode: row.station_code,
          villageName: row.village_name,
          farmerName: row.farmer_name,
          lastReadingDate: row.last_date,
          lastRain: num(row.rain_mm),
        }))
      )
    })
  )

  // Stations of the Location that no program holds ("Add Station").
  router.get(
    '/rain-gauges/free',
    wrap(async (req, res) => {
      const { locationId } = await listContext(req)

      const result = await pool.query(
        `SELECT g.id::text AS id, g.station_id, g.station_code,
                v.name AS village_name, m.name AS farmer_name
         FROM public.rain_gauges g
         JOIN public.villages v ON v.id = g.village_id
         JOIN public.members m ON m.id = g.farmer_member_id
         WHERE g.location_id = $1 AND g.program_id IS NULL
         ORDER BY g.station_code`,
        [locationId]
      )

      res.json(
        result.rows.map((row) => ({
          id: row.id,
          stationId: row.station_id,
          stationCode: row.station_code,
          villageName: row.village_name,
          farmerName: row.farmer_name,
        }))
      )
    })
  )

  router.post(
    '/rain-gauges/hold',
    wrap(async (req, res) => {
      need(req, HOLDERS, 'Your role cannot add a station to the list.')

      const locationId = String(req.body?.locationId || '')
      const stationId = String(req.body?.stationId || '')

      if (!validId(locationId) || !validId(stationId)) {
        throw httpError(400, 'Choose a station.')
      }

      await checkLocation(req, locationId)

      const program = await programFor(req, locationId)

      const result = await pool.query(
        `UPDATE public.rain_gauges
         SET program_id = $1, updated_at = now()
         WHERE id = $2 AND location_id = $3 AND program_id IS NULL
         RETURNING id`,
        [program.id, stationId, locationId]
      )

      if (result.rows.length === 0) {
        throw httpError(
          409,
          'This station is no longer free (another program may hold it now).'
        )
      }

      res.status(201).json({ message: 'The station is added to your list.' })
    })
  )

  router.post(
    '/rain-gauges/:id/deselect',
    wrap(async (req, res) => {
      need(req, HOLDERS, 'Your role cannot deselect a station.')

      const { station, program } = await loadStation(req, true)

      await pool.query(
        `UPDATE public.rain_gauges SET program_id = NULL, updated_at = now()
         WHERE id = $1 AND program_id = $2`,
        [station.id, program.id]
      )

      res.json({
        message:
          'The station is released. Its readings stay saved for the next program.',
      })
    })
  )

  router.get(
    '/rain-gauges/:id',
    wrap(async (req, res) => {
      const { station, program } = await loadStation(req, true)

      res.json({
        id: station.id,
        stationId: station.station_id,
        stationCode: station.station_code,
        villageName: station.village_name,
        farmerName: station.farmer_name,
        latitude: num(station.latitude),
        longitude: num(station.longitude),
        programCode: program.code,
      })
    })
  )

  function timeValue(value) {
    const text = String(value ?? '').trim()

    if (text === '') return null

    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) {
      throw httpError(400, 'Time: enter hh:mm in 24 hour form, for example 08:30.')
    }

    return text
  }

  router.get(
    '/rain-gauges/:id/readings',
    wrap(async (req, res) => {
      const { station } = await loadStation(req, true)

      const result = await pool.query(
        `SELECT r.id::text AS id, r.reading_date::text AS reading_date,
                to_char(r.reading_time, 'HH24:MI') AS reading_time,
                r.rain_mm, r.remarks, p.code AS program_code
         FROM public.rain_readings r
         LEFT JOIN public.programs p ON p.id = r.program_id
         WHERE r.rain_gauge_id = $1
         ORDER BY r.reading_date DESC`,
        [station.id]
      )

      res.json({
        rows: result.rows.map((row) => ({
          id: row.id,
          date: row.reading_date,
          time: row.reading_time || '',
          rain: num(row.rain_mm),
          remarks: row.remarks,
          programCode: row.program_code,
        })),
      })
    })
  )

  function rainValues(body) {
    return [
      dateValue(body.date, 'Date'),
      timeValue(body.time),
      requiredNumber(body.rain, 'Rain (mm)', 0, 2000),
      textValue(body.remarks, 'Remarks', 300),
    ]
  }

  router.post(
    '/rain-gauges/:id/readings',
    wrap(async (req, res) => {
      need(req, EDITORS, noEdit)

      const { station, program } = await loadStation(req, true)
      const values = rainValues(req.body || {})

      const result = await pool.query(
        `INSERT INTO public.rain_readings
           (rain_gauge_id, reading_date, reading_time, rain_mm, remarks,
            program_id, entered_by, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $7)
         RETURNING id::text AS id`,
        [station.id, ...values, program.id, req.user.id]
      )

      res.status(201).json({ id: result.rows[0].id })
    })
  )

  router.put(
    '/rain-gauges/:id/readings/:rowId',
    wrap(async (req, res) => {
      need(req, EDITORS, noEdit)

      const { station } = await loadStation(req, true)

      if (!validId(req.params.rowId)) throw httpError(404, 'Reading not found.')

      const values = rainValues(req.body || {})

      const result = await pool.query(
        `UPDATE public.rain_readings SET
           reading_date = $3, reading_time = $4, rain_mm = $5, remarks = $6,
           updated_by = $7, updated_at = now()
         WHERE id = $1 AND rain_gauge_id = $2
         RETURNING id`,
        [req.params.rowId, station.id, ...values, req.user.id]
      )

      if (result.rows.length === 0) throw httpError(404, 'Reading not found.')

      res.json({ message: 'Saved.' })
    })
  )

  router.delete(
    '/rain-gauges/:id/readings/:rowId',
    wrap(async (req, res) => {
      need(req, EDITORS, noEdit)

      const { station } = await loadStation(req, true)

      if (!validId(req.params.rowId)) throw httpError(404, 'Reading not found.')

      const result = await pool.query(
        'DELETE FROM public.rain_readings WHERE id = $1 AND rain_gauge_id = $2 RETURNING id',
        [req.params.rowId, station.id]
      )

      if (result.rows.length === 0) throw httpError(404, 'Reading not found.')

      res.json({ message: 'Deleted.' })
    })
  )

  return router
}
