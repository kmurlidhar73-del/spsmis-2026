-- =====================================================================
-- Migration 059: Structure Entry Technical Details (Actual) for
--   101 Earthen Dam   -> structure_earthen_dam   (2 pages)
--   103 Farm Pond     -> structure_farm_pond     (3 pages)
--   105 Stop Dam      -> structure_stop_dam      (3 pages)
--   205 Gabion        -> structure_gabion        (2 pages)
-- and new information-only boxes on three ESTIMATE tables:
--   estimate_earthen_dam : submergence area, storage capacity, wells, borewells
--   estimate_farm_pond   : the same, plus the bund details (top width,
--                          height, slopes, levels, core wall, cut-off trench)
--   estimate_stop_dam    : the four levels (its storage capacity is already
--                          calculated in the estimate)
--
-- Only ACTUAL numbers are stored here. The ESTIMATED numbers are read from
-- the sanctioned estimate. Maximum flood level (Earthen Dam), height and base
-- width, irrigation potential, depth of flow, bottom length and width of the
-- dugout are calculated on the screen, not stored. The new estimate boxes
-- are for information: they change no quantity and no cost. Estimates saved
-- earlier keep them empty (NULL). Nothing is deleted. Run it once
-- (server/run-migration.cjs does this).
-- =====================================================================

BEGIN;

-- New information boxes of estimate_earthen_dam
ALTER TABLE public.estimate_earthen_dam ADD COLUMN submergence_ha NUMERIC(14, 4)
  CHECK (submergence_ha >= 0 AND submergence_ha <= 1000000);
ALTER TABLE public.estimate_earthen_dam ADD COLUMN storage_cum NUMERIC(14, 4)
  CHECK (storage_cum >= 0 AND storage_cum <= 1000000000);
ALTER TABLE public.estimate_earthen_dam ADD COLUMN wells INTEGER
  CHECK (wells >= 0 AND wells <= 100000);
ALTER TABLE public.estimate_earthen_dam ADD COLUMN borewells INTEGER
  CHECK (borewells >= 0 AND borewells <= 100000);

-- New information boxes of estimate_farm_pond
ALTER TABLE public.estimate_farm_pond ADD COLUMN submergence_ha NUMERIC(14, 4)
  CHECK (submergence_ha >= 0 AND submergence_ha <= 1000000);
ALTER TABLE public.estimate_farm_pond ADD COLUMN storage_cum NUMERIC(14, 4)
  CHECK (storage_cum >= 0 AND storage_cum <= 1000000000);
ALTER TABLE public.estimate_farm_pond ADD COLUMN wells INTEGER
  CHECK (wells >= 0 AND wells <= 100000);
ALTER TABLE public.estimate_farm_pond ADD COLUMN borewells INTEGER
  CHECK (borewells >= 0 AND borewells <= 100000);
ALTER TABLE public.estimate_farm_pond ADD COLUMN bund_top_width_m NUMERIC(14, 4)
  CHECK (bund_top_width_m >= 0 AND bund_top_width_m <= 1000);
ALTER TABLE public.estimate_farm_pond ADD COLUMN bund_height_m NUMERIC(14, 4)
  CHECK (bund_height_m >= 0 AND bund_height_m <= 100);
ALTER TABLE public.estimate_farm_pond ADD COLUMN us_slope NUMERIC(14, 4)
  CHECK (us_slope >= 0 AND us_slope <= 100);
ALTER TABLE public.estimate_farm_pond ADD COLUMN ds_slope NUMERIC(14, 4)
  CHECK (ds_slope >= 0 AND ds_slope <= 100);
ALTER TABLE public.estimate_farm_pond ADD COLUMN free_board_m NUMERIC(14, 4)
  CHECK (free_board_m >= 0 AND free_board_m <= 100);
ALTER TABLE public.estimate_farm_pond ADD COLUMN max_flood_level_m NUMERIC(14, 4)
  CHECK (max_flood_level_m >= 0 AND max_flood_level_m <= 100000);
ALTER TABLE public.estimate_farm_pond ADD COLUMN full_reservoir_level_m NUMERIC(14, 4)
  CHECK (full_reservoir_level_m >= 0 AND full_reservoir_level_m <= 100000);
