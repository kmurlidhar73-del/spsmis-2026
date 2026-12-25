// ONE-TIME helper (delete this file after you run it).
//
// Migration 021 was changed to include "Average slope of field". A database
// that already ran 021 does not run it again, so this adds the same column
// and view to your existing database. Safe to run twice.
//
//   cd C:\Users\Admin\sps-mis
//   node server/tools/add-average-slope-once.cjs

const path = require('node:path')
const dotenv = require('dotenv')
const { Pool } = require('pg')

dotenv.config({ path: path.join(__dirname, '..', '.env'), quiet: true })

const sql = `
ALTER TABLE public.estimate_contour_bund
  ADD COLUMN IF NOT EXISTS average_slope_pct NUMERIC(14, 4);

ALTER TABLE public.estimate_contour_bund
  DROP CONSTRAINT IF EXISTS estimate_contour_bund_average_slope_check;

ALTER TABLE public.estimate_contour_bund
  ADD CONSTRAINT estimate_contour_bund_average_slope_check
  CHECK (average_slope_pct IS NULL
         OR (average_slope_pct >= 0 AND average_slope_pct <= 100));

DROP VIEW IF EXISTS public.view_estimate_contour_bund;

CREATE VIEW public.view_estimate_contour_bund AS
SELECT
  t.location_sps_code, l.name AS location_name,
  t.village_census_code, v.name AS village_name,
  t.structure_code, s.name AS structure_name,
  t.estimate_id, e.sps_code AS estimate_number, e.work_name,
  t.area_ha, t.top_width_m, t.us_slope, t.ds_slope, t.height_m,
  t.total_length_m, t.average_slope_pct,
  t.labour_pct, t.soft_pct, t.hard_pct, t.murrum_pct,
  t.outlet_number, t.outlet_length_m, t.outlet_top_width_m,
  t.outlet_bottom_width_m, t.outlet_height_m,
  t.lead_km, t.transport_pct, t.transport_task_id,
  k.task_number AS transport_task_number
FROM public.estimate_contour_bund t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.watershed_structures s ON s.code = t.structure_code
LEFT JOIN public.watershed_sor_tasks k ON k.id = t.transport_task_id;
`

async function main() {
  const pool = new Pool({ connectionTimeoutMillis: 5000 })
  const client = await pool.connect()

  try {
    await client.query('BEGIN')
    await client.query(sql)
    await client.query('COMMIT')
    console.log('Done: Average slope of field added to Contour Bund.')
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Failed. Nothing was changed. Code:', error.code)
    process.exitCode = 1
  } finally {
    client.release()
    await pool.end()
  }
}

main()
