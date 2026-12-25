-- =====================================================================
-- Migration 027: Earthen Dam (structure 101) on its own tables.
--
-- WHAT THIS DOES
--   Saves Earthen Dam estimates in the table estimate_earthen_dam with one
--   column per field, and the Level Book in the table estimate_level_rows
--   (one row per reading; the same table will be used by Stop Dam later),
--   instead of the JSON column `watershed_estimates.inputs`. It follows the
--   pattern of migrations 019 to 026. The three transportation tasks
--   (extra lead, clay, stone) are real links to the SOR task
--   (watershed_sor_tasks). Estimates saved earlier are NOT copied: such an
--   estimate keeps opening from its old JSON until it is saved again, and
--   saving moves it to the new tables.
--
-- SECTIONS
--   1. estimate_earthen_dam
--   2. estimate_level_rows
--   3. Views view_estimate_earthen_dam and view_estimate_level_rows
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- Take a database backup first (see docs/database.md, "Backup").
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. estimate_earthen_dam (structure 101)
--    One row per estimate. A technical box left empty in a draft is
--    stored as NULL (never as 0). The Yes / No boxes (core wall, stone
--    pitching, grass turfing, rock toe) hold 1 = Yes or 0 = No; the "up
--    to" boxes hold 0 = FRL or 1 = MFL; empty = the default of the screen.
--    Everything calculated (levels, designed widths, quantities) is
--    worked out on the screen, not stored.
-- ---------------------------------------------------------------------

