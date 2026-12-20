// =====================================================================
// Runs ONE database migration file.
//
//   node server/run-migration.cjs 019_estimate_tables_stone_farm_bunding.sql
//
// The file is looked for in database/migrations (next to the server
// folder). The whole file runs in one transaction: if anything fails,
// nothing is changed. Database settings come from server/.env, like the
// rest of the server. Take a backup before running a migration
// (docs/database.md, "Backup").
// =====================================================================

const path = require('node:path')
const fs = require('node:fs')
const dotenv = require('dotenv')
const { Pool } = require('pg')

dotenv.config({ path: path.join(__dirname, '.env'), quiet: true })

// ===== Section 1: which file =========================================

const fileName = process.argv[2]

if (!fileName || !/^[0-9]{3}_[A-Za-z0-9_]+\.sql$/.test(fileName)) {
  console.error(
    'Give the migration file name, for example:\n' +
      '  node server/run-migration.cjs 019_estimate_tables_stone_farm_bunding.sql'
  )
  process.exit(1)
}

const migrationPath = path.join(
  __dirname,
  '..',
  'database',
  'migrations',
  fileName
)

if (!fs.existsSync(migrationPath)) {
  console.error(`File not found: ${migrationPath}`)
  process.exit(1)
}

// ===== Section 2: run it =============================================

const pool = new Pool({ connectionTimeoutMillis: 5000 })

async function run() {
  const client = await pool.connect()

  try {
    // The file has its own BEGIN and COMMIT, so it is sent as it is.
    await client.query(fs.readFileSync(migrationPath, 'utf8'))
    console.log(`Migration ${fileName} completed successfully.`)
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    console.error(`Migration ${fileName} FAILED. Nothing was changed.`)
    console.error(error.message)
    process.exitCode = 1
  } finally {
    client.release()
    await pool.end()
  }
}

run()