ALTER TABLE public.estimate_farm_pond ADD COLUMN core_wall_width_m NUMERIC(14, 4)
  CHECK (core_wall_width_m >= 0 AND core_wall_width_m <= 1000);
ALTER TABLE public.estimate_farm_pond ADD COLUMN cutoff_depth_m NUMERIC(14, 4)
  CHECK (cutoff_depth_m >= 0 AND cutoff_depth_m <= 100);

-- New information boxes of estimate_stop_dam
ALTER TABLE public.estimate_stop_dam ADD COLUMN top_bund_level_m NUMERIC(14, 4)
  CHECK (top_bund_level_m >= 0 AND top_bund_level_m <= 100000);
ALTER TABLE public.estimate_stop_dam ADD COLUMN free_board_m NUMERIC(14, 4)
  CHECK (free_board_m >= 0 AND free_board_m <= 100);
ALTER TABLE public.estimate_stop_dam ADD COLUMN max_flood_level_m NUMERIC(14, 4)
  CHECK (max_flood_level_m >= 0 AND max_flood_level_m <= 100000);
ALTER TABLE public.estimate_stop_dam ADD COLUMN full_reservoir_level_m NUMERIC(14, 4)
  CHECK (full_reservoir_level_m >= 0 AND full_reservoir_level_m <= 100000);

-- ---------------------------------------------------------------------
-- 101 Earthen Dam
-- ---------------------------------------------------------------------
CREATE TABLE public.structure_earthen_dam (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '101'),

  catchment_ha NUMERIC(14, 4)
    CHECK (catchment_ha >= 0 AND catchment_ha <= 1000000),
  top_bund_level_m NUMERIC(14, 4)
    CHECK (top_bund_level_m >= 0 AND top_bund_level_m <= 100000),
  free_board_m NUMERIC(14, 4)
    CHECK (free_board_m >= 0 AND free_board_m <= 100),
  full_reservoir_level_m NUMERIC(14, 4)
    CHECK (full_reservoir_level_m >= 0 AND full_reservoir_level_m <= 100000),
  stream_bed_level_m NUMERIC(14, 4)
    CHECK (stream_bed_level_m >= 0 AND stream_bed_level_m <= 100000),
  submergence_ha NUMERIC(14, 4)
    CHECK (submergence_ha >= 0 AND submergence_ha <= 1000000),
  storage_cum NUMERIC(14, 4)
    CHECK (storage_cum >= 0 AND storage_cum <= 1000000000),
  wells INTEGER
    CHECK (wells >= 0 AND wells <= 100000),
  borewells INTEGER
    CHECK (borewells >= 0 AND borewells <= 100000),
  google_link TEXT
    CHECK (char_length(google_link) <= 500),
  dam_length_m NUMERIC(14, 4)
    CHECK (dam_length_m >= 0 AND dam_length_m <= 100000),
  top_width_m NUMERIC(14, 4)
    CHECK (top_width_m >= 0 AND top_width_m <= 1000),
  us_slope NUMERIC(14, 4)
    CHECK (us_slope >= 0 AND us_slope <= 100),
  ds_slope NUMERIC(14, 4)
    CHECK (ds_slope >= 0 AND ds_slope <= 100),
  core_wall_width_m NUMERIC(14, 4)
    CHECK (core_wall_width_m >= 0 AND core_wall_width_m <= 1000),
  cutoff_depth_m NUMERIC(14, 4)
    CHECK (cutoff_depth_m >= 0 AND cutoff_depth_m <= 100),
  exit_width_m NUMERIC(14, 4)
    CHECK (exit_width_m >= 0 AND exit_width_m <= 10000),
  exit_length_m NUMERIC(14, 4)
    CHECK (exit_length_m >= 0 AND exit_length_m <= 10000),

  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_earthen_dam_estimate_fk
    FOREIGN KEY (estimate_id, structure_code, location_sps_code, village_id, village_census_code)
    REFERENCES public.watershed_estimates (id, structure_code, location_sps_code, village_id, village_census_code)
    ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX structure_earthen_dam_location_idx ON public.structure_earthen_dam(location_sps_code);
CREATE INDEX structure_earthen_dam_village_idx ON public.structure_earthen_dam(village_id);

