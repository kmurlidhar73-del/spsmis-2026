-- =====================================================================
-- Migration 025: Gabion (structure 205) on its own table.
--
-- WHAT THIS DOES
--   Saves Gabion estimates in the table estimate_gabion with one column
--   per field, instead of the JSON column `watershed_estimates.inputs`.
--   It follows the pattern of migrations 019 to 024. The transportation
--   task is a real link to the SOR task (watershed_sor_tasks). Estimates
--   saved earlier are NOT copied: such an estimate keeps opening from its
--   old JSON until it is saved again, and saving moves it to the new
--   table.
--
-- SECTIONS
--   1. estimate_gabion
--   2. View view_estimate_gabion (names next to the codes)
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- Take a database backup first (see docs/database.md, "Backup").
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. estimate_gabion (structure 205)
--    One row per estimate. A technical box left empty in a draft is
--    stored as NULL (never as 0). Peak discharge, depth of flow, boxes in
--    the walls, excavation by machine and hard rock requiring blasting
--    are calculated, not stored.
-- ---------------------------------------------------------------------

CREATE TABLE public.estimate_gabion (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '205'),

  -- Hydraulic design data
  catchment_ha NUMERIC(14, 4)
    CHECK (catchment_ha >= 0 AND catchment_ha <= 1000000),
  dickens_c NUMERIC(14, 4)
    CHECK (dickens_c >= 0 AND dickens_c <= 1000),
  nala_slope_pct NUMERIC(14, 4)
    CHECK (nala_slope_pct >= 0 AND nala_slope_pct <= 100),

  -- Gabion box and wire mesh (the mesh width and gauge are information
  -- only: no calculation uses them)
  box_length_m NUMERIC(14, 4)
    CHECK (box_length_m >= 0 AND box_length_m <= 100),
  box_width_m NUMERIC(14, 4)
    CHECK (box_width_m >= 0 AND box_width_m <= 100),
  box_height_m NUMERIC(14, 4)
    CHECK (box_height_m >= 0 AND box_height_m <= 100),
  mesh_width_m NUMERIC(14, 4)
    CHECK (mesh_width_m >= 0 AND mesh_width_m <= 100),
  mesh_gauge NUMERIC(14, 4)
    CHECK (mesh_gauge >= 0 AND mesh_gauge <= 1000),
  foundation_depth_m NUMERIC(14, 4)
    CHECK (foundation_depth_m >= 0 AND foundation_depth_m <= 100),

  -- Structural design
  head_length_m NUMERIC(14, 4)
    CHECK (head_length_m >= 0 AND head_length_m <= 10000),
  head_steps INTEGER
    CHECK (head_steps >= 0 AND head_steps <= 50),
  side_length_m NUMERIC(14, 4)
    CHECK (side_length_m >= 0 AND side_length_m <= 10000),
  key_length_left_m NUMERIC(14, 4)
    CHECK (key_length_left_m >= 0 AND key_length_left_m <= 10000),
  key_length_right_m NUMERIC(14, 4)
    CHECK (key_length_right_m >= 0 AND key_length_right_m <= 10000),
  key_across INTEGER
    CHECK (key_across >= 0 AND key_across <= 50),
  apron_length_m NUMERIC(14, 4)
    CHECK (apron_length_m >= 0 AND apron_length_m <= 10000),
  apron_width_m NUMERIC(14, 4)
    CHECK (apron_width_m >= 0 AND apron_width_m <= 10000),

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
  rock_pct NUMERIC(14, 4)
    CHECK (rock_pct >= 0 AND rock_pct <= 100),

  -- Lead and transportation
  lead_km NUMERIC(14, 4)
    CHECK (lead_km >= 0 AND lead_km <= 1000),
  transport_pct NUMERIC(14, 4)
    CHECK (transport_pct >= 0 AND transport_pct <= 100),
  transport_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),

  -- Soft + hard + murrum + disintegrated rock cannot be more than 100
  -- (empty counts as 0)
  CONSTRAINT estimate_gabion_soil_check
    CHECK (
      COALESCE(soft_pct, 0) + COALESCE(hard_pct, 0)
        + COALESCE(murrum_pct, 0) + COALESCE(rock_pct, 0) <= 100
    ),

  CONSTRAINT estimate_gabion_estimate_fk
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

CREATE INDEX estimate_gabion_location_idx
  ON public.estimate_gabion(location_sps_code);
CREATE INDEX estimate_gabion_village_idx
  ON public.estimate_gabion(village_id);
CREATE INDEX estimate_gabion_task_idx
  ON public.estimate_gabion(transport_task_id);

-- ---------------------------------------------------------------------
-- 2. View: codes first, then names. Open this (not the table) to read
--    or export the data. The transportation task is shown by its number.
-- ---------------------------------------------------------------------

CREATE VIEW public.view_estimate_gabion AS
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
  t.dickens_c,
  t.nala_slope_pct,
  t.box_length_m,
  t.box_width_m,
  t.box_height_m,
  t.mesh_width_m,
  t.mesh_gauge,
  t.foundation_depth_m,
  t.head_length_m,
  t.head_steps,
  t.side_length_m,
  t.key_length_left_m,
  t.key_length_right_m,
  t.key_across,
  t.apron_length_m,
  t.apron_width_m,
  t.labour_pct,
  t.soft_pct,
  t.hard_pct,
  t.murrum_pct,
  t.rock_pct,
  t.lead_km,
  t.transport_pct,
  t.transport_task_id,
  k.task_number AS transport_task_number
FROM public.estimate_gabion t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.watershed_structures s ON s.code = t.structure_code
LEFT JOIN public.watershed_sor_tasks k ON k.id = t.transport_task_id;

COMMIT;
