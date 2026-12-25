-- =====================================================================
-- Migration 026: Farm Pond (structure 103) on its own table.
--
-- WHAT THIS DOES
--   Saves Farm Pond estimates in the table estimate_farm_pond with one
--   column per field, instead of the JSON column
--   `watershed_estimates.inputs`. It follows the pattern of migrations 019
--   to 025. Farm Pond has TWO transportation tasks (soil and stone); both
--   are real links to the SOR task (watershed_sor_tasks). Estimates saved
--   earlier are NOT copied: such an estimate keeps opening from its old
--   JSON until it is saved again, and saving moves it to the new table.
--
-- SECTIONS
--   1. estimate_farm_pond
--   2. View view_estimate_farm_pond (names next to the codes)
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- Take a database backup first (see docs/database.md, "Backup").
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. estimate_farm_pond (structure 103)
--    One row per estimate. A technical box left empty in a draft is
--    stored as NULL (never as 0). Peak discharge, weir length, outlet
--    length, bottom length and width, excavation by machine and hard rock
--    requiring blasting are calculated, not stored.
-- ---------------------------------------------------------------------

CREATE TABLE public.estimate_farm_pond (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '103'),

  -- Basic Detail (weir design)
  catchment_ha NUMERIC(14, 4)
    CHECK (catchment_ha >= 0 AND catchment_ha <= 1000000),
  dickens_c NUMERIC(14, 4)
    CHECK (dickens_c >= 0 AND dickens_c <= 1000),
  flow_height_m NUMERIC(14, 4)
    CHECK (flow_height_m >= 0 AND flow_height_m <= 100),

  -- Size of Farm Pond
  top_length_m NUMERIC(14, 4)
    CHECK (top_length_m >= 0 AND top_length_m <= 10000),
  top_width_m NUMERIC(14, 4)
    CHECK (top_width_m >= 0 AND top_width_m <= 10000),
  depth_m NUMERIC(14, 4)
    CHECK (depth_m >= 0 AND depth_m <= 5),
  side_slope NUMERIC(14, 4)
    CHECK (side_slope >= 0 AND side_slope <= 100),

  -- Excavation
  deduction_cum NUMERIC(14, 4)
    CHECK (deduction_cum >= 0 AND deduction_cum <= 10000000),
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

  -- Dressing of bund
  bund_length_m NUMERIC(14, 4)
    CHECK (bund_length_m >= 0 AND bund_length_m <= 100000),
  dressing_width_m NUMERIC(14, 4)
    CHECK (dressing_width_m >= 0 AND dressing_width_m <= 1000),
  dressing_thickness_m NUMERIC(14, 4)
    CHECK (dressing_thickness_m >= 0 AND dressing_thickness_m <= 100),

  -- Soil transportation and extra lift
  soil_transport_pct NUMERIC(14, 4)
    CHECK (soil_transport_pct >= 0 AND soil_transport_pct <= 100),
  soil_lead_km NUMERIC(14, 4)
    CHECK (soil_lead_km >= 0 AND soil_lead_km <= 1000),
  soil_transport_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),
  lift1_pct NUMERIC(14, 4)
    CHECK (lift1_pct >= 0 AND lift1_pct <= 100),
  lift2_pct NUMERIC(14, 4)
    CHECK (lift2_pct >= 0 AND lift2_pct <= 100),

  -- Inlet and outlet
  inlet_length_m NUMERIC(14, 4)
    CHECK (inlet_length_m >= 0 AND inlet_length_m <= 1000),
  inlet_width_m NUMERIC(14, 4)
    CHECK (inlet_width_m >= 0 AND inlet_width_m <= 1000),
  inlet_depth_m NUMERIC(14, 4)
    CHECK (inlet_depth_m >= 0 AND inlet_depth_m <= 100),
  outlet_width_m NUMERIC(14, 4)
    CHECK (outlet_width_m >= 0 AND outlet_width_m <= 1000),
  outlet_depth_m NUMERIC(14, 4)
    CHECK (outlet_depth_m >= 0 AND outlet_depth_m <= 100),

  -- Stone pitching at bund
  pitch_length_m NUMERIC(14, 4)
    CHECK (pitch_length_m >= 0 AND pitch_length_m <= 100000),
  pitch_height_m NUMERIC(14, 4)
    CHECK (pitch_height_m >= 0 AND pitch_height_m <= 1000),
  pitch_thickness_m NUMERIC(14, 4)
    CHECK (pitch_thickness_m >= 0 AND pitch_thickness_m <= 100),

  -- Lead and transportation of stone
  lead_km NUMERIC(14, 4)
    CHECK (lead_km >= 0 AND lead_km <= 1000),
  transport_pct NUMERIC(14, 4)
    CHECK (transport_pct >= 0 AND transport_pct <= 100),
  transport_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),

  -- Soft + hard + murrum + disintegrated rock cannot be more than 100
  -- (empty counts as 0)
  CONSTRAINT estimate_farm_pond_soil_check
    CHECK (
      COALESCE(soft_pct, 0) + COALESCE(hard_pct, 0)
        + COALESCE(murrum_pct, 0) + COALESCE(rock_pct, 0) <= 100
    ),

  -- The two extra-lift shares together cannot be more than 100
  CONSTRAINT estimate_farm_pond_lift_check
    CHECK (COALESCE(lift1_pct, 0) + COALESCE(lift2_pct, 0) <= 100),

  CONSTRAINT estimate_farm_pond_estimate_fk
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

CREATE INDEX estimate_farm_pond_location_idx
  ON public.estimate_farm_pond(location_sps_code);
CREATE INDEX estimate_farm_pond_village_idx
  ON public.estimate_farm_pond(village_id);
CREATE INDEX estimate_farm_pond_soil_task_idx
  ON public.estimate_farm_pond(soil_transport_task_id);
CREATE INDEX estimate_farm_pond_task_idx
  ON public.estimate_farm_pond(transport_task_id);

-- ---------------------------------------------------------------------
-- 2. View: codes first, then names. Open this (not the table) to read
--    or export the data. Both transportation tasks are shown by number.
-- ---------------------------------------------------------------------

CREATE VIEW public.view_estimate_farm_pond AS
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
  t.flow_height_m,
  t.top_length_m,
  t.top_width_m,
  t.depth_m,
  t.side_slope,
  t.deduction_cum,
  t.labour_pct,
  t.soft_pct,
  t.hard_pct,
  t.murrum_pct,
  t.rock_pct,
  t.bund_length_m,
  t.dressing_width_m,
  t.dressing_thickness_m,
  t.soil_transport_pct,
  t.soil_lead_km,
  t.lift1_pct,
  t.lift2_pct,
  t.inlet_length_m,
  t.inlet_width_m,
  t.inlet_depth_m,
  t.outlet_width_m,
  t.outlet_depth_m,
  t.pitch_length_m,
  t.pitch_height_m,
  t.pitch_thickness_m,
  t.lead_km,
  t.transport_pct,
  t.soil_transport_task_id,
  sk.task_number AS soil_transport_task_number,
  t.transport_task_id,
  k.task_number AS transport_task_number
FROM public.estimate_farm_pond t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.watershed_structures s ON s.code = t.structure_code
LEFT JOIN public.watershed_sor_tasks sk ON sk.id = t.soil_transport_task_id
LEFT JOIN public.watershed_sor_tasks k ON k.id = t.transport_task_id;

COMMIT;
