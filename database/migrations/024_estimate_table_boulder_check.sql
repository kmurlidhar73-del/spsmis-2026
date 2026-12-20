-- =====================================================================
-- Migration 024: Boulder Check (structure 204) on its own tables.
--
-- WHAT THIS DOES
--   Saves Boulder Check estimates in two tables instead of the JSON
--   column `watershed_estimates.inputs`:
--     estimate_boulder_check           one row per estimate (the design,
--                                      the soil types, lead and transport)
--     estimate_boulder_check_readings  one row per reading of the
--                                      Measurement Sheet (chainage, height)
--   It follows the pattern of migrations 019 to 023. The transportation
--   task is a real link to the SOR task (watershed_sor_tasks). Estimates
--   saved earlier are NOT copied: such an estimate keeps opening from its
--   old JSON until it is saved again, and saving moves it to the new
--   tables.
--
-- SECTIONS
--   1. estimate_boulder_check
--   2. estimate_boulder_check_readings
--   3. Views (names next to the codes)
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- Take a database backup first (see docs/database.md, "Backup").
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. estimate_boulder_check (structure 204)
--    One row per estimate. A box left empty in a draft is stored as NULL
--    (never as 0). Length, height and disintegrated rock % are
--    calculated, not stored.
-- ---------------------------------------------------------------------

CREATE TABLE public.estimate_boulder_check (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '204'),

  -- Area for treatment
  area_ha NUMERIC(14, 4)
    CHECK (area_ha >= 0 AND area_ha <= 1000000),

  -- Boulder Check design (filled one time)
  top_width_m NUMERIC(14, 4)
    CHECK (top_width_m >= 0 AND top_width_m <= 100),
  us_slope NUMERIC(14, 4)
    CHECK (us_slope >= 0 AND us_slope <= 100),
  ds_slope NUMERIC(14, 4)
    CHECK (ds_slope >= 0 AND ds_slope <= 100),
  foundation_depth_m NUMERIC(14, 4)
    CHECK (foundation_depth_m >= 0 AND foundation_depth_m <= 100),
  foundation_width_m NUMERIC(14, 4)
    CHECK (foundation_width_m >= 0 AND foundation_width_m <= 100),
  number_of_checks INTEGER
    CHECK (number_of_checks >= 0 AND number_of_checks <= 100000),

  -- Soil types of the foundation excavation (%)
  soft_pct NUMERIC(14, 4)
    CHECK (soft_pct >= 0 AND soft_pct <= 100),
  hard_pct NUMERIC(14, 4)
    CHECK (hard_pct >= 0 AND hard_pct <= 100),
  murrum_pct NUMERIC(14, 4)
    CHECK (murrum_pct >= 0 AND murrum_pct <= 100),

  -- Lead and transportation
  lead_km NUMERIC(14, 4)
    CHECK (lead_km >= 0 AND lead_km <= 1000),
  transport_pct NUMERIC(14, 4)
    CHECK (transport_pct >= 0 AND transport_pct <= 100),
  transport_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),

  -- Soft + hard + murrum cannot be more than 100 (empty counts as 0)
  CONSTRAINT estimate_boulder_check_soil_check
    CHECK (
      COALESCE(soft_pct, 0) + COALESCE(hard_pct, 0) + COALESCE(murrum_pct, 0)
        <= 100
    ),

  CONSTRAINT estimate_boulder_check_estimate_fk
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

CREATE INDEX estimate_boulder_check_location_idx
  ON public.estimate_boulder_check(location_sps_code);
CREATE INDEX estimate_boulder_check_village_idx
  ON public.estimate_boulder_check(village_id);
CREATE INDEX estimate_boulder_check_task_idx
  ON public.estimate_boulder_check(transport_task_id);

-- ---------------------------------------------------------------------
-- 2. estimate_boulder_check_readings
--    The Measurement Sheet: one row per reading taken in the field.
--    row_no is the position (1, 2, 3 ...). A draft may keep a box of a
--    row empty (NULL). The server makes sure the chainage grows from row
--    to row.
-- ---------------------------------------------------------------------

CREATE TABLE public.estimate_boulder_check_readings (
  -- Filter columns (filled by the server)
  estimate_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '204'),

  row_no INTEGER NOT NULL
    CHECK (row_no >= 1 AND row_no <= 100),
  chainage_m NUMERIC(14, 4)
    CHECK (chainage_m >= 0 AND chainage_m <= 100000),
  height_m NUMERIC(14, 4)
    CHECK (height_m >= 0 AND height_m <= 100000),

  PRIMARY KEY (estimate_id, row_no),

  CONSTRAINT estimate_boulder_check_readings_estimate_fk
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

CREATE INDEX estimate_boulder_check_readings_location_idx
  ON public.estimate_boulder_check_readings(location_sps_code);
CREATE INDEX estimate_boulder_check_readings_village_idx
  ON public.estimate_boulder_check_readings(village_id);

-- ---------------------------------------------------------------------
-- 3. Views: codes first, then names. Open these (not the tables) to read
--    or export the data.
-- ---------------------------------------------------------------------

CREATE VIEW public.view_estimate_boulder_check AS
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
  t.foundation_depth_m,
  t.foundation_width_m,
  t.number_of_checks,
  t.soft_pct,
  t.hard_pct,
  t.murrum_pct,
  t.lead_km,
  t.transport_pct,
  t.transport_task_id,
  k.task_number AS transport_task_number
FROM public.estimate_boulder_check t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.watershed_structures s ON s.code = t.structure_code
LEFT JOIN public.watershed_sor_tasks k ON k.id = t.transport_task_id;

CREATE VIEW public.view_estimate_boulder_check_readings AS
SELECT
  r.location_sps_code,
  l.name AS location_name,
  r.village_census_code,
  v.name AS village_name,
  r.structure_code,
  s.name AS structure_name,
  r.estimate_id,
  e.sps_code AS estimate_number,
  e.work_name,
  r.row_no,
  r.chainage_m,
  r.height_m
FROM public.estimate_boulder_check_readings r
JOIN public.watershed_estimates e ON e.id = r.estimate_id
JOIN public.locations l ON l.sps_code = r.location_sps_code
JOIN public.villages v ON v.id = r.village_id
JOIN public.watershed_structures s ON s.code = r.structure_code;

COMMIT;