CREATE TABLE public.estimate_earthen_dam (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '101'),

  catchment_ha NUMERIC(14, 4)
    CHECK (catchment_ha >= 0 AND catchment_ha <= 1000000),
  dickens_c NUMERIC(14, 4)
    CHECK (dickens_c >= 0 AND dickens_c <= 1000),
  freeboard_m NUMERIC(14, 4)
    CHECK (freeboard_m >= 0 AND freeboard_m <= 100),
  settlement_pct NUMERIC(14, 4)
    CHECK (settlement_pct >= 0 AND settlement_pct <= 100),
  flow_depth_m NUMERIC(14, 4)
    CHECK (flow_depth_m >= 0 AND flow_depth_m <= 100),
  exit_width_adopted_m NUMERIC(14, 4)
    CHECK (exit_width_adopted_m >= 0 AND exit_width_adopted_m <= 10000),
  exit_length_m NUMERIC(14, 4)
    CHECK (exit_length_m >= 0 AND exit_length_m <= 10000),
  exit_depth_m NUMERIC(14, 4)
    CHECK (exit_depth_m >= 0 AND exit_depth_m <= 100),
  exit_soft_pct NUMERIC(14, 4)
    CHECK (exit_soft_pct >= 0 AND exit_soft_pct <= 100),
  exit_hard_pct NUMERIC(14, 4)
    CHECK (exit_hard_pct >= 0 AND exit_hard_pct <= 100),
  exit_murrum_pct NUMERIC(14, 4)
    CHECK (exit_murrum_pct >= 0 AND exit_murrum_pct <= 100),
  exit_cost_rs NUMERIC(14, 4)
    CHECK (exit_cost_rs >= 0 AND exit_cost_rs <= 1000000000),
  bm_bs NUMERIC(14, 4)
    CHECK (bm_bs >= 0 AND bm_bs <= 1000),
  bm_rl NUMERIC(14, 4)
    CHECK (bm_rl >= 0 AND bm_rl <= 100000),
  top_width_adopted_m NUMERIC(14, 4)
    CHECK (top_width_adopted_m >= 0 AND top_width_adopted_m <= 1000),
  us_slope NUMERIC(14, 4)
    CHECK (us_slope >= 0 AND us_slope <= 100),
  ds_slope NUMERIC(14, 4)
    CHECK (ds_slope >= 0 AND ds_slope <= 100),
  emb_soft_pct NUMERIC(14, 4)
    CHECK (emb_soft_pct >= 0 AND emb_soft_pct <= 100),
  emb_hard_pct NUMERIC(14, 4)
    CHECK (emb_hard_pct >= 0 AND emb_hard_pct <= 100),
  emb_murrum_pct NUMERIC(14, 4)
    CHECK (emb_murrum_pct >= 0 AND emb_murrum_pct <= 100),
  lead_pct NUMERIC(14, 4)
    CHECK (lead_pct >= 0 AND lead_pct <= 100),
  lead_km NUMERIC(14, 4)
    CHECK (lead_km >= 0 AND lead_km <= 1000),
  lead_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),
  lift1_pct NUMERIC(14, 4)
    CHECK (lift1_pct >= 0 AND lift1_pct <= 100),
  lift2_pct NUMERIC(14, 4)
    CHECK (lift2_pct >= 0 AND lift2_pct <= 100),
  lift3_pct NUMERIC(14, 4)
    CHECK (lift3_pct >= 0 AND lift3_pct <= 100),
  lift4_pct NUMERIC(14, 4)
    CHECK (lift4_pct >= 0 AND lift4_pct <= 100),
  water_adopted NUMERIC(14, 4)
    CHECK (water_adopted >= 0 AND water_adopted <= 1000),
  stripping_depth_m NUMERIC(14, 4)
    CHECK (stripping_depth_m >= 0 AND stripping_depth_m <= 100),
  trench_bottom_width_m NUMERIC(14, 4)
    CHECK (trench_bottom_width_m >= 0 AND trench_bottom_width_m <= 1000),
  trench_top_width_m NUMERIC(14, 4)
    CHECK (trench_top_width_m >= 0 AND trench_top_width_m <= 1000),
  trench_depth_pct_adopted NUMERIC(14, 4)
    CHECK (trench_depth_pct_adopted >= 0 AND trench_depth_pct_adopted <= 1000),
  trench_soft_pct NUMERIC(14, 4)
    CHECK (trench_soft_pct >= 0 AND trench_soft_pct <= 100),
  trench_hard_pct NUMERIC(14, 4)
    CHECK (trench_hard_pct >= 0 AND trench_hard_pct <= 100),
  trench_murrum_pct NUMERIC(14, 4)
    CHECK (trench_murrum_pct >= 0 AND trench_murrum_pct <= 100),
  clay_pct NUMERIC(14, 4)
    CHECK (clay_pct >= 0 AND clay_pct <= 100),
  clay_km NUMERIC(14, 4)
    CHECK (clay_km >= 0 AND clay_km <= 1000),
  clay_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),
  puddle_water NUMERIC(14, 4)
    CHECK (puddle_water >= 0 AND puddle_water <= 1000),
  core_yes INTEGER
    CHECK (core_yes IN (0, 1)),
  core_top INTEGER
    CHECK (core_top IN (0, 1)),
  core_top_width_m NUMERIC(14, 4)
    CHECK (core_top_width_m >= 0 AND core_top_width_m <= 1000),
  core_us_slope NUMERIC(14, 4)
    CHECK (core_us_slope >= 0 AND core_us_slope <= 100),
  core_ds_slope NUMERIC(14, 4)
    CHECK (core_ds_slope >= 0 AND core_ds_slope <= 100),
  pitch_yes INTEGER
    CHECK (pitch_yes IN (0, 1)),
  pitch_top INTEGER
    CHECK (pitch_top IN (0, 1)),
  pitch_thickness_m NUMERIC(14, 4)
    CHECK (pitch_thickness_m >= 0 AND pitch_thickness_m <= 100),
  stone_km NUMERIC(14, 4)
    CHECK (stone_km >= 0 AND stone_km <= 1000),
  stone_pct NUMERIC(14, 4)
    CHECK (stone_pct >= 0 AND stone_pct <= 100),
  stone_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),
  grass_yes INTEGER
    CHECK (grass_yes IN (0, 1)),
  seed_kg NUMERIC(14, 4)
    CHECK (seed_kg >= 0 AND seed_kg <= 1000000),
  rock_toe_yes INTEGER
    CHECK (rock_toe_yes IN (0, 1)),

  -- Soft + hard + murrum of each excavation cannot be more than 100
  -- (empty counts as 0; the rest is disintegrated rock)
  CONSTRAINT estimate_earthen_dam_exit_soil_check
    CHECK (
      COALESCE(exit_soft_pct, 0) + COALESCE(exit_hard_pct, 0)
        + COALESCE(exit_murrum_pct, 0) <= 100
    ),
  CONSTRAINT estimate_earthen_dam_emb_soil_check
    CHECK (
      COALESCE(emb_soft_pct, 0) + COALESCE(emb_hard_pct, 0)
        + COALESCE(emb_murrum_pct, 0) <= 100
    ),
  CONSTRAINT estimate_earthen_dam_trench_soil_check
    CHECK (
      COALESCE(trench_soft_pct, 0) + COALESCE(trench_hard_pct, 0)
        + COALESCE(trench_murrum_pct, 0) <= 100
    ),

  -- The four extra-lift shares together cannot be more than 100
  CONSTRAINT estimate_earthen_dam_lift_check
    CHECK (
      COALESCE(lift1_pct, 0) + COALESCE(lift2_pct, 0)
        + COALESCE(lift3_pct, 0) + COALESCE(lift4_pct, 0) <= 100
    ),

  CONSTRAINT estimate_earthen_dam_estimate_fk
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

CREATE INDEX estimate_earthen_dam_location_idx
  ON public.estimate_earthen_dam(location_sps_code);
CREATE INDEX estimate_earthen_dam_village_idx
  ON public.estimate_earthen_dam(village_id);
