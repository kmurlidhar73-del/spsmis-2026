-- =====================================================================
-- Migration 056: Structure Entry Technical Details for the two farm bunds
--   203 Earthen Farm Bunding  -> structure_earthen_farm_bunding
--   211 Stone Farm Bunding    -> structure_stone_farm_bunding
--
-- WHAT THIS DOES
--   Saves the ACTUAL technical numbers of the structure after it is built:
--   Gross area, Top width, US slope, DS slope, Height, Average slope of
--   field (and Number of outlets for the Earthen Farm Bund). The ESTIMATED
--   numbers are never copied here: they are always read from the
--   sanctioned estimate.
--
-- CALCULATED, NOT STORED
--   Base width (Top width + (US slope + DS slope) x Height) and the Total
--   length (the sum of the lengths of the Participants).
--
-- Same filter columns as the other structure tables: estimate_id (the
-- ORIGINAL estimate), location_sps_code, village_census_code, village_id,
-- structure_code. The server fills them. Nothing is deleted.
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- =====================================================================

BEGIN;

CREATE TABLE public.structure_earthen_farm_bunding (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '203'),

  -- Actual numbers (typed after construction). A box left empty is NULL.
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
  average_slope_pct NUMERIC(14, 4)
    CHECK (average_slope_pct >= 0 AND average_slope_pct <= 100),
  outlet_number INTEGER
    CHECK (outlet_number >= 0 AND outlet_number <= 100000),

  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_earthen_farm_bunding_estimate_fk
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

CREATE INDEX structure_earthen_farm_bunding_location_idx
  ON public.structure_earthen_farm_bunding(location_sps_code);
CREATE INDEX structure_earthen_farm_bunding_village_idx
  ON public.structure_earthen_farm_bunding(village_id);

CREATE TABLE public.structure_stone_farm_bunding (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '211'),

  -- Actual numbers (typed after construction). A box left empty is NULL.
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
  average_slope_pct NUMERIC(14, 4)
    CHECK (average_slope_pct >= 0 AND average_slope_pct <= 100),

  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_stone_farm_bunding_estimate_fk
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

CREATE INDEX structure_stone_farm_bunding_location_idx
  ON public.structure_stone_farm_bunding(location_sps_code);
CREATE INDEX structure_stone_farm_bunding_village_idx
  ON public.structure_stone_farm_bunding(village_id);

CREATE VIEW public.view_structure_earthen_farm_bunding AS
SELECT
  t.location_sps_code,
  l.name AS location_name,
  p.name AS panchayat_name,
  t.village_census_code,
  v.name AS village_name,
  t.structure_code,
  s.name AS structure_name,
  t.estimate_id,
  public.estimate_display_code(t.estimate_id) AS estimate_number,
  e.project_id,
  e.project_name,
  e.work_name,
  t.area_ha AS gross_area_ha,
  t.top_width_m,
  t.us_slope,
  t.ds_slope,
  t.height_m,
  t.average_slope_pct,
  t.outlet_number,
  t.updated_at
FROM public.structure_earthen_farm_bunding t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

CREATE VIEW public.view_structure_stone_farm_bunding AS
SELECT
  t.location_sps_code,
  l.name AS location_name,
  p.name AS panchayat_name,
  t.village_census_code,
  v.name AS village_name,
  t.structure_code,
  s.name AS structure_name,
  t.estimate_id,
  public.estimate_display_code(t.estimate_id) AS estimate_number,
  e.project_id,
  e.project_name,
  e.work_name,
  t.area_ha AS gross_area_ha,
  t.top_width_m,
  t.us_slope,
  t.ds_slope,
  t.height_m,
  t.average_slope_pct,
  t.updated_at
FROM public.structure_stone_farm_bunding t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

COMMIT;
