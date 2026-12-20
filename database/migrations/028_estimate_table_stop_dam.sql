-- =====================================================================
-- Migration 028: Stop Dam (structure 105) on its own table.
--
-- WHAT THIS DOES
--   Saves Stop Dam estimates in the table estimate_stop_dam with one
--   column per field, instead of the JSON column
--   `watershed_estimates.inputs`. The Level Book rows go to the table
--   estimate_level_rows made in migration 027 (it already allows
--   structure 105). It follows the pattern of migrations 019 to 027. The
--   five transportation tasks (40 mm aggregate, 20 mm aggregate, coarse
--   sand, cement, excavated material) are real links to the SOR task
--   (watershed_sor_tasks). Estimates saved earlier are NOT copied: such an
--   estimate keeps opening from its old JSON until it is saved again, and
--   saving moves it to the new table.
--
--   The Adopted boxes of the D/S apron average width, the baffle wall
--   length, the wing wall lengths (D/S and U/S), the number of middle
--   piers and the length of the right end pier no longer exist: the
--   designed value is used. They have no column.
--
-- SECTIONS
--   1. estimate_stop_dam
--   2. View view_estimate_stop_dam (names next to the codes)
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- Take a database backup first (see docs/database.md, "Backup").
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. estimate_stop_dam (structure 105)
--    One row per estimate. A technical box left empty in a draft is
--    stored as NULL (never as 0). A box named "..._adopted_m" is for a
--    value that comes from a formula: empty = the designed value is used.
--    Everything calculated (design, quantities) is worked out on the
--    screen, not stored. The bench mark of the Level Book is kept here
--    (bm_bs, bm_rl); its rows are in estimate_level_rows.
-- ---------------------------------------------------------------------

