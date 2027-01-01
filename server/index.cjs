const path = require('node:path')

require('dotenv').config({
  path: path.join(__dirname, '.env'),
  quiet: true,
})

const express = require('express')
const { Pool } = require('pg')

const app = express()
const pool = new Pool({
  connectionTimeoutMillis: 5000,
})

app.disable('x-powered-by')
app.use(express.json({ limit: '20kb' }))

// ---- Login: every /api route except /api/auth needs a signed-in user ----
const auth = require('./common/auth/auth.cjs')(pool)
auth.checkStartupSafety()
app.use('/api/auth', auth.router)
app.use('/api', auth.requireLogin)
app.use('/api', require('./common/auth/access.cjs')(pool))
app.use('/api/users', require('./common/users/users.cjs')(pool))
app.use('/api/blocks', require('./common/masters/blocks.cjs')(pool))
app.use('/api/banks', require('./common/masters/banks.cjs')(pool))
app.use('/api/vendors', require('./common/masters/vendors.cjs')(pool))
app.use('/api/materials', require('./common/masters/materials.cjs')(pool))
app.use('/api/subdistricts', require('./common/masters/subdistricts.cjs')(pool))
app.use('/api/federations', require('./common/masters/federations.cjs')(pool))
app.use(
  '/api/locations/:locationId/panchayats',
  require('./common/masters/panchayats.cjs')(pool)
)
app.use('/api/programs', require('./common/programs/programs.cjs')(pool))
app.use(
  '/api/locations/:locationId/programs',
  require('./common/locations/locationPrograms.cjs')(pool)
)
app.use('/api/locations', require('./common/locations/locations.cjs')(pool))
app.use(
  '/api/locations/:locationId/villages',
  require('./common/masters/villages.cjs')(pool)
)
app.use('/api/funders', require('./common/masters/funders.cjs')(pool))
app.use('/api/staff', require('./common/masters/staff.cjs')(pool))
app.use(
  '/api/watershed/structure-categories',
  require('./programs/watershed/masters/structure-categories.cjs')(pool)
)
app.use(
  '/api/watershed/structures',
  require('./programs/watershed/masters/structures.cjs')(pool)
)
app.use(
  '/api/watershed/land-records',
  require('./programs/watershed/masters/land-records.cjs')(pool)
)
app.use(
  '/api/watershed/sor-entries',
  require('./programs/watershed/masters/sor-entries.cjs')(pool)
)
app.use(
  '/api/watershed/sor-entries/:sorId/tasks',
  require('./programs/watershed/masters/sor-tasks.cjs')(pool)
)
app.use(
  '/api/watershed/projects',
  require('./programs/watershed/projects/projects.cjs')(pool)
)

app.use(
  '/api/watershed/estimates',
  require('./programs/watershed/estimates/approval.cjs')(pool)
)
app.use(
  '/api/watershed/estimates',
  require('./programs/watershed/estimates/estimates.cjs')(pool)
)
app.use(
  '/api/watershed/contributions',
  require('./programs/watershed/financial/contributions.cjs')(pool)
)
app.use(
  '/api/watershed/payments',
  require('./programs/watershed/financial/payments.cjs')(pool)
)
app.use(
  '/api/watershed/purchases',
  require('./programs/watershed/financial/purchases.cjs')(pool)
)
app.use(
  '/api/watershed/material-stock',
  require('./programs/watershed/financial/material-stock.cjs')(pool)
)
app.use(
  '/api/watershed/structure-entry',
  require('./programs/watershed/structures/structure-entry.cjs')(pool)
)
// Weather Entry masters (Well Master, Rain Gauge Master).
app.use(
  '/api/weather-masters',
  require('./common/weather/weather-masters.cjs')(pool)
)
// Weather Entry, program side (the wells a program works with).
app.use(
  '/api/weather',
  require('./common/weather/weather-entry.cjs')(pool)
)
const { normalizeCensusCode } = require('./common/masters/census-code.cjs')

function validateState(body) {
  const name =
    typeof body?.name === 'string' ? body.name.trim() : ''

  const censusCode =
    typeof body?.censusCode === 'string'
      ? body.censusCode.trim()
      : ''

  if (!name || !censusCode) {
    return { error: 'Enter State Name and Census Code.' }
  }

  const checked = normalizeCensusCode('state', censusCode)

  if (checked.error) {
    return { error: checked.error }
  }

  return { name, censusCode: checked.code }
}

function databaseError(error, res) {
  if (error.code === '23505') {
    return res.status(409).json({
      message: 'This State Name or Census Code already exists.',
    })
  }

  console.error('Database operation failed. Code:', error.code)

  return res.status(500).json({
    message: 'Unable to complete the request. Please try again.',
  })
}

async function deleteMasterRecord(req, res, table, label) {
  const id = String(req.params.id)

  if (!/^[1-9]\d{0,17}$/.test(id)) {
    return res.status(400).json({ message: `Invalid ${label} record ID.` })
  }

  try {
    const result = await pool.query(
      `DELETE FROM ${table} WHERE id = $1 RETURNING id`,
      [id]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({ message: `${label} not found.` })
    }

    res.json({ message: `${label} deleted.` })
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        message: `This ${label} is in use by other records and cannot be deleted.`,
      })
    }

    console.error(`${label} delete failed. Code:`, error.code)

    res.status(500).json({ message: `Unable to delete the ${label}.` })
  }
}

const stateColumns = `
  id::text AS id,
  code,
  name,
  census_code AS "censusCode"
`

