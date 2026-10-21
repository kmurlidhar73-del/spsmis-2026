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

  if (!/^\d+$/.test(censusCode)) {
    return { error: 'Census Code must contain digits only.' }
  }

  return { name, censusCode }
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