CREATE TABLE public.estimate_stop_dam (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '105'),

  catchment_ha NUMERIC(14, 4)
    CHECK (catchment_ha >= 0 AND catchment_ha <= 1000000),
  dickens_c NUMERIC(14, 4)
    CHECK (dickens_c >= 0 AND dickens_c <= 1000000),
  nala_slope_pct NUMERIC(14, 4)
    CHECK (nala_slope_pct >= 0 AND nala_slope_pct <= 100),
  submergence_ha NUMERIC(14, 4)
    CHECK (submergence_ha >= 0 AND submergence_ha <= 100),
  command_ha NUMERIC(14, 4)
    CHECK (command_ha >= 0 AND command_ha <= 1000000),
  wells INTEGER
    CHECK (wells >= 0 AND wells <= 1000),
  tubewells INTEGER
    CHECK (tubewells >= 0 AND tubewells <= 1000),
  google_link TEXT
    CHECK (char_length(google_link) <= 500),
  gravity_rrm INTEGER
    CHECK (gravity_rrm IN (0, 1)),
  k_value NUMERIC(14, 4)
    CHECK (k_value >= 0 AND k_value <= 1000000),
  clear_length_m NUMERIC(14, 4)
    CHECK (clear_length_m >= 0 AND clear_length_m <= 1000000),
  clear_width_m NUMERIC(14, 4)
    CHECK (clear_width_m >= 0 AND clear_width_m <= 1000000),
  head_length_m NUMERIC(14, 4)
    CHECK (head_length_m >= 0 AND head_length_m <= 1000000),
  dam_height_m NUMERIC(14, 4)
    CHECK (dam_height_m >= 0 AND dam_height_m <= 1000000),
  top_width_adopted_m NUMERIC(14, 4)
    CHECK (top_width_adopted_m >= 0 AND top_width_adopted_m <= 1000000),
  bottom_width_adopted_m NUMERIC(14, 4)
    CHECK (bottom_width_adopted_m >= 0 AND bottom_width_adopted_m <= 1000000),
  foundation_depth_adopted_m NUMERIC(14, 4)
    CHECK (foundation_depth_adopted_m >= 0 AND foundation_depth_adopted_m <= 1000000),
  us_apron_length_adopted_m NUMERIC(14, 4)
    CHECK (us_apron_length_adopted_m >= 0 AND us_apron_length_adopted_m <= 1000000),
  us_apron_thickness_adopted_m NUMERIC(14, 4)
    CHECK (us_apron_thickness_adopted_m >= 0 AND us_apron_thickness_adopted_m <= 1000000),
  us_apron_width_m NUMERIC(14, 4)
    CHECK (us_apron_width_m >= 0 AND us_apron_width_m <= 1000000),
  ds_apron_length_adopted_m NUMERIC(14, 4)
    CHECK (ds_apron_length_adopted_m >= 0 AND ds_apron_length_adopted_m <= 1000000),
  ds_apron_thickness_adopted_m NUMERIC(14, 4)
    CHECK (ds_apron_thickness_adopted_m >= 0 AND ds_apron_thickness_adopted_m <= 1000000),
  baffle_height_m NUMERIC(14, 4)
    CHECK (baffle_height_m >= 0 AND baffle_height_m <= 1000000),
  baffle_thickness_m NUMERIC(14, 4)
    CHECK (baffle_thickness_m >= 0 AND baffle_thickness_m <= 1000000),
  baffle_depth_m NUMERIC(14, 4)
    CHECK (baffle_depth_m >= 0 AND baffle_depth_m <= 1000000),
  wing_angle_degree NUMERIC(14, 4)
    CHECK (wing_angle_degree >= 0 AND wing_angle_degree <= 80),
  wing_extension_m NUMERIC(14, 4)
    CHECK (wing_extension_m >= 0 AND wing_extension_m <= 1000000),
  wing_height_adopted_m NUMERIC(14, 4)
    CHECK (wing_height_adopted_m >= 0 AND wing_height_adopted_m <= 1000000),
  wing_ds_end_height_m NUMERIC(14, 4)
    CHECK (wing_ds_end_height_m >= 0 AND wing_ds_end_height_m <= 1000000),
  wing_us_end_height_m NUMERIC(14, 4)
    CHECK (wing_us_end_height_m >= 0 AND wing_us_end_height_m <= 1000000),
  wing_top_width_m NUMERIC(14, 4)
    CHECK (wing_top_width_m >= 0 AND wing_top_width_m <= 1000000),
  wing_bottom_width_m NUMERIC(14, 4)
    CHECK (wing_bottom_width_m >= 0 AND wing_bottom_width_m <= 1000000),
  wing_depth_m NUMERIC(14, 4)
    CHECK (wing_depth_m >= 0 AND wing_depth_m <= 1000000),
  key_length_left_m NUMERIC(14, 4)
    CHECK (key_length_left_m >= 0 AND key_length_left_m <= 1000000),
  key_length_right_m NUMERIC(14, 4)
    CHECK (key_length_right_m >= 0 AND key_length_right_m <= 1000000),
  key_top_width_m NUMERIC(14, 4)
    CHECK (key_top_width_m >= 0 AND key_top_width_m <= 1000000),
  key_bottom_width_m NUMERIC(14, 4)
    CHECK (key_bottom_width_m >= 0 AND key_bottom_width_m <= 1000000),
  key_height_m NUMERIC(14, 4)
    CHECK (key_height_m >= 0 AND key_height_m <= 1000000),
  key_depth_m NUMERIC(14, 4)
    CHECK (key_depth_m >= 0 AND key_depth_m <= 1000000),
  work_head_m NUMERIC(14, 4)
    CHECK (work_head_m >= 0 AND work_head_m <= 1000000),
  work_key_m NUMERIC(14, 4)
    CHECK (work_key_m >= 0 AND work_key_m <= 1000000),
  work_wing_m NUMERIC(14, 4)
    CHECK (work_wing_m >= 0 AND work_wing_m <= 1000000),
  work_baffle_m NUMERIC(14, 4)
    CHECK (work_baffle_m >= 0 AND work_baffle_m <= 1000000),
  nala_left_length_m NUMERIC(14, 4)
    CHECK (nala_left_length_m >= 0 AND nala_left_length_m <= 1000000),
  nala_left_width_m NUMERIC(14, 4)
    CHECK (nala_left_width_m >= 0 AND nala_left_width_m <= 1000000),
  nala_left_depth_m NUMERIC(14, 4)
    CHECK (nala_left_depth_m >= 0 AND nala_left_depth_m <= 1000000),
  nala_right_length_m NUMERIC(14, 4)
    CHECK (nala_right_length_m >= 0 AND nala_right_length_m <= 1000000),
  nala_right_width_m NUMERIC(14, 4)
    CHECK (nala_right_width_m >= 0 AND nala_right_width_m <= 1000000),
  nala_right_depth_m NUMERIC(14, 4)
    CHECK (nala_right_depth_m >= 0 AND nala_right_depth_m <= 1000000),
  gate_height_m NUMERIC(14, 4)
    CHECK (gate_height_m >= 0 AND gate_height_m <= 1000000),
  gate_count INTEGER
    CHECK (gate_count >= 0 AND gate_count <= 1000),
  shutter_count INTEGER
    CHECK (shutter_count >= 0 AND shutter_count <= 1000),
  end_piers INTEGER
    CHECK (end_piers >= 0 AND end_piers <= 1000),
  gate_width_m NUMERIC(14, 4)
    CHECK (gate_width_m >= 0 AND gate_width_m <= 1000000),
  middle_pier_length_m NUMERIC(14, 4)
    CHECK (middle_pier_length_m >= 0 AND middle_pier_length_m <= 1000000),
  left_end_pier_m NUMERIC(14, 4)
    CHECK (left_end_pier_m >= 0 AND left_end_pier_m <= 1000000),
  shutter_angles INTEGER
    CHECK (shutter_angles >= 0 AND shutter_angles <= 1000),
  bm_bs NUMERIC(14, 4)
    CHECK (bm_bs >= 0 AND bm_bs <= 1000000),
  bm_rl NUMERIC(14, 4)
    CHECK (bm_rl >= 0 AND bm_rl <= 100000),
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
  gl_pcc136_pct NUMERIC(14, 4)
    CHECK (gl_pcc136_pct >= 0 AND gl_pcc136_pct <= 100),
  gl_pcc124_pct NUMERIC(14, 4)
    CHECK (gl_pcc124_pct >= 0 AND gl_pcc124_pct <= 100),
  gl_rrm14_pct NUMERIC(14, 4)
    CHECK (gl_rrm14_pct >= 0 AND gl_rrm14_pct <= 100),
  gl_rrm15_pct NUMERIC(14, 4)
    CHECK (gl_rrm15_pct >= 0 AND gl_rrm15_pct <= 100),
  su_pcc136_pct NUMERIC(14, 4)
    CHECK (su_pcc136_pct >= 0 AND su_pcc136_pct <= 100),
  su_pcc124_pct NUMERIC(14, 4)
    CHECK (su_pcc124_pct >= 0 AND su_pcc124_pct <= 100),
  su_rrm14_pct NUMERIC(14, 4)
    CHECK (su_rrm14_pct >= 0 AND su_rrm14_pct <= 100),
  su_rrm15_pct NUMERIC(14, 4)
    CHECK (su_rrm15_pct >= 0 AND su_rrm15_pct <= 100),
  plaster14_pct NUMERIC(14, 4)
    CHECK (plaster14_pct >= 0 AND plaster14_pct <= 100),
  plaster15_pct NUMERIC(14, 4)
    CHECK (plaster15_pct >= 0 AND plaster15_pct <= 100),
  pointing_pct NUMERIC(14, 4)
    CHECK (pointing_pct >= 0 AND pointing_pct <= 1000000),
  agg40_km NUMERIC(14, 4)
    CHECK (agg40_km >= 0 AND agg40_km <= 1000000),
  agg40_pct NUMERIC(14, 4)
    CHECK (agg40_pct >= 0 AND agg40_pct <= 100),
  agg40_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),
  agg20_km NUMERIC(14, 4)
    CHECK (agg20_km >= 0 AND agg20_km <= 1000000),
  agg20_pct NUMERIC(14, 4)
    CHECK (agg20_pct >= 0 AND agg20_pct <= 100),
  agg20_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),
  sand_km NUMERIC(14, 4)
    CHECK (sand_km >= 0 AND sand_km <= 1000000),
  sand_pct NUMERIC(14, 4)
    CHECK (sand_pct >= 0 AND sand_pct <= 100),
  sand_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),
  cement_km NUMERIC(14, 4)
    CHECK (cement_km >= 0 AND cement_km <= 1000000),
  cement_pct NUMERIC(14, 4)
    CHECK (cement_pct >= 0 AND cement_pct <= 100),
  cement_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),
  exc_km NUMERIC(14, 4)
    CHECK (exc_km >= 0 AND exc_km <= 1000000),
  exc_pct NUMERIC(14, 4)
    CHECK (exc_pct >= 0 AND exc_pct <= 100),
  exc_task_id BIGINT
    REFERENCES public.watershed_sor_tasks(id),
  water_cum NUMERIC(14, 4)
    CHECK (water_cum >= 0 AND water_cum <= 1000000),

  -- Soft + hard + murrum + disintegrated rock cannot be more than 100
  -- (empty counts as 0)
  CONSTRAINT estimate_stop_dam_soil_check
    CHECK (
      COALESCE(soft_pct, 0) + COALESCE(hard_pct, 0)
        + COALESCE(murrum_pct, 0) + COALESCE(rock_pct, 0) <= 100
    ),
  CONSTRAINT estimate_stop_dam_gl_check
    CHECK (
      COALESCE(gl_pcc136_pct, 0) + COALESCE(gl_pcc124_pct, 0)
        + COALESCE(gl_rrm14_pct, 0) + COALESCE(gl_rrm15_pct, 0) <= 100
    ),
  CONSTRAINT estimate_stop_dam_su_check
    CHECK (
      COALESCE(su_pcc136_pct, 0) + COALESCE(su_pcc124_pct, 0)
        + COALESCE(su_rrm14_pct, 0) + COALESCE(su_rrm15_pct, 0) <= 100
    ),
  CONSTRAINT estimate_stop_dam_plaster_check
    CHECK (
      COALESCE(plaster14_pct, 0) + COALESCE(plaster15_pct, 0)
        + COALESCE(pointing_pct, 0) <= 100
    ),

  CONSTRAINT estimate_stop_dam_estimate_fk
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

