-- =====================================================================
-- Migration 057: Structure Entry Technical Details (Actual) for
--   210 Diversion Drain  -> structure_diversion_drain
--   204 Boulder Check    -> structure_boulder_check (page 1 numbers)
--                           structure_boulder_check_rows (page 2 rows)
--
-- Only ACTUAL numbers are stored. The ESTIMATED numbers are read from the
-- sanctioned estimate. Base width, Total length (Diversion Drain: from the
-- Participants), the average length, average height and number of boulder
-- checks (Boulder Check: from the rows) are calculated, not stored.
-- Nothing is deleted. Run it once (server/run-migration.cjs does this).
-- =====================================================================

BEGIN;

CREATE TABLE public.structure_diversion_drain (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '210'),

  area_ha NUMERIC(14, 4)
    CHECK (area_ha >= 0 AND area_ha <= 1000000),
  depth_m NUMERIC(14, 4)
    CHECK (depth_m >= 0 AND depth_m <= 100),
  top_width_m NUMERIC(14, 4)
    CHECK (top_width_m >= 0 AND top_width_m <= 100),
  bottom_width_m NUMERIC(14, 4)
    CHECK (bottom_width_m >= 0 AND bottom_width_m <= 100),
  average_slope_pct NUMERIC(14, 4)
    CHECK (average_slope_pct >= 0 AND average_slope_pct <= 100),

  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_diversion_drain_estimate_fk
    FOREIGN KEY (estimate_id, structure_code, location_sps_code, village_id, village_census_code)
    REFERENCES public.watershed_estimates (id, structure_code, location_sps_code, village_id, village_census_code)
    ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX structure_diversion_drain_location_idx ON public.structure_diversion_drain(location_sps_code);
CREATE INDEX structure_diversion_drain_village_idx ON public.structure_diversion_drain(village_id);

CREATE TABLE public.structure_boulder_check (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '204'),

  area_ha NUMERIC(14, 4)
    CHECK (area_ha >= 0 AND area_ha <= 1000000),
  top_width_m NUMERIC(14, 4)
    CHECK (top_width_m >= 0 AND top_width_m <= 100),
  us_slope NUMERIC(14, 4)
    CHECK (us_slope >= 0 AND us_slope <= 100),
  ds_slope NUMERIC(14, 4)
    CHECK (ds_slope >= 0 AND ds_slope <= 100),
  average_slope_pct NUMERIC(14, 4)
    CHECK (average_slope_pct >= 0 AND average_slope_pct <= 100),

  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_boulder_check_estimate_fk
    FOREIGN KEY (estimate_id, structure_code, location_sps_code, village_id, village_census_code)
    REFERENCES public.watershed_estimates (id, structure_code, location_sps_code, village_id, village_census_code)
    ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX structure_boulder_check_location_idx ON public.structure_boulder_check(location_sps_code);
CREATE INDEX structure_boulder_check_village_idx ON public.structure_boulder_check(village_id);

CREATE TABLE public.structure_boulder_check_rows (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estimate_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '204'),
  row_no INTEGER NOT NULL CHECK (row_no >= 1 AND row_no <= 500),
  length_m NUMERIC(14, 4) NOT NULL
    CHECK (length_m >= 0 AND length_m <= 100000),
  height_m NUMERIC(14, 4) NOT NULL
    CHECK (height_m >= 0 AND height_m <= 100),
  latitude NUMERIC(11, 8) CHECK (latitude >= -90 AND latitude <= 90),
  longitude NUMERIC(11, 8) CHECK (longitude >= -180 AND longitude <= 180),
  remark TEXT CHECK (char_length(remark) <= 500),
  CONSTRAINT structure_boulder_check_rows_unique UNIQUE (estimate_id, row_no),
  CONSTRAINT structure_boulder_check_rows_estimate_fk
    FOREIGN KEY (estimate_id, structure_code, location_sps_code, village_id, village_census_code)
    REFERENCES public.watershed_estimates (id, structure_code, location_sps_code, village_id, village_census_code)
    ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX structure_boulder_check_rows_location_idx ON public.structure_boulder_check_rows(location_sps_code);

CREATE VIEW public.view_structure_diversion_drain AS
SELECT
  t.location_sps_code, l.name AS location_name, p.name AS panchayat_name,
  t.village_census_code, v.name AS village_name,
  t.structure_code, s.name AS structure_name,
  t.estimate_id, public.estimate_display_code(t.estimate_id) AS estimate_number,
  e.project_id, e.project_name, e.work_name,
  t.area_ha AS gross_area_ha, t.depth_m, t.top_width_m, t.bottom_width_m,
  t.average_slope_pct, t.updated_at
FROM public.structure_diversion_drain t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

CREATE VIEW public.view_structure_boulder_check AS
SELECT
  t.location_sps_code, l.name AS location_name, p.name AS panchayat_name,
  t.village_census_code, v.name AS village_name,
  t.structure_code, s.name AS structure_name,
  t.estimate_id, public.estimate_display_code(t.estimate_id) AS estimate_number,
  e.project_id, e.project_name, e.work_name,
  t.area_ha AS gross_area_ha, t.top_width_m, t.us_slope, t.ds_slope, t.average_slope_pct,
  (SELECT COUNT(*) FROM public.structure_boulder_check_rows r WHERE r.estimate_id = t.estimate_id) AS number_of_checks,
  (SELECT AVG(r.length_m) FROM public.structure_boulder_check_rows r WHERE r.estimate_id = t.estimate_id) AS average_length_m,
  (SELECT AVG(r.height_m) FROM public.structure_boulder_check_rows r WHERE r.estimate_id = t.estimate_id) AS average_height_m,
  t.updated_at
FROM public.structure_boulder_check t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

CREATE VIEW public.view_structure_boulder_check_rows AS
SELECT
  t.location_sps_code, l.name AS location_name, t.village_census_code, v.name AS village_name,
  t.structure_code, s.name AS structure_name, t.estimate_id,
  public.estimate_display_code(t.estimate_id) AS estimate_number,
  t.row_no, t.length_m, t.height_m, t.latitude, t.longitude, t.remark
FROM public.structure_boulder_check_rows t
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

COMMIT;
