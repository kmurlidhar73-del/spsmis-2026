
const path = require('node:path')
const fs = require('node:fs')
const dotenv = require('dotenv')
const { Pool } = require('pg')

dotenv.config({
  path: path.join(__dirname, '.env'),
  quiet: true,
})

const pool = new Pool({
  connectionTimeoutMillis: 5000,
})

async function runMigration() {
  const client = await pool.connect()

  try {
    const migrationPath = path.join(
      __dirname,
      'migrations',
      '015_create_land_records.sql'
    )

    const sql = fs.readFileSync(migrationPath, 'utf8')

    await client.query('BEGIN')
    await client.query(sql)
    await client.query('COMMIT')

    console.log('Migration 015 completed successfully.')

    const result = await client.query(`
      SELECT
        to_regclass('public.land_records') AS table_name,
        to_regclass('public.land_record_code_seq') AS sequence_name
    `)

    console.log('Database verification:')
    console.table(result.rows)
  } catch (error) {
    await client.query('ROLLBACK')

    console.error('Migration failed:', error.message)
    process.exitCode = 1
  } finally {
    client.release()
    await pool.end()
  }
}

runMigration()