CREATE INDEX estimate_stop_dam_location_idx
  ON public.estimate_stop_dam(location_sps_code);
CREATE INDEX estimate_stop_dam_village_idx
  ON public.estimate_stop_dam(village_id);
CREATE INDEX estimate_stop_dam_agg40_task_id_idx
  ON public.estimate_stop_dam(agg40_task_id);
CREATE INDEX estimate_stop_dam_agg20_task_id_idx
  ON public.estimate_stop_dam(agg20_task_id);
CREATE INDEX estimate_stop_dam_sand_task_id_idx
  ON public.estimate_stop_dam(sand_task_id);
CREATE INDEX estimate_stop_dam_cement_task_id_idx
  ON public.estimate_stop_dam(cement_task_id);
CREATE INDEX estimate_stop_dam_exc_task_id_idx
  ON public.estimate_stop_dam(exc_task_id);

-- ---------------------------------------------------------------------
-- 2. View: codes first, then names. Open this (not the table) to read
--    or export the data. The five transportation tasks are shown by
--    their number.
-- ---------------------------------------------------------------------

CREATE VIEW public.view_estimate_stop_dam AS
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
  t.submergence_ha,
  t.command_ha,
  t.wells,
  t.tubewells,
  t.google_link,
  t.gravity_rrm,
  t.k_value,
  t.clear_length_m,
  t.clear_width_m,
  t.head_length_m,
  t.dam_height_m,
  t.top_width_adopted_m,
  t.bottom_width_adopted_m,
  t.foundation_depth_adopted_m,
  t.us_apron_length_adopted_m,
  t.us_apron_thickness_adopted_m,
  t.us_apron_width_m,
  t.ds_apron_length_adopted_m,
  t.ds_apron_thickness_adopted_m,
  t.baffle_height_m,
  t.baffle_thickness_m,
  t.baffle_depth_m,
  t.wing_angle_degree,
  t.wing_extension_m,
  t.wing_height_adopted_m,
  t.wing_ds_end_height_m,
  t.wing_us_end_height_m,
  t.wing_top_width_m,
  t.wing_bottom_width_m,
  t.wing_depth_m,
  t.key_length_left_m,
  t.key_length_right_m,
  t.key_top_width_m,
  t.key_bottom_width_m,
  t.key_height_m,
  t.key_depth_m,
  t.work_head_m,
  t.work_key_m,
  t.work_wing_m,
  t.work_baffle_m,
  t.nala_left_length_m,
  t.nala_left_width_m,
  t.nala_left_depth_m,
  t.nala_right_length_m,
  t.nala_right_width_m,
  t.nala_right_depth_m,
  t.gate_height_m,
  t.gate_count,
  t.shutter_count,
  t.end_piers,
  t.gate_width_m,
  t.middle_pier_length_m,
  t.left_end_pier_m,
  t.shutter_angles,
  t.bm_bs,
  t.bm_rl,
  t.labour_pct,
  t.soft_pct,
  t.hard_pct,
  t.murrum_pct,
  t.rock_pct,
  t.gl_pcc136_pct,
  t.gl_pcc124_pct,
  t.gl_rrm14_pct,
  t.gl_rrm15_pct,
  t.su_pcc136_pct,
  t.su_pcc124_pct,
  t.su_rrm14_pct,
  t.su_rrm15_pct,
  t.plaster14_pct,
  t.plaster15_pct,
  t.pointing_pct,
  t.agg40_km,
  t.agg40_pct,
  t.agg40_task_id,
  t.agg20_km,
  t.agg20_pct,
  t.agg20_task_id,
  t.sand_km,
  t.sand_pct,
  t.sand_task_id,
  t.cement_km,
  t.cement_pct,
  t.cement_task_id,
  t.exc_km,
  t.exc_pct,
  t.exc_task_id,
  t.water_cum,
  k40.task_number AS agg40_task_number,
  k20.task_number AS agg20_task_number,
  ks.task_number AS sand_task_number,
  kc.task_number AS cement_task_number,
  ke.task_number AS exc_task_number
FROM public.estimate_stop_dam t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.watershed_structures s ON s.code = t.structure_code
LEFT JOIN public.watershed_sor_tasks k40 ON k40.id = t.agg40_task_id
LEFT JOIN public.watershed_sor_tasks k20 ON k20.id = t.agg20_task_id
LEFT JOIN public.watershed_sor_tasks ks ON ks.id = t.sand_task_id
LEFT JOIN public.watershed_sor_tasks kc ON kc.id = t.cement_task_id
LEFT JOIN public.watershed_sor_tasks ke ON ke.id = t.exc_task_id;

COMMIT;
