// =====================================================================
// Database migration runner.
//
// Migration files live in folders under database/migrations, for
// example  common/  and  watershed/estimates/. The NUMBER at the start
// of the file name decides the order, across all folders.
//
// The database remembers which files have already run (table
// schema_migrations), so you never choose a file by hand.
//
//   node server/run-migration.cjs              run all pending files
//   node server/run-migration.cjs --status     show done / pending
//   node server/run-migration.cjs --baseline 036
//        one time only: mark every file up to number 036 as "already
//        run" WITHOUT running it (for a database that was built before
//        this runner existed)
//
// Each file runs in its own transaction: if a file fails, that file
// changes nothing and the runner stops. Take a backup before running
// (Docs\database.md, "Backup"). Database settings come from server\.env.
// =====================================================================

const path = require('node:path')
const fs = require('node:fs')
const dotenv = require('dotenv')
const { Pool } = require('pg')

dotenv.config({ path: path.join(__dirname, '.env'), quiet: true })

const MIGRATIONS_DIR = path.join(__dirname, '..', 'database', 'migrations')
const FILE_PATTERN = /^([0-9]{3})_[A-Za-z0-9_]+\.sql$/

// ===== Section 1: find every migration file ==========================

function findMigrationFiles(dir, folder = '') {
  const found = []

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const relative = folder ? `${folder}/${entry.name}` : entry.name

    if (entry.isDirectory()) {
      found.push(...findMigrationFiles(path.join(dir, entry.name), relative))
    } else if (FILE_PATTERN.test(entry.name)) {
      found.push({
        number: Number(entry.name.slice(0, 3)),
        name: entry.name,
        folder,
        fullPath: path.join(dir, entry.name),
      })
    } else if (entry.name.endsWith('.sql')) {
      console.error(`Ignored (name is not NNN_name.sql): ${relative}`)
    }
  }

  return found
}

function listMigrations() {
  const files = findMigrationFiles(MIGRATIONS_DIR).sort(
    (a, b) => a.number - b.number || a.name.localeCompare(b.name)
  )

  // The same number twice would make the order unclear: stop.
  for (let i = 1; i < files.length; i += 1) {
    if (files[i].number === files[i - 1].number) {
      throw new Error(
        `Two files have the number ${String(files[i].number).padStart(3, '0')}: ` +
          `${files[i - 1].folder}/${files[i - 1].name} and ` +
          `${files[i].folder}/${files[i].name}. Give each file its own number.`
      )
    }
  }

  return files
}

// ===== Section 2: the memory table ===================================

async function ensureMemoryTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.schema_migrations (
      file_name   text PRIMARY KEY,
      folder      text NOT NULL DEFAULT '',
      applied_at  timestamptz NOT NULL DEFAULT now(),
      note        text
    )
  `)
}

async function appliedNames(client) {
  const { rows } = await client.query(
    'SELECT file_name FROM public.schema_migrations'
  )
  return new Set(rows.map((row) => row.file_name))
}

async function databaseAlreadyHasTables(client) {
  const { rows } = await client.query(
    `SELECT to_regclass('public.states') IS NOT NULL AS yes`
  )
  return rows[0].yes
}

function label(file) {
  return `${file.folder ? `${file.folder}/` : ''}${file.name}`
}

// ===== Section 3: the three commands =================================

async function showStatus(client, files) {
  const done = await appliedNames(client)
  let pending = 0

  for (const file of files) {
    const state = done.has(file.name) ? 'done   ' : 'PENDING'
    if (!done.has(file.name)) pending += 1
    console.log(`${state}  ${label(file)}`)
  }

  console.log(`\n${files.length - pending} done, ${pending} pending.`)
}

async function baseline(client, files, upTo) {
  const done = await appliedNames(client)
  let marked = 0

  for (const file of files) {
    if (file.number <= upTo && !done.has(file.name)) {
      await client.query(
        `INSERT INTO public.schema_migrations (file_name, folder, note)
         VALUES ($1, $2, 'baseline: marked as already run')`,
        [file.name, file.folder]
      )
      marked += 1
    }
  }

  console.log(
    `Marked ${marked} file(s) up to number ${String(upTo).padStart(3, '0')} ` +
      'as already run. Nothing was changed in your data.'
  )
}

async function runPending(client, files) {
  const done = await appliedNames(client)

  // A database that already has tables but no memory yet: do not guess.
  if (done.size === 0 && (await databaseAlreadyHasTables(client))) {
    console.error(
      'This database already has tables, but the runner has no record of\n' +
        'what was run before. Nothing was run.\n\n' +
        'One time only, tell it which files you have already run, for example:\n' +
        '  node server/run-migration.cjs --baseline 036\n' +
        'Then run  node server/run-migration.cjs  again.'
    )
    process.exitCode = 1
    return
  }

  const pending = files.filter((file) => !done.has(file.name))

  if (pending.length === 0) {
    console.log('Nothing to run. The database is up to date.')
    return
  }

  console.log('Will run, in this order:')
  pending.forEach((file) => console.log(`  ${label(file)}`))
  console.log('')

  for (const file of pending) {
    try {
      // The file has its own BEGIN and COMMIT, so it is sent as it is.
      await client.query(fs.readFileSync(file.fullPath, 'utf8'))
      await client.query(
        'INSERT INTO public.schema_migrations (file_name, folder) VALUES ($1, $2)',
        [file.name, file.folder]
      )
      console.log(`OK      ${label(file)}`)
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {})
      console.error(`FAILED  ${label(file)}  (nothing was changed by this file)`)
      console.error(error.message)
      console.error('Stopped. Files after this one were not run.')
      process.exitCode = 1
      return
    }
  }

  console.log('\nAll pending migrations completed successfully.')
}

// ===== Section 4: start ==============================================

async function main() {
  const argument = process.argv[2]
  const baselineNumber = process.argv[3]

  if (
    argument &&
    argument !== '--status' &&
    argument !== '--baseline'
  ) {
    console.error(
      'This runner no longer takes a file name. Use:\n' +
        '  node server/run-migration.cjs            (run all pending)\n' +
        '  node server/run-migration.cjs --status   (see done / pending)'
    )
    process.exit(1)
  }

  if (argument === '--baseline' && !/^[0-9]{1,3}$/.test(baselineNumber || '')) {
    console.error('Give the last number you have run, for example: --baseline 036')
    process.exit(1)
  }

  const files = listMigrations()
  const pool = new Pool({ connectionTimeoutMillis: 5000 })
  const client = await pool.connect()

  try {
    await ensureMemoryTable(client)

    if (argument === '--status') {
      await showStatus(client, files)
    } else if (argument === '--baseline') {
      await baseline(client, files, Number(baselineNumber))
    } else {
      await runPending(client, files)
    }
  } finally {
    client.release()
    await pool.end()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
