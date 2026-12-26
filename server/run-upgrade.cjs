// Runs ONE upgrade SQL file by hand, in one step, and tells you what happened.
//
//   node server/run-upgrade.cjs database/upgrades/<file>.sql
//
// Not a migration: the migration runner never calls it. The file is applied
// all-or-nothing. If it stops, nothing was changed and the message lists
// what to correct. Database settings come from server\.env.
//
// Delete this file and the database\upgrades folder when the database is
// emptied before the real data goes in.

const fs = require('node:fs')
const path = require('node:path')
const dotenv = require('dotenv')
const { Pool } = require('pg')

dotenv.config({ path: path.join(__dirname, '.env'), quiet: true })

async function main() {
  const file = process.argv[2]

  if (!file) {
    console.log('Usage: node server/run-upgrade.cjs database/upgrades/<file>.sql')
    process.exitCode = 1
    return
  }

  const fullPath = path.resolve(process.cwd(), file)

  if (!fs.existsSync(fullPath)) {
    console.log(`File not found: ${fullPath}`)
    process.exitCode = 1
    return
  }

  const sql = fs.readFileSync(fullPath, 'utf8')
  const pool = new Pool({ connectionTimeoutMillis: 5000 })
  let client

  try {
    client = await pool.connect()
    await client.query(sql)
    console.log(`\nOK      ${path.basename(fullPath)}`)
    console.log('The upgrade was applied.')
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {})

    console.log(`\nFAILED  ${path.basename(fullPath)}  (nothing was changed)`)
    console.log(error.message)
    process.exitCode = 1
  } finally {
    if (client) client.release()
    await pool.end()
  }
}

main()
