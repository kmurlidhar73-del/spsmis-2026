-- =====================================================================
-- Migration 055: Structure Entry Technical Details for Contour Bund
-- (structure 202), rebuilt in the same two-page form as Contour Trench.
--
-- WHAT THIS DOES
--   1. DELETES every saved Contour Bund Technical Details (Actual) number
--      in structure_contour_bund. The old screen was built with the wrong
--      fields. The table itself stays (the typed boxes are the same:
--      Gross area, Top width, US slope, DS slope, Height, Number of stone
--      outlets, Average slope of field). Participants, Labour, Payments
--      and everything else are NOT touched.
--   2. Adds structure_contour_bund_rows: page 2 "Bund rows", one row for
--      each stretch of bund (Length, Latitude, Longitude, Remark).
--      The Actual Total length is the sum of these row lengths, it is
--      calculated, not stored.
--   3. Re-creates view_structure_contour_bund (now also shows the row
--      count and the Total length) and adds view_structure_contour_bund_rows.
--
-- Take a database backup BEFORE running (step 1 deletes data for good).
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Delete the saved (wrong-field) Contour Bund Technical Details
-- ---------------------------------------------------------------------

DELETE FROM public.structure_contour_bund;

-- ---------------------------------------------------------------------
-- 2. structure_contour_bund_rows  (page 2)
-- ---------------------------------------------------------------------

CREATE TABLE public.structure_contour_bund_rows (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  -- Filter columns (filled by the server)
  estimate_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '202'),

  row_no INTEGER NOT NULL CHECK (row_no >= 1),

  length_m NUMERIC(14, 4)
    CHECK (length_m >= 0 AND length_m <= 10000000),
  latitude NUMERIC(11, 8)
    CHECK (latitude BETWEEN -90 AND 90),
  longitude NUMERIC(11, 8)
    CHECK (longitude BETWEEN -180 AND 180),
  remark TEXT
    CHECK (char_length(remark) <= 500),

  CONSTRAINT structure_contour_bund_rows_estimate_fk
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
    ON DELETE CASCADE,

  CONSTRAINT structure_contour_bund_rows_unique
    UNIQUE (estimate_id, row_no)
);

CREATE INDEX structure_contour_bund_rows_location_idx
  ON public.structure_contour_bund_rows(location_sps_code);
CREATE INDEX structure_contour_bund_rows_village_idx
  ON public.structure_contour_bund_rows(village_id);

-- ---------------------------------------------------------------------
-- 3. Views
-- ---------------------------------------------------------------------

DROP VIEW public.view_structure_contour_bund;

CREATE VIEW public.view_structure_contour_bund AS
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
  r.bund_rows,
  r.total_length_m,
  t.updated_at
FROM public.structure_contour_bund t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code
LEFT JOIN LATERAL (
  SELECT COUNT(*) AS bund_rows,
         SUM(x.length_m) AS total_length_m
  FROM public.structure_contour_bund_rows x
  WHERE x.estimate_id = t.estimate_id
) r ON TRUE;

CREATE VIEW public.view_structure_contour_bund_rows AS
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
  t.row_no,
  t.length_m,
  t.latitude,
  t.longitude,
  t.remark
FROM public.structure_contour_bund_rows t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

COMMIT;
