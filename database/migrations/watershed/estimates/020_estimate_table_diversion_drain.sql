-- =====================================================================
-- Migration 020: Diversion Drain (structure 210) on its own table.
--
-- WHAT THIS DOES
--   Saves Diversion Drain estimates in the table estimate_diversion_drain
--   with one column per field, instead of the JSON column
--   `watershed_estimates.inputs`. It follows the pattern of migration 019
--   (Stone Farm Bunding): the common table and estimate_participants
--   already exist and are shared. Estimates saved earlier are NOT copied:
--   such an estimate keeps opening from its old JSON until it is saved
--   again, and saving moves it to the new table.
--
-- SECTIONS
--   1. estimate_diversion_drain
--   2. View view_estimate_diversion_drain (names next to the codes)
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- Take a database backup first (see docs/database.md, "Backup").
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. estimate_diversion_drain (structure 210)
--    One row per estimate. A technical box left empty in a draft is
--    stored as NULL (never as 0). Machine excavation % and disintegrated
--    rock % are calculated, not stored.
-- ---------------------------------------------------------------------

CREATE TABLE public.estimate_diversion_drain (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '210'),

  -- Area to be treated (ha)
  area_ha NUMERIC(14, 4)
    CHECK (area_ha >= 0 AND area_ha <= 1000000),

  -- Diversion drain section and length
  depth_m NUMERIC(14, 4)
    CHECK (depth_m >= 0 AND depth_m <= 100),
  top_width_m NUMERIC(14, 4)
    CHECK (top_width_m >= 0 AND top_width_m <= 100),
  bottom_width_m NUMERIC(14, 4)
    CHECK (bottom_width_m >= 0 AND bottom_width_m <= 100),
  total_length_m NUMERIC(14, 4)
    CHECK (total_length_m >= 0 AND total_length_m <= 10000000),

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

  -- Top width cannot be smaller than the bottom width
  CONSTRAINT estimate_diversion_drain_width_check
    CHECK (
      top_width_m IS NULL
      OR bottom_width_m IS NULL
      OR top_width_m >= bottom_width_m
    ),

  -- Soft + hard + murrum cannot be more than 100 (empty counts as 0)
  CONSTRAINT estimate_diversion_drain_soil_check
    CHECK (
      COALESCE(soft_pct, 0) + COALESCE(hard_pct, 0) + COALESCE(murrum_pct, 0)
        <= 100
    ),

  CONSTRAINT estimate_diversion_drain_estimate_fk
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

CREATE INDEX estimate_diversion_drain_location_idx
  ON public.estimate_diversion_drain(location_sps_code);
CREATE INDEX estimate_diversion_drain_village_idx
  ON public.estimate_diversion_drain(village_id);

-- ---------------------------------------------------------------------
-- 2. View: codes first, then names. Open this (not the table) to read
--    or export the data.
-- ---------------------------------------------------------------------

CREATE VIEW public.view_estimate_diversion_drain AS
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
  t.depth_m,
  t.top_width_m,
  t.bottom_width_m,
  t.total_length_m,
  t.labour_pct,
  t.soft_pct,
  t.hard_pct,
  t.murrum_pct
FROM public.estimate_diversion_drain t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

COMMIT;
