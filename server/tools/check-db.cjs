const path = require('node:path')

require('dotenv').config({
  path: path.join(__dirname, '..', '.env'),
  quiet: true,
})

const { Pool } = require('pg')

const pool = new Pool({
  connectionTimeoutMillis: 5000,
})

async function checkDatabase() {
  try {
    const result = await pool.query(
      'SELECT current_database() AS database'
    )

    console.log('Database connected:', result.rows[0].database)

    const states = await pool.query(
      'SELECT COUNT(*) AS total FROM public.states'
    )

    console.log(
      'State Master table accessible. Records:',
      states.rows[0].total
    )
  } catch (error) {
    console.error('Database check failed:', error.message)
    process.exitCode = 1
  } finally {
    await pool.end()
  }
}

checkDatabase()