CREATE VIEW public.view_structure_earthen_dam AS
SELECT
  t.location_sps_code, l.name AS location_name, p.name AS panchayat_name,
  t.village_census_code, v.name AS village_name,
  t.structure_code, s.name AS structure_name,
  t.estimate_id, public.estimate_display_code(t.estimate_id) AS estimate_number,
  e.project_id, e.project_name, e.work_name,
  t.catchment_ha, t.top_bund_level_m, t.free_board_m, t.full_reservoir_level_m,
  t.stream_bed_level_m, t.submergence_ha, t.storage_cum, t.wells,
  t.borewells, t.google_link, t.dam_length_m, t.top_width_m,
  t.us_slope, t.ds_slope, t.core_wall_width_m, t.cutoff_depth_m,
  t.exit_width_m, t.exit_length_m,
  t.updated_at
FROM public.structure_earthen_dam t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

-- ---------------------------------------------------------------------
-- 103 Farm Pond
-- ---------------------------------------------------------------------
CREATE TABLE public.structure_farm_pond (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '103'),

  catchment_ha NUMERIC(14, 4)
    CHECK (catchment_ha >= 0 AND catchment_ha <= 1000000),
  average_slope_pct NUMERIC(14, 4)
    CHECK (average_slope_pct >= 0 AND average_slope_pct <= 100),
  flow_depth_m NUMERIC(14, 4)
    CHECK (flow_depth_m >= 0 AND flow_depth_m <= 100),
  inlet_length_m NUMERIC(14, 4)
    CHECK (inlet_length_m >= 0 AND inlet_length_m <= 10000),
  outlet_length_m NUMERIC(14, 4)
    CHECK (outlet_length_m >= 0 AND outlet_length_m <= 10000),
  submergence_ha NUMERIC(14, 4)
    CHECK (submergence_ha >= 0 AND submergence_ha <= 1000000),
  storage_cum NUMERIC(14, 4)
    CHECK (storage_cum >= 0 AND storage_cum <= 1000000000),
  wells INTEGER
    CHECK (wells >= 0 AND wells <= 100000),
  borewells INTEGER
    CHECK (borewells >= 0 AND borewells <= 100000),
  google_link TEXT
    CHECK (char_length(google_link) <= 500),
  bund_length_m NUMERIC(14, 4)
    CHECK (bund_length_m >= 0 AND bund_length_m <= 100000),
  bund_top_width_m NUMERIC(14, 4)
    CHECK (bund_top_width_m >= 0 AND bund_top_width_m <= 1000),
  bund_height_m NUMERIC(14, 4)
    CHECK (bund_height_m >= 0 AND bund_height_m <= 100),
  us_slope NUMERIC(14, 4)
    CHECK (us_slope >= 0 AND us_slope <= 100),
  ds_slope NUMERIC(14, 4)
    CHECK (ds_slope >= 0 AND ds_slope <= 100),
  free_board_m NUMERIC(14, 4)
    CHECK (free_board_m >= 0 AND free_board_m <= 100),
  max_flood_level_m NUMERIC(14, 4)
    CHECK (max_flood_level_m >= 0 AND max_flood_level_m <= 100000),
  full_reservoir_level_m NUMERIC(14, 4)
    CHECK (full_reservoir_level_m >= 0 AND full_reservoir_level_m <= 100000),
  core_wall_width_m NUMERIC(14, 4)
    CHECK (core_wall_width_m >= 0 AND core_wall_width_m <= 1000),
  cutoff_depth_m NUMERIC(14, 4)
    CHECK (cutoff_depth_m >= 0 AND cutoff_depth_m <= 100),
  top_length_m NUMERIC(14, 4)
    CHECK (top_length_m >= 0 AND top_length_m <= 10000),
  top_width_m NUMERIC(14, 4)
    CHECK (top_width_m >= 0 AND top_width_m <= 10000),
  total_depth_m NUMERIC(14, 4)
    CHECK (total_depth_m >= 0 AND total_depth_m <= 100),
  side_slope NUMERIC(14, 4)
    CHECK (side_slope >= 0 AND side_slope <= 100),

  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_farm_pond_estimate_fk
    FOREIGN KEY (estimate_id, structure_code, location_sps_code, village_id, village_census_code)
    REFERENCES public.watershed_estimates (id, structure_code, location_sps_code, village_id, village_census_code)
    ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX structure_farm_pond_location_idx ON public.structure_farm_pond(location_sps_code);
