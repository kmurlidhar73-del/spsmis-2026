-- =====================================================================
-- Migration 023: Contour Trench (structure 201) on its own table.
--
-- WHAT THIS DOES
--   Saves Contour Trench estimates in the table estimate_contour_trench
--   with one column per field, instead of the JSON column
--   `watershed_estimates.inputs`. It follows the pattern of migrations
--   019 to 022. Estimates saved earlier are NOT copied: such an estimate
--   keeps opening from its old JSON until it is saved again, and saving
--   moves it to the new table.
--
-- SECTIONS
--   1. estimate_contour_trench
--   2. View view_estimate_contour_trench (names next to the codes)
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- Take a database backup first (see docs/database.md, "Backup").
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. estimate_contour_trench (structure 201)
--    One row per estimate. A technical box left empty in a draft is
--    stored as NULL (never as 0). Total length of contour trench and
--    disintegrated rock % are calculated, not stored.
-- ---------------------------------------------------------------------

CREATE TABLE public.estimate_contour_trench (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '201'),

  -- Area
  area_ha NUMERIC(14, 4)
    CHECK (area_ha >= 0 AND area_ha <= 1000000),
  net_area_ha NUMERIC(14, 4)
    CHECK (net_area_ha >= 0 AND net_area_ha <= 1000000),
  slope_pct NUMERIC(14, 4)
    CHECK (slope_pct >= 0 AND slope_pct <= 100),

  -- One contour trench and how many there are per hectare
  top_width_m NUMERIC(14, 4)
    CHECK (top_width_m >= 0 AND top_width_m <= 100),
  bottom_width_m NUMERIC(14, 4)
    CHECK (bottom_width_m >= 0 AND bottom_width_m <= 100),
  depth_m NUMERIC(14, 4)
    CHECK (depth_m >= 0 AND depth_m <= 100),
  avg_length_m NUMERIC(14, 4)
    CHECK (avg_length_m >= 0 AND avg_length_m <= 100000),
  trenches_per_ha NUMERIC(14, 4)
    CHECK (trenches_per_ha >= 0 AND trenches_per_ha <= 100000),

  -- Soil types of the excavation (%)
  soft_pct NUMERIC(14, 4)
    CHECK (soft_pct >= 0 AND soft_pct <= 100),
  hard_pct NUMERIC(14, 4)
    CHECK (hard_pct >= 0 AND hard_pct <= 100),
  murrum_pct NUMERIC(14, 4)
    CHECK (murrum_pct >= 0 AND murrum_pct <= 100),

  -- Top width cannot be smaller than the bottom width
  CONSTRAINT estimate_contour_trench_width_check
    CHECK (top_width_m IS NULL OR bottom_width_m IS NULL
           OR top_width_m >= bottom_width_m),

  -- Net treatable area cannot be more than the total area
  CONSTRAINT estimate_contour_trench_area_check
    CHECK (area_ha IS NULL OR net_area_ha IS NULL
           OR net_area_ha <= area_ha),

  -- Soft + hard + murrum cannot be more than 100 (empty counts as 0)
  CONSTRAINT estimate_contour_trench_soil_check
    CHECK (
      COALESCE(soft_pct, 0) + COALESCE(hard_pct, 0) + COALESCE(murrum_pct, 0)
        <= 100
    ),

  CONSTRAINT estimate_contour_trench_estimate_fk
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

CREATE INDEX estimate_contour_trench_location_idx
  ON public.estimate_contour_trench(location_sps_code);
CREATE INDEX estimate_contour_trench_village_idx
  ON public.estimate_contour_trench(village_id);

-- ---------------------------------------------------------------------
-- 2. View: codes first, then names. Open this (not the table) to read
--    or export the data.
-- ---------------------------------------------------------------------

CREATE VIEW public.view_estimate_contour_trench AS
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
  t.net_area_ha,
  t.slope_pct,
  t.top_width_m,
  t.bottom_width_m,
  t.depth_m,
  t.avg_length_m,
  t.trenches_per_ha,
  t.soft_pct,
  t.hard_pct,
  t.murrum_pct
FROM public.estimate_contour_trench t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

COMMIT;
