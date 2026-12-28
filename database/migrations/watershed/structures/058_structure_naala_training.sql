-- =====================================================================
-- Migration 058: Structure Entry Technical Details (Actual) for
--   209 Naala Training -> structure_naala_training (page 1 numbers)
--                         structure_naala_training_rows (page 2 rows)
--
-- Page 1 stores Catchment area and Slope of the nala bed. Page 2 stores one
-- row per stretch of treatment: Side (L = Left, R = Right), Length, Width,
-- Depth, Latitude, Longitude, Remark. The length of each side is the sum of
-- its rows; the width and depth are the average of its rows (calculated,
-- not stored). Only ACTUAL numbers are stored: the ESTIMATED numbers are
-- read from the sanctioned estimate. Nothing is deleted.
-- Run it once (server/run-migration.cjs does this).
-- =====================================================================

BEGIN;

CREATE TABLE public.structure_naala_training (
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

  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_naala_training_estimate_fk
    FOREIGN KEY (estimate_id, structure_code, location_sps_code, village_id, village_census_code)
    REFERENCES public.watershed_estimates (id, structure_code, location_sps_code, village_id, village_census_code)
    ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX structure_naala_training_location_idx ON public.structure_naala_training(location_sps_code);
CREATE INDEX structure_naala_training_village_idx ON public.structure_naala_training(village_id);

CREATE TABLE public.structure_naala_training_rows (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estimate_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '209'),
  row_no INTEGER NOT NULL CHECK (row_no >= 1 AND row_no <= 500),
  side TEXT NOT NULL CHECK (side IN ('L', 'R')),
  length_m NUMERIC(14, 4) NOT NULL
    CHECK (length_m >= 0 AND length_m <= 100000),
  width_m NUMERIC(14, 4) NOT NULL
    CHECK (width_m >= 0 AND width_m <= 1000),
  depth_m NUMERIC(14, 4) NOT NULL
    CHECK (depth_m >= 0 AND depth_m <= 100),
  latitude NUMERIC(11, 8) CHECK (latitude >= -90 AND latitude <= 90),
  longitude NUMERIC(11, 8) CHECK (longitude >= -180 AND longitude <= 180),
  remark TEXT CHECK (char_length(remark) <= 500),
  CONSTRAINT structure_naala_training_rows_unique UNIQUE (estimate_id, row_no),
  CONSTRAINT structure_naala_training_rows_estimate_fk
    FOREIGN KEY (estimate_id, structure_code, location_sps_code, village_id, village_census_code)
    REFERENCES public.watershed_estimates (id, structure_code, location_sps_code, village_id, village_census_code)
    ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX structure_naala_training_rows_location_idx ON public.structure_naala_training_rows(location_sps_code);

CREATE VIEW public.view_structure_naala_training AS
SELECT
  t.location_sps_code, l.name AS location_name, p.name AS panchayat_name,
  t.village_census_code, v.name AS village_name,
  t.structure_code, s.name AS structure_name,
  t.estimate_id, public.estimate_display_code(t.estimate_id) AS estimate_number,
  e.project_id, e.project_name, e.work_name,
  t.catchment_ha, t.nala_slope_pct,
  (SELECT SUM(r.length_m) FROM public.structure_naala_training_rows r WHERE r.estimate_id = t.estimate_id AND r.side = 'L') AS left_length_m,
  (SELECT AVG(r.width_m) FROM public.structure_naala_training_rows r WHERE r.estimate_id = t.estimate_id AND r.side = 'L') AS left_average_width_m,
  (SELECT AVG(r.depth_m) FROM public.structure_naala_training_rows r WHERE r.estimate_id = t.estimate_id AND r.side = 'L') AS left_average_depth_m,
  (SELECT SUM(r.length_m) FROM public.structure_naala_training_rows r WHERE r.estimate_id = t.estimate_id AND r.side = 'R') AS right_length_m,
  (SELECT AVG(r.width_m) FROM public.structure_naala_training_rows r WHERE r.estimate_id = t.estimate_id AND r.side = 'R') AS right_average_width_m,
  (SELECT AVG(r.depth_m) FROM public.structure_naala_training_rows r WHERE r.estimate_id = t.estimate_id AND r.side = 'R') AS right_average_depth_m,
  t.updated_at
FROM public.structure_naala_training t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

CREATE VIEW public.view_structure_naala_training_rows AS
SELECT
  t.location_sps_code, l.name AS location_name, t.village_census_code, v.name AS village_name,
  t.structure_code, s.name AS structure_name, t.estimate_id,
  public.estimate_display_code(t.estimate_id) AS estimate_number,
  t.row_no,
  CASE t.side WHEN 'L' THEN 'Left' ELSE 'Right' END AS side,
  t.length_m, t.width_m, t.depth_m, t.latitude, t.longitude, t.remark
FROM public.structure_naala_training_rows t
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

COMMIT;