CREATE INDEX structure_farm_pond_village_idx ON public.structure_farm_pond(village_id);

CREATE VIEW public.view_structure_farm_pond AS
SELECT
  t.location_sps_code, l.name AS location_name, p.name AS panchayat_name,
  t.village_census_code, v.name AS village_name,
  t.structure_code, s.name AS structure_name,
  t.estimate_id, public.estimate_display_code(t.estimate_id) AS estimate_number,
  e.project_id, e.project_name, e.work_name,
  t.catchment_ha, t.average_slope_pct, t.flow_depth_m, t.inlet_length_m,
  t.outlet_length_m, t.submergence_ha, t.storage_cum, t.wells,
  t.borewells, t.google_link, t.bund_length_m, t.bund_top_width_m,
  t.bund_height_m, t.us_slope, t.ds_slope, t.free_board_m,
  t.max_flood_level_m, t.full_reservoir_level_m, t.core_wall_width_m, t.cutoff_depth_m,
  t.top_length_m, t.top_width_m, t.total_depth_m, t.side_slope,
  t.updated_at
FROM public.structure_farm_pond t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

-- ---------------------------------------------------------------------
-- 105 Stop Dam
-- ---------------------------------------------------------------------
CREATE TABLE public.structure_stop_dam (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '105'),

  catchment_ha NUMERIC(14, 4)
    CHECK (catchment_ha >= 0 AND catchment_ha <= 1000000),
  bed_slope_pct NUMERIC(14, 4)
    CHECK (bed_slope_pct >= 0 AND bed_slope_pct <= 100),
  top_bund_level_m NUMERIC(14, 4)
    CHECK (top_bund_level_m >= 0 AND top_bund_level_m <= 100000),
  free_board_m NUMERIC(14, 4)
    CHECK (free_board_m >= 0 AND free_board_m <= 100),
  max_flood_level_m NUMERIC(14, 4)
    CHECK (max_flood_level_m >= 0 AND max_flood_level_m <= 100000),
  full_reservoir_level_m NUMERIC(14, 4)
    CHECK (full_reservoir_level_m >= 0 AND full_reservoir_level_m <= 100000),
  submergence_ha NUMERIC(14, 4)
    CHECK (submergence_ha >= 0 AND submergence_ha <= 1000000),
  storage_cum NUMERIC(14, 4)
    CHECK (storage_cum >= 0 AND storage_cum <= 1000000000),
  wells INTEGER
    CHECK (wells >= 0 AND wells <= 100000),
  borewells INTEGER
    CHECK (borewells >= 0 AND borewells <= 100000),
  google_link TEXT
    CHECK (char_length(google_link) <= 500),
  foundation_length_m NUMERIC(14, 4)
    CHECK (foundation_length_m >= 0 AND foundation_length_m <= 10000),
  foundation_top_width_m NUMERIC(14, 4)
    CHECK (foundation_top_width_m >= 0 AND foundation_top_width_m <= 1000),
  foundation_bottom_width_m NUMERIC(14, 4)
    CHECK (foundation_bottom_width_m >= 0 AND foundation_bottom_width_m <= 1000),
  foundation_depth_m NUMERIC(14, 4)
    CHECK (foundation_depth_m >= 0 AND foundation_depth_m <= 100),
  head_length_m NUMERIC(14, 4)
    CHECK (head_length_m >= 0 AND head_length_m <= 10000),
  head_top_width_m NUMERIC(14, 4)
    CHECK (head_top_width_m >= 0 AND head_top_width_m <= 1000),
  head_bottom_width_m NUMERIC(14, 4)
    CHECK (head_bottom_width_m >= 0 AND head_bottom_width_m <= 1000),
  head_height_m NUMERIC(14, 4)
    CHECK (head_height_m >= 0 AND head_height_m <= 100),
  gate_openings INTEGER
    CHECK (gate_openings >= 0 AND gate_openings <= 1000),
  gate_shutters INTEGER
    CHECK (gate_shutters >= 0 AND gate_shutters <= 1000),
  gate_width_m NUMERIC(14, 4)
    CHECK (gate_width_m >= 0 AND gate_width_m <= 1000),
  gate_height_m NUMERIC(14, 4)
    CHECK (gate_height_m >= 0 AND gate_height_m <= 100),
  wing_us_length_m NUMERIC(14, 4)
    CHECK (wing_us_length_m >= 0 AND wing_us_length_m <= 10000),
  wing_ds_length_m NUMERIC(14, 4)
    CHECK (wing_ds_length_m >= 0 AND wing_ds_length_m <= 10000),
  wing_top_width_m NUMERIC(14, 4)
    CHECK (wing_top_width_m >= 0 AND wing_top_width_m <= 1000),
  wing_bottom_width_m NUMERIC(14, 4)
    CHECK (wing_bottom_width_m >= 0 AND wing_bottom_width_m <= 1000),
  wing_height_m NUMERIC(14, 4)
    CHECK (wing_height_m >= 0 AND wing_height_m <= 100),
  key_left_length_m NUMERIC(14, 4)
    CHECK (key_left_length_m >= 0 AND key_left_length_m <= 10000),
  key_right_length_m NUMERIC(14, 4)
    CHECK (key_right_length_m >= 0 AND key_right_length_m <= 10000),
  key_top_width_m NUMERIC(14, 4)
    CHECK (key_top_width_m >= 0 AND key_top_width_m <= 1000),
  key_bottom_width_m NUMERIC(14, 4)
    CHECK (key_bottom_width_m >= 0 AND key_bottom_width_m <= 1000),
  key_height_m NUMERIC(14, 4)
    CHECK (key_height_m >= 0 AND key_height_m <= 100),
  us_apron_length_m NUMERIC(14, 4)
    CHECK (us_apron_length_m >= 0 AND us_apron_length_m <= 10000),
  us_apron_width_m NUMERIC(14, 4)
    CHECK (us_apron_width_m >= 0 AND us_apron_width_m <= 10000),
  us_apron_thickness_m NUMERIC(14, 4)
    CHECK (us_apron_thickness_m >= 0 AND us_apron_thickness_m <= 100),
  ds_apron_length_m NUMERIC(14, 4)
    CHECK (ds_apron_length_m >= 0 AND ds_apron_length_m <= 10000),
  ds_apron_width_m NUMERIC(14, 4)
    CHECK (ds_apron_width_m >= 0 AND ds_apron_width_m <= 10000),
  ds_apron_thickness_m NUMERIC(14, 4)
    CHECK (ds_apron_thickness_m >= 0 AND ds_apron_thickness_m <= 100),
  toe_length_m NUMERIC(14, 4)
    CHECK (toe_length_m >= 0 AND toe_length_m <= 10000),
  toe_thickness_m NUMERIC(14, 4)
    CHECK (toe_thickness_m >= 0 AND toe_thickness_m <= 100),
  toe_height_m NUMERIC(14, 4)
    CHECK (toe_height_m >= 0 AND toe_height_m <= 100),
  toe_depth_m NUMERIC(14, 4)
    CHECK (toe_depth_m >= 0 AND toe_depth_m <= 100),

  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_stop_dam_estimate_fk
    FOREIGN KEY (estimate_id, structure_code, location_sps_code, village_id, village_census_code)
    REFERENCES public.watershed_estimates (id, structure_code, location_sps_code, village_id, village_census_code)
    ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX structure_stop_dam_location_idx ON public.structure_stop_dam(location_sps_code);
