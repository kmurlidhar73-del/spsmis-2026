// Puts every estimate that has Technical Sanction (TS) or Administrative
// Sanction (AS) back to "submitted", clears the sanction details, and
// restarts the sanction numbering. No revision is created.
//
//   node server/tools/reset-sanctions.cjs          -> only shows what it would change
//   node server/tools/reset-sanctions.cjs --yes    -> does it
//
// Cancelled estimates are left alone. Take a database backup first.
const path = require('node:path')
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true })
const { Pool } = require('pg')

const pool = new Pool({ connectionTimeoutMillis: 5000 })
// Any estimate that is past "submitted", or that still carries TS / AS /
// sanction-number data, is reset. Draft and cancelled ones are left alone
// unless a draft still carries a sanction number.
const WHERE = `((status NOT IN ('draft', 'cancelled')
         AND (status <> 'submitted'
              OR ts_at IS NOT NULL OR as_at IS NOT NULL OR ca_at IS NOT NULL
              OR sanction_number IS NOT NULL OR sanction_serial IS NOT NULL))
       OR (status = 'draft' AND (sanction_number IS NOT NULL OR ts_at IS NOT NULL OR as_at IS NOT NULL)))`

async function main() {
  const doIt = process.argv.includes('--yes')
  const client = await pool.connect()
  try {
    const found = await client.query(
      `SELECT status, COUNT(*)::int AS total
       FROM public.watershed_estimates
       WHERE ${WHERE} GROUP BY status ORDER BY status`
    )
    if (found.rows.length === 0) {
      console.log('Nothing to reset. No estimate has TS or AS.')
      return
    }
    console.log('Estimates that will go back to "submitted":')
    found.rows.forEach((r) => console.log(`  ${r.status}: ${r.total}`))
    const list = await client.query(
      `SELECT sps_code, status, sanction_number FROM public.watershed_estimates
       WHERE ${WHERE} ORDER BY id`
    )
    list.rows.forEach((r) =>
      console.log(`    ${r.sps_code}  ${r.status}  ${r.sanction_number || ''}`)
    )
    if (!doIt) {
      console.log('\nNothing changed yet. Run again with --yes to do it.')
      return
    }

    await client.query('BEGIN')
    await client.query(
      `INSERT INTO public.estimate_actions
         (estimate_id, estimate_code, action, from_status, to_status,
          actor_name, actor_role, remark)
       SELECT id, sps_code, 'reset', status,
              CASE WHEN status = 'draft' THEN 'draft' ELSE 'submitted' END,
              'System', 'Admin', 'TS/AS undone without revision'
       FROM public.watershed_estimates WHERE ${WHERE}`
    )
    const upd = await client.query(
      `UPDATE public.watershed_estimates
       SET status = CASE WHEN status = 'draft' THEN 'draft' ELSE 'submitted' END,
           sanction_serial = NULL, sanction_number = NULL,
           village_name_at_ts = NULL,
           ts_at = NULL, ts_by = NULL, as_at = NULL, as_by = NULL,
           ca_at = NULL, ca_by = NULL,
           co_project_id = NULL, co_fund_amount = NULL
       WHERE ${WHERE}`
    )
    await client.query(
      `UPDATE public.location_sanction_counters c
       SET last_serial = COALESCE((
         SELECT MAX(e.sanction_serial) FROM public.watershed_estimates e
         WHERE e.location_id = c.location_id), 0)`
    )
    await client.query('COMMIT')
    console.log(`\nDone. ${upd.rowCount} estimate(s) are back to "submitted".`)
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Failed, nothing changed:', error.message)
    process.exitCode = 1
  } finally {
    client.release()
    await pool.end()
  }
}
main()
