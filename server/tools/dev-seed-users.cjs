// =====================================================================
// Makes the TEST people for development quick sign-in (one per role).
//
//   node server/tools/dev-seed-users.cjs
//
// Works only when DEV_QUICK_LOGIN=on in server/.env. Safe to run again:
// people that exist are left alone. Test people use fake emails ending
// in @test.local and cannot sign in with a password (nobody knows one);
// they are reached only through the quick sign-in list.
//
// Location-level test people are placed in the FIRST Location in the
// Location Master (or the one you name):
//   node server/tools/dev-seed-users.cjs 04      (04 = SPS code of a Location)
// =====================================================================

const path = require('node:path')
const crypto = require('node:crypto')
const dotenv = require('dotenv')
const { Pool } = require('pg')
const { hashPassword } = require('../common/auth/password.cjs')

dotenv.config({ path: path.join(__dirname, '..', '.env'), quiet: true })

if (String(process.env.DEV_QUICK_LOGIN || '').toLowerCase() !== 'on') {
  console.error(
    'DEV_QUICK_LOGIN is not "on" in server/.env, so nothing was done.\n' +
      'Add the line  DEV_QUICK_LOGIN=on  to server/.env and run again.'
  )
  process.exit(1)
}

if (process.env.NODE_ENV === 'production') {
  console.error('This script never runs in production.')
  process.exit(1)
}

// name, email, role code, needs a staff record, Location-level?
const people = [
  ['Test Super Admin', 'superadmin@test.local', 'SUPER_ADMIN', true, false],
  ['Test Program Admin', 'programadmin@test.local', 'PROGRAM_ADMIN', true, false],
  ['Test Program Officer', 'officer@test.local', 'PROGRAM_OFFICER', true, true],
  ['Test Data Entry', 'dataentry@test.local', 'DATA_ENTRY', true, true],
  ['Test Program Coordinator', 'coordinator@test.local', 'PROGRAM_COORDINATOR', true, false],
  ['Test SPS Level', 'sps@test.local', 'SPS_LEVEL', true, false],
  ['Test Competent Authority', 'competent@test.local', 'COMPETENT_AUTHORITY', true, false],
  ['Test Guest', 'guest@test.local', 'GUEST', false, false],
]

async function main() {
  const pool = new Pool({ connectionTimeoutMillis: 5000 })

  try {
    const wanted = process.argv[2]

    const location = await pool.query(
      wanted
        ? 'SELECT id, sps_code, name FROM public.locations WHERE sps_code = $1'
        : 'SELECT id, sps_code, name FROM public.locations ORDER BY sps_code LIMIT 1',
      wanted ? [wanted] : []
    )

    if (location.rows.length === 0) {
      throw new Error('No Location found. Add a Location in Location Master first.')
    }

    const loc = location.rows[0]
    const watershed = await pool.query(
      "SELECT id FROM public.programs WHERE code = 'WS'"
    )
    const programId = watershed.rows[0]?.id

    console.log(`Test people use Location ${loc.sps_code} - ${loc.name}`)

    for (const [name, email, roleCode, needsStaff, atLocation] of people) {
      const exists = await pool.query(
        'SELECT 1 FROM public.users WHERE LOWER(email) = $1',
        [email]
      )

      if (exists.rows.length > 0) {
        // When a Location code is named, move the existing test people.
        if (wanted && (atLocation || roleCode === 'GUEST')) {
          if (atLocation) {
            await pool.query(
              'UPDATE public.users SET location_id = $2 WHERE LOWER(email) = $1',
              [email, loc.id]
            )
          } else {
            await pool.query(
              `UPDATE public.user_locations SET location_id = $2
               WHERE user_id = (SELECT id FROM public.users WHERE LOWER(email) = $1)`,
              [email, loc.id]
            )
          }

          await pool.query(
            `UPDATE public.staff SET location_id = $2, location_sps_code = $3
             WHERE LOWER(email) = $1`,
            [email, loc.id, loc.sps_code]
          )
          console.log(`  moved to this Location: ${name}`)
          continue
        }

        console.log(`  already there: ${name}`)
        continue
      }

      const client = await pool.connect()

      try {
        await client.query('BEGIN')

        let staffId = null

        if (needsStaff) {
          const staff = await client.query(
            `INSERT INTO public.staff
               (staff_name, location_id, location_sps_code, date_of_joining,
                designation, status, email)
             VALUES ($1, $2, $3, CURRENT_DATE, 'Test user', 'Active', $4)
             RETURNING id`,
            [name, loc.id, loc.sps_code, email]
          )
          staffId = staff.rows[0].id
        }

        // Nobody knows this password: test people use quick sign-in only.
        const hash = await hashPassword(crypto.randomBytes(24).toString('hex'))

        const user = await client.query(
          `INSERT INTO public.users
             (staff_id, full_name, email, password_hash, role_id,
              location_id, is_test)
           SELECT $1, $2, $3, $4, r.id, $5, TRUE
           FROM public.roles r WHERE r.code = $6
           RETURNING id`,
          [staffId, name, email, hash, atLocation ? loc.id : null, roleCode]
        )

        const userId = user.rows[0].id

        if (programId && roleCode !== 'SUPER_ADMIN' && roleCode !== 'COMPETENT_AUTHORITY') {
          await client.query(
            'INSERT INTO public.user_programs (user_id, program_id) VALUES ($1, $2)',
            [userId, programId]
          )
        }

        if (roleCode === 'GUEST') {
          await client.query(
            'INSERT INTO public.user_locations (user_id, location_id) VALUES ($1, $2)',
            [userId, loc.id]
          )
        }

        await client.query('COMMIT')
        console.log(`  created: ${name}`)
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {})
        throw error
      } finally {
        client.release()
      }
    }

    console.log('Done.')
  } finally {
    await pool.end()
  }
}

main().catch((error) => {
  console.error('Seed failed:', error.message)
  process.exit(1)
})