CREATE INDEX structure_stop_dam_village_idx ON public.structure_stop_dam(village_id);

CREATE VIEW public.view_structure_stop_dam AS
SELECT
  t.location_sps_code, l.name AS location_name, p.name AS panchayat_name,
  t.village_census_code, v.name AS village_name,
  t.structure_code, s.name AS structure_name,
  t.estimate_id, public.estimate_display_code(t.estimate_id) AS estimate_number,
  e.project_id, e.project_name, e.work_name,
  t.catchment_ha, t.bed_slope_pct, t.top_bund_level_m, t.free_board_m,
  t.max_flood_level_m, t.full_reservoir_level_m, t.submergence_ha, t.storage_cum,
  t.wells, t.borewells, t.google_link, t.foundation_length_m,
  t.foundation_top_width_m, t.foundation_bottom_width_m, t.foundation_depth_m, t.head_length_m,
  t.head_top_width_m, t.head_bottom_width_m, t.head_height_m, t.gate_openings,
  t.gate_shutters, t.gate_width_m, t.gate_height_m, t.wing_us_length_m,
  t.wing_ds_length_m, t.wing_top_width_m, t.wing_bottom_width_m, t.wing_height_m,
  t.key_left_length_m, t.key_right_length_m, t.key_top_width_m, t.key_bottom_width_m,
  t.key_height_m, t.us_apron_length_m, t.us_apron_width_m, t.us_apron_thickness_m,
  t.ds_apron_length_m, t.ds_apron_width_m, t.ds_apron_thickness_m, t.toe_length_m,
  t.toe_thickness_m, t.toe_height_m, t.toe_depth_m,
  t.updated_at
