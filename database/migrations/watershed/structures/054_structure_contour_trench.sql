-- =====================================================================
-- Migration 054: Structure Entry Technical Details for Contour Trench
-- (structure 201).
--
-- WHAT THIS DOES
--   Saves the ACTUAL technical numbers of a Contour Trench after it is
--   built. The ESTIMATED numbers are never copied here: they are always
--   read from the latest sanctioned estimate (estimate_contour_trench).
--
-- SECTIONS
--   1. structure_contour_trench        page 1 "Measurements" (typed boxes)
--   2. structure_contour_trench_rows   page 2 "Trench rows" (one row per
--                                      row of trenches: how many trenches,
--                                      their average length, Lat, Long)
--   3. Views (names next to the codes) to read or download the data
--
-- CALCULATED, NOT STORED
--   Number of trenches, Total length, Average length of one trench and
--   Trenches per ha are worked out from the rows of page 2.
--
-- Same filter columns as the other structure tables: estimate_id (the
-- ORIGINAL estimate), location_sps_code, village_census_code, village_id,
-- structure_code. The server fills them.
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- Take a database backup first (see docs/database.md, "Backup").
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. structure_contour_trench  (page 1)
--    A box left empty is stored as NULL (never as 0).
-- ---------------------------------------------------------------------

CREATE TABLE public.structure_contour_trench (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '201'),

  -- Actual numbers (typed after construction)
  area_ha NUMERIC(14, 4)
    CHECK (area_ha >= 0 AND area_ha <= 1000000),
  net_area_ha NUMERIC(14, 4)
    CHECK (net_area_ha >= 0 AND net_area_ha <= 1000000),
  slope_pct NUMERIC(14, 4)
    CHECK (slope_pct >= 0 AND slope_pct <= 100),
  top_width_m NUMERIC(14, 4)
    CHECK (top_width_m >= 0 AND top_width_m <= 100),
  bottom_width_m NUMERIC(14, 4)
    CHECK (bottom_width_m >= 0 AND bottom_width_m <= 100),
  depth_m NUMERIC(14, 4)
    CHECK (depth_m >= 0 AND depth_m <= 100),

  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Net area cannot be more than the Gross area
  CONSTRAINT structure_contour_trench_area_check
    CHECK (area_ha IS NULL OR net_area_ha IS NULL
           OR net_area_ha <= area_ha),

  -- Top width cannot be smaller than the bottom width
  CONSTRAINT structure_contour_trench_width_check
    CHECK (top_width_m IS NULL OR bottom_width_m IS NULL
           OR top_width_m >= bottom_width_m),

  CONSTRAINT structure_contour_trench_estimate_fk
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

CREATE INDEX structure_contour_trench_location_idx
  ON public.structure_contour_trench(location_sps_code);
CREATE INDEX structure_contour_trench_village_idx
  ON public.structure_contour_trench(village_id);

-- ---------------------------------------------------------------------
-- 2. structure_contour_trench_rows  (page 2)
--    One row = one row of trenches on the ground: how many trenches it
--    has and their average length, with the Lat / Long of the row.
-- ---------------------------------------------------------------------

CREATE TABLE public.structure_contour_trench_rows (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  -- Filter columns (filled by the server)
  estimate_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '201'),

  row_no INTEGER NOT NULL CHECK (row_no >= 1),

  trench_count INTEGER
    CHECK (trench_count >= 0 AND trench_count <= 100000),
  avg_length_m NUMERIC(14, 4)
    CHECK (avg_length_m >= 0 AND avg_length_m <= 100000),
  latitude NUMERIC(11, 8)
    CHECK (latitude BETWEEN -90 AND 90),
  longitude NUMERIC(11, 8)
    CHECK (longitude BETWEEN -180 AND 180),
  remark TEXT
    CHECK (char_length(remark) <= 500),

  CONSTRAINT structure_contour_trench_rows_estimate_fk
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

  CONSTRAINT structure_contour_trench_rows_unique
    UNIQUE (estimate_id, row_no)
);

CREATE INDEX structure_contour_trench_rows_location_idx
  ON public.structure_contour_trench_rows(location_sps_code);
CREATE INDEX structure_contour_trench_rows_village_idx
  ON public.structure_contour_trench_rows(village_id);

-- ---------------------------------------------------------------------
-- 3. Views: codes first, then names. Open these (not the tables) to read
--    or export the data. Panchayat and Project come from the estimate.
-- ---------------------------------------------------------------------

CREATE VIEW public.view_structure_contour_trench AS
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
  t.net_area_ha,
  t.slope_pct,
  t.top_width_m,
  t.bottom_width_m,
  t.depth_m,
  r.trench_rows,
  r.trench_count_total,
  r.total_length_m,
  t.updated_at
FROM public.structure_contour_trench t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code
LEFT JOIN LATERAL (
  SELECT COUNT(*) AS trench_rows,
         SUM(x.trench_count) AS trench_count_total,
         SUM(x.trench_count * x.avg_length_m) AS total_length_m
  FROM public.structure_contour_trench_rows x
  WHERE x.estimate_id = t.estimate_id
) r ON TRUE;

CREATE VIEW public.view_structure_contour_trench_rows AS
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
  t.trench_count,
  t.avg_length_m,
  t.trench_count * t.avg_length_m AS row_length_m,
  t.latitude,
  t.longitude,
  t.remark
FROM public.structure_contour_trench_rows t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

COMMIT;