CREATE INDEX estimate_earthen_dam_lead_task_id_idx
  ON public.estimate_earthen_dam(lead_task_id);
CREATE INDEX estimate_earthen_dam_clay_task_id_idx
  ON public.estimate_earthen_dam(clay_task_id);
CREATE INDEX estimate_earthen_dam_stone_task_id_idx
  ON public.estimate_earthen_dam(stone_task_id);

-- ---------------------------------------------------------------------
-- 2. estimate_level_rows: the Level Book (cross section of the nala).
--    One row per point, kept in order by row_no (1, 2, 3 ...; at most
--    100). The bench mark (BS and RL) is not a row: it is kept in
--    estimate_earthen_dam (bm_bs, bm_rl). BS = back sight, IS =
--    intermediate sight, FS = fore sight; a box can stay empty (a change
--    point has both FS and BS). The server (not the table) checks that the
--    chainage grows from row to row. Made for Earthen Dam (101) and Stop
--    Dam (105); only 101 uses it today.
-- ---------------------------------------------------------------------

CREATE TABLE public.estimate_level_rows (
  -- Filter columns (filled by the server)
  estimate_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code IN ('101', '105')),

  row_no INTEGER NOT NULL
    CHECK (row_no >= 1 AND row_no <= 100),
  chainage_m NUMERIC(14, 4)
    CHECK (chainage_m >= 0 AND chainage_m <= 100000),
  bs_m NUMERIC(14, 4)
    CHECK (bs_m >= 0 AND bs_m <= 100000),
  is_m NUMERIC(14, 4)
    CHECK (is_m >= 0 AND is_m <= 100000),
  fs_m NUMERIC(14, 4)
    CHECK (fs_m >= 0 AND fs_m <= 100000),

  PRIMARY KEY (estimate_id, row_no),

  CONSTRAINT estimate_level_rows_estimate_fk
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

CREATE INDEX estimate_level_rows_location_idx
  ON public.estimate_level_rows(location_sps_code);
CREATE INDEX estimate_level_rows_village_idx
  ON public.estimate_level_rows(village_id);

-- ---------------------------------------------------------------------
-- 3. Views: codes first, then names. Open these (not the tables) to read
--    or export the data. The three transportation tasks are shown by
--    their number.
-- ---------------------------------------------------------------------

CREATE VIEW public.view_estimate_earthen_dam AS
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
  t.freeboard_m,
  t.settlement_pct,
  t.flow_depth_m,
  t.exit_width_adopted_m,
  t.exit_length_m,
  t.exit_depth_m,
  t.exit_soft_pct,
  t.exit_hard_pct,
  t.exit_murrum_pct,
  t.exit_cost_rs,
  t.bm_bs,
  t.bm_rl,
  t.top_width_adopted_m,
  t.us_slope,
  t.ds_slope,
  t.emb_soft_pct,
  t.emb_hard_pct,
  t.emb_murrum_pct,
  t.lead_pct,
  t.lead_km,
  t.lead_task_id,
  t.lift1_pct,
  t.lift2_pct,
  t.lift3_pct,
  t.lift4_pct,
  t.water_adopted,
  t.stripping_depth_m,
  t.trench_bottom_width_m,
  t.trench_top_width_m,
  t.trench_depth_pct_adopted,
  t.trench_soft_pct,
  t.trench_hard_pct,
  t.trench_murrum_pct,
  t.clay_pct,
  t.clay_km,
  t.clay_task_id,
  t.puddle_water,
  t.core_yes,
  t.core_top,
  t.core_top_width_m,
  t.core_us_slope,
  t.core_ds_slope,
  t.pitch_yes,
  t.pitch_top,
  t.pitch_thickness_m,
  t.stone_km,
  t.stone_pct,
  t.stone_task_id,
  t.grass_yes,
  t.seed_kg,
  t.rock_toe_yes,
  lk.task_number AS lead_task_number,
  ck.task_number AS clay_task_number,
  sk.task_number AS stone_task_number
FROM public.estimate_earthen_dam t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.watershed_structures s ON s.code = t.structure_code
LEFT JOIN public.watershed_sor_tasks lk ON lk.id = t.lead_task_id
LEFT JOIN public.watershed_sor_tasks ck ON ck.id = t.clay_task_id
LEFT JOIN public.watershed_sor_tasks sk ON sk.id = t.stone_task_id;

CREATE VIEW public.view_estimate_level_rows AS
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
  r.bs_m,
  r.is_m,
  r.fs_m
FROM public.estimate_level_rows r
JOIN public.watershed_estimates e ON e.id = r.estimate_id
JOIN public.locations l ON l.sps_code = r.location_sps_code
JOIN public.villages v ON v.id = r.village_id
JOIN public.watershed_structures s ON s.code = r.structure_code;

COMMIT;
