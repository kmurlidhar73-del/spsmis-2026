-- =====================================================================
-- Migration 021: Contour Bund (structure 202) on its own table.
--
-- WHAT THIS DOES
--   Saves Contour Bund estimates in the table estimate_contour_bund with
--   one column per field, instead of the JSON column
--   `watershed_estimates.inputs`. It follows the pattern of migrations 019
--   and 020. The transportation task is saved as a real link to the SOR
--   task (watershed_sor_tasks), so a task that is used in an estimate cannot
--   be deleted from the SOR Master by mistake. Estimates saved earlier are
--   NOT copied: such an estimate keeps opening from its old JSON until it is
--   saved again, and saving moves it to the new table.
--
-- SECTIONS
--   1. estimate_contour_bund
--   2. View view_estimate_contour_bund (names next to the codes)
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- Take a database backup first (see docs/database.md, "Backup").
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. estimate_contour_bund (structure 202)
--    One row per estimate. A technical box left empty in a draft is
--    stored as NULL (never as 0). Average slope of field is typed (%).
--    Bottom width, machine excavation % and
--    disintegrated rock % are calculated, not stored.
-- ---------------------------------------------------------------------

CREATE TABLE public.estimate_contour_bund (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '202'),

  -- Area and contour bund
  area_ha NUMERIC(14, 4)
    CHECK (area_ha >= 0 AND area_ha <= 1000000),
  top_width_m NUMERIC(14, 4)
    CHECK (top_width_m >= 0 AND top_width_m <= 100),
  us_slope NUMERIC(14, 4)
    CHECK (us_slope >= 0 AND us_slope <= 100),
  ds_slope NUMERIC(14, 4)
    CHECK (ds_slope >= 0 AND ds_slope <= 100),
  height_m NUMERIC(14, 4)
    CHECK (height_m >= 0 AND height_m <= 100),
  total_length_m NUMERIC(14, 4)
    CHECK (total_length_m >= 0 AND total_length_m <= 10000000),
  average_slope_pct NUMERIC(14, 4)
    CHECK (average_slope_pct >= 0 AND average_slope_pct <= 100),

  -- Excavation by labour (%); the rest is by machine
  labour_pct NUMERIC(14, 4)
    CHECK (labour_pct >= 0 AND labour_pct <= 100),

  -- Soil types of the labour excavation (%)
  soft_pct NUMERIC(14, 4)
    CHECK (soft_pct >= 0 AND soft_pct <= 100),
  hard_pct NUMERIC(14, 4)
    CHECK (hard_pct >= 0 AND hard_pct <= 100),
  murrum_pct NUMERIC(14, 4)
    CHECK (murrum_pct >= 0 AND murrum_pct <= 100),

  -- Stone outlet
  outlet_number INTEGER
    CHECK (outlet_number >= 0 AND outlet_number <= 100000),
  outlet_length_m NUMERIC(14, 4)
    CHECK (outlet_length_m >= 0 AND outlet_length_m <= 1000),
  outlet_top_width_m NUMERIC(14, 4)
    CHECK (outlet_top_width_m >= 0 AND outlet_top_width_m <= 1000),
  outlet_bottom_width_m NUMERIC(14, 4)
    CHECK (outlet_bottom_width_m >= 0 AND outlet_bottom_width_m <= 1000),
  outlet_height_m NUMERIC(14, 4)
    CHECK (outlet_height_m >= 0 AND outlet_height_m <= 1000),

  -- Lead and transportation
  lead_km NUMERIC(14, 4)
    CHECK (lead_km >= 0 AND lead_km <= 1000),
  transport_pct NUMERIC(14, 4)
    CHECK (transport_pct >= 0 AND transport_pct <= 100),
  transport_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),

  -- Soft + hard + murrum cannot be more than 100 (empty counts as 0)
  CONSTRAINT estimate_contour_bund_soil_check
    CHECK (
      COALESCE(soft_pct, 0) + COALESCE(hard_pct, 0) + COALESCE(murrum_pct, 0)
        <= 100
    ),

  CONSTRAINT estimate_contour_bund_estimate_fk
    FOREIGN KEY (
      estimate_id,
      structure_code,
      location_sps_code,
      village_id,
      village_census_code
    )
    REFERENCES public.watershed_estimates (
      id,
      structure_code,
      location_sps_code,
      village_id,
      village_census_code
    )
    ON UPDATE CASCADE
    ON DELETE CASCADE
);

CREATE INDEX estimate_contour_bund_location_idx
  ON public.estimate_contour_bund(location_sps_code);
CREATE INDEX estimate_contour_bund_village_idx
  ON public.estimate_contour_bund(village_id);
CREATE INDEX estimate_contour_bund_task_idx
  ON public.estimate_contour_bund(transport_task_id);

-- ---------------------------------------------------------------------
-- 2. View: codes first, then names. Open this (not the table) to read
--    or export the data. The transportation task is shown by its number.
-- ---------------------------------------------------------------------

CREATE VIEW public.view_estimate_contour_bund AS
SELECT
  t.location_sps_code,
  l.name AS location_name,
  t.village_census_code,
  v.name AS village_name,
  t.structure_code,
  s.name AS structure_name,
  t.estimate_id,
  e.sps_code AS estimate_number,
  e.work_name,
  t.area_ha,
  t.top_width_m,
  t.us_slope,
  t.ds_slope,
  t.height_m,
  t.total_length_m,
  t.average_slope_pct,
  t.labour_pct,
  t.soft_pct,
  t.hard_pct,
  t.murrum_pct,
  t.outlet_number,
  t.outlet_length_m,
  t.outlet_top_width_m,
  t.outlet_bottom_width_m,
  t.outlet_height_m,
  t.lead_km,
  t.transport_pct,
  t.transport_task_id,
  k.task_number AS transport_task_number
FROM public.estimate_contour_bund t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.watershed_structures s ON s.code = t.structure_code
LEFT JOIN public.watershed_sor_tasks k ON k.id = t.transport_task_id;

COMMIT;