FROM public.structure_stop_dam t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

-- ---------------------------------------------------------------------
-- 205 Gabion
-- ---------------------------------------------------------------------
CREATE TABLE public.structure_gabion (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '205'),

  catchment_ha NUMERIC(14, 4)
    CHECK (catchment_ha >= 0 AND catchment_ha <= 1000000),
  nala_slope_pct NUMERIC(14, 4)
    CHECK (nala_slope_pct >= 0 AND nala_slope_pct <= 100),
  box_width_m NUMERIC(14, 4)
    CHECK (box_width_m >= 0 AND box_width_m <= 100),
  google_link TEXT
    CHECK (char_length(google_link) <= 500),
  head_length_m NUMERIC(14, 4)
    CHECK (head_length_m >= 0 AND head_length_m <= 10000),
  head_height_m NUMERIC(14, 4)
    CHECK (head_height_m >= 0 AND head_height_m <= 100),
  key_left_length_m NUMERIC(14, 4)
    CHECK (key_left_length_m >= 0 AND key_left_length_m <= 10000),
  key_right_length_m NUMERIC(14, 4)
    CHECK (key_right_length_m >= 0 AND key_right_length_m <= 10000),
  key_height_m NUMERIC(14, 4)
    CHECK (key_height_m >= 0 AND key_height_m <= 100),
  side_length_m NUMERIC(14, 4)
    CHECK (side_length_m >= 0 AND side_length_m <= 10000),
  side_height_m NUMERIC(14, 4)
    CHECK (side_height_m >= 0 AND side_height_m <= 100),
  apron_length_m NUMERIC(14, 4)
    CHECK (apron_length_m >= 0 AND apron_length_m <= 10000),
  apron_width_m NUMERIC(14, 4)
    CHECK (apron_width_m >= 0 AND apron_width_m <= 10000),
  apron_thickness_m NUMERIC(14, 4)
    CHECK (apron_thickness_m >= 0 AND apron_thickness_m <= 100),
  foundation_depth_m NUMERIC(14, 4)
    CHECK (foundation_depth_m >= 0 AND foundation_depth_m <= 100),
  gi_wire_sqm NUMERIC(14, 4)
    CHECK (gi_wire_sqm >= 0 AND gi_wire_sqm <= 100000000),
  lead_km NUMERIC(14, 4)
    CHECK (lead_km >= 0 AND lead_km <= 1000),

  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_gabion_estimate_fk
    FOREIGN KEY (estimate_id, structure_code, location_sps_code, village_id, village_census_code)
    REFERENCES public.watershed_estimates (id, structure_code, location_sps_code, village_id, village_census_code)
    ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX structure_gabion_location_idx ON public.structure_gabion(location_sps_code);
CREATE INDEX structure_gabion_village_idx ON public.structure_gabion(village_id);

CREATE VIEW public.view_structure_gabion AS
SELECT
  t.location_sps_code, l.name AS location_name, p.name AS panchayat_name,
  t.village_census_code, v.name AS village_name,
  t.structure_code, s.name AS structure_name,
  t.estimate_id, public.estimate_display_code(t.estimate_id) AS estimate_number,
  e.project_id, e.project_name, e.work_name,
  t.catchment_ha, t.nala_slope_pct, t.box_width_m, t.google_link,
  t.head_length_m, t.head_height_m, t.key_left_length_m, t.key_right_length_m,
  t.key_height_m, t.side_length_m, t.side_height_m, t.apron_length_m,
  t.apron_width_m, t.apron_thickness_m, t.foundation_depth_m, t.gi_wire_sqm,
  t.lead_km,
  t.updated_at
FROM public.structure_gabion t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

COMMIT;