app.get('/api/states', async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT ${stateColumns}
      FROM public.states
      ORDER BY name
    `)

    res.json(result.rows)
  } catch (error) {
    databaseError(error, res)
  }
})

app.post('/api/states', async (req, res) => {
  const values = validateState(req.body)

  if (values.error) {
    return res.status(400).json({ message: values.error })
  }

  try {
    const result = await pool.query(
      `INSERT INTO public.states (name, census_code)
       VALUES ($1, $2)
       RETURNING ${stateColumns}`,
      [values.name, values.censusCode]
    )

    res.status(201).json(result.rows[0])
  } catch (error) {
    databaseError(error, res)
  }
})

app.delete('/api/states/:id', async (req, res) => {
  await deleteMasterRecord(req, res, 'public.states', 'State')
})

app.delete('/api/districts/:id', async (req, res) => {
  await deleteMasterRecord(req, res, 'public.districts', 'District')
})

app.put('/api/states/:id', async (req, res) => {
  if (!/^[1-9]\d*$/.test(req.params.id)) {
    return res.status(400).json({
      message: 'Invalid state record ID.',
    })
  }

  const values = validateState(req.body)

  if (values.error) {
    return res.status(400).json({ message: values.error })
  }

  try {
    const result = await pool.query(
      `UPDATE public.states
       SET name = $1, census_code = $2
       WHERE id = $3
       RETURNING ${stateColumns}`,
      [values.name, values.censusCode, req.params.id]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: 'State record not found.',
      })
    }

    res.json(result.rows[0])
  } catch (error) {
    databaseError(error, res)
  }
})
// District Master

function validateDistrict(body) {
  const name =
    typeof body?.name === 'string' ? body.name.trim() : ''

  const censusCode =
    typeof body?.censusCode === 'string'
      ? body.censusCode.trim()
      : ''

  const stateId =
    typeof body?.stateId === 'string' ? body.stateId.trim() : ''

  if (!name || !censusCode || !stateId) {
    return {
      error: 'Enter District Name, Census Code and select a State.',
    }
  }

  const checked = normalizeCensusCode('district', censusCode)

  if (checked.error) {
    return { error: checked.error }
  }

  if (!/^[1-9]\d*$/.test(stateId)) {
    return { error: 'Select a valid State.' }
  }

  return { name, censusCode: checked.code, stateId }
}

function districtError(error, res) {
  if (
    error.code === '23505' &&
    String(error.constraint).includes('census_code_unique')
  ) {
    return res.status(409).json({
      message: 'This Census Code is already used by another District.',
    })
  }

  if (error.code === '23505') {
    return res.status(409).json({
      message:
        'This District Name or Census Code already exists in the selected State.',
    })
  }

  if (error.code === '23503' || error.code === '22003') {
    return res.status(400).json({
      message: 'Select a valid State.',
    })
  }

  console.error('District operation failed. Code:', error.code)

  return res.status(500).json({
    message: 'Unable to complete the district request. Please try again.',
  })
}

const districtColumns = `
  id::text AS id,
  code,
  name,
  census_code AS "censusCode",
  state_id::text AS "stateId"
`

app.get('/api/districts', async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        d.id::text AS id,
        d.code,
        d.name,
        d.census_code AS "censusCode",
        d.state_id::text AS "stateId",
        s.name AS "stateName"
      FROM public.districts d
      JOIN public.states s ON s.id = d.state_id
      ORDER BY s.name, d.name
    `)

    res.json(result.rows)
  } catch (error) {
    districtError(error, res)
  }
})

app.post('/api/districts', async (req, res) => {
  const values = validateDistrict(req.body)

  if (values.error) {
    return res.status(400).json({ message: values.error })
  }

  try {
    const result = await pool.query(
      `INSERT INTO public.districts (name, census_code, state_id)
       VALUES ($1, $2, $3)
       RETURNING ${districtColumns}`,
      [values.name, values.censusCode, values.stateId]
    )

    res.status(201).json(result.rows[0])
  } catch (error) {
    districtError(error, res)
  }
})

app.put('/api/districts/:id', async (req, res) => {
  if (
    !/^[1-9]\d*$/.test(req.params.id) ||
    BigInt(req.params.id) > 9223372036854775807n
  ) {
    return res.status(400).json({
      message: 'Invalid district record ID.',
    })
  }

  const values = validateDistrict(req.body)

  if (values.error) {
    return res.status(400).json({ message: values.error })
  }

  try {
    const result = await pool.query(
      `UPDATE public.districts
       SET name = $1, census_code = $2, state_id = $3
       WHERE id = $4
       RETURNING ${districtColumns}`,
      [
        values.name,
        values.censusCode,
        values.stateId,
        req.params.id,
      ]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: 'District record not found.',
      })
    }

    res.json(result.rows[0])
  } catch (error) {
    districtError(error, res)
  }
})
app.use((error, _req, res, _next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      message: 'Invalid request data.',
    })
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      message: 'Request data is too large.',
    })
  }

  console.error('Request failed.')

  res.status(500).json({
    message: 'Unable to complete the request.',
  })
})
app.use(
  '/api/locations/:locationId/households',
  require('./common/masters/households.cjs')(pool)
)
async function start() {
  try {
    await pool.query('SELECT 1')

    const port = Number(process.env.PORT || 3001)

    const server = app.listen(port, '127.0.0.1', () => {
      console.log(`SPS MIS backend: http://127.0.0.1:${port}`)
      console.log('Database connected.')
    })

    server.on('error', (error) => {
      console.error('Server could not start:', error.message)
      pool.end().finally(() => process.exit(1))
    })
  } catch (error) {
    console.error('Startup failed:', error.message)
    await pool.end()
    process.exitCode = 1
  }
}

start()
