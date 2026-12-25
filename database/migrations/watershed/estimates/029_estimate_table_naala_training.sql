-- =====================================================================
-- Migration 029: Naala Training (structure 209) on its own table.
--
-- WHAT THIS DOES
--   Saves Naala Training estimates in the table estimate_naala_training
--   with one column per field. It follows the pattern of migrations 019
--   to 028. The transportation task is a real link to the SOR task
--   (watershed_sor_tasks). Naala Training is new: it has no estimates in
--   the old JSON column.
--
-- SECTIONS
--   1. estimate_naala_training
--   2. View view_estimate_naala_training (names next to the codes)
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- Take a database backup first (see docs/database.md, "Backup").
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. estimate_naala_training (structure 209)
--    One row per estimate. A technical box left empty in a draft is
--    stored as NULL (never as 0). Everything calculated (site clearance,
--    excavation, quantities) is worked out on the screen, not stored.
--    The catchment area, the slope of the nala bed and the Google link
--    are information only: no calculation uses them. Hard rock requiring
--    blasting is the rest up to 100 (calculated, not stored).
-- ---------------------------------------------------------------------

CREATE TABLE public.estimate_naala_training (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '209'),

  catchment_ha NUMERIC(14, 4)
    CHECK (catchment_ha >= 0 AND catchment_ha <= 1000000),
  nala_slope_pct NUMERIC(14, 4)
    CHECK (nala_slope_pct >= 0 AND nala_slope_pct <= 100),
  google_link TEXT
    CHECK (char_length(google_link) <= 500),
  left_length_m NUMERIC(14, 4)
    CHECK (left_length_m >= 0 AND left_length_m <= 100000),
  left_width_m NUMERIC(14, 4)
    CHECK (left_width_m >= 0 AND left_width_m <= 1000),
  left_depth_m NUMERIC(14, 4)
    CHECK (left_depth_m >= 0 AND left_depth_m <= 100),
  right_length_m NUMERIC(14, 4)
    CHECK (right_length_m >= 0 AND right_length_m <= 100000),
  right_width_m NUMERIC(14, 4)
    CHECK (right_width_m >= 0 AND right_width_m <= 1000),
  right_depth_m NUMERIC(14, 4)
    CHECK (right_depth_m >= 0 AND right_depth_m <= 100),
  labour_pct NUMERIC(14, 4)
    CHECK (labour_pct >= 0 AND labour_pct <= 100),
  soft_pct NUMERIC(14, 4)
    CHECK (soft_pct >= 0 AND soft_pct <= 100),
  hard_pct NUMERIC(14, 4)
    CHECK (hard_pct >= 0 AND hard_pct <= 100),
  murrum_pct NUMERIC(14, 4)
    CHECK (murrum_pct >= 0 AND murrum_pct <= 100),
  rock_pct NUMERIC(14, 4)
    CHECK (rock_pct >= 0 AND rock_pct <= 100),
  lead_km NUMERIC(14, 4)
    CHECK (lead_km >= 0 AND lead_km <= 1000),
  transport_pct NUMERIC(14, 4)
    CHECK (transport_pct >= 0 AND transport_pct <= 100),
  transport_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),

  -- Soft + hard + murrum + disintegrated rock cannot be more than 100
  -- (empty counts as 0)
  CONSTRAINT estimate_naala_training_soil_check
    CHECK (
      COALESCE(soft_pct, 0) + COALESCE(hard_pct, 0)
        + COALESCE(murrum_pct, 0) + COALESCE(rock_pct, 0) <= 100
    ),

  CONSTRAINT estimate_naala_training_estimate_fk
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

CREATE INDEX estimate_naala_training_location_idx
  ON public.estimate_naala_training(location_sps_code);
CREATE INDEX estimate_naala_training_village_idx
  ON public.estimate_naala_training(village_id);
CREATE INDEX estimate_naala_training_transport_task_idx
  ON public.estimate_naala_training(transport_task_id);

-- ---------------------------------------------------------------------
-- 2. View: codes first, then names. Open this (not the table) to read
--    or export the data. The transportation task is shown by its number.
-- ---------------------------------------------------------------------

CREATE VIEW public.view_estimate_naala_training AS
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
  t.catchment_ha,
  t.nala_slope_pct,
  t.google_link,
  t.left_length_m,
  t.left_width_m,
  t.left_depth_m,
  t.right_length_m,
  t.right_width_m,
  t.right_depth_m,
  t.labour_pct,
  t.soft_pct,
  t.hard_pct,
  t.murrum_pct,
  t.rock_pct,
  t.lead_km,
  t.transport_pct,
  tk.task_number AS transport_task_number
FROM public.estimate_naala_training t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.watershed_structures s ON s.code = t.structure_code
LEFT JOIN public.watershed_sor_tasks tk ON tk.id = t.transport_task_id;

COMMIT;
