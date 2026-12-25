-- =====================================================================
-- Migration 041: Structure Entry for Contour Bund (structure 202).
--
-- WHAT THIS DOES
--   After an estimate is sanctioned, the construction record of a structure
--   is kept here. One structure = one ORIGINAL estimate (the "root": a
--   revision of an estimate belongs to the same structure). The ESTIMATED
--   numbers are NOT copied here: they are always read from the latest
--   sanctioned revision of the estimate. Only what is typed after
--   construction (the ACTUAL numbers and the actual participants) is saved.
--
-- SECTIONS
--   1. structure_contour_bund   actual technical numbers, one row per structure
--   2. structure_participants   actual participants (shared by all structures)
--   3. Views (names next to the codes) to read or download the data
--
-- FILTER COLUMNS
--   Same as the estimate tables: estimate_id, location_sps_code,
--   village_census_code, village_id, structure_code. The server fills them.
--   Names, Panchayat and Project are shown by the views.
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- Take a database backup first (see docs/database.md, "Backup").
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. structure_contour_bund
--    estimate_id = id of the ORIGINAL estimate (revision 0).
--    A box left empty is stored as NULL (never as 0). Total length and
--    Base width are calculated, not stored.
-- ---------------------------------------------------------------------

CREATE TABLE public.structure_contour_bund (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '202'),

  -- Actual numbers (typed after construction)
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
  outlet_number INTEGER
    CHECK (outlet_number >= 0 AND outlet_number <= 100000),
  average_slope_pct NUMERIC(14, 4)
    CHECK (average_slope_pct >= 0 AND average_slope_pct <= 100),

  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_contour_bund_estimate_fk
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

CREATE INDEX structure_contour_bund_location_idx
  ON public.structure_contour_bund(location_sps_code);
CREATE INDEX structure_contour_bund_village_idx
  ON public.structure_contour_bund(village_id);

-- ---------------------------------------------------------------------
-- 2. structure_participants (shared by all structures)
--    The ACTUAL participants of a structure, in the order typed. Same
--    fields as estimate_participants.
-- ---------------------------------------------------------------------

CREATE TABLE public.structure_participants (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  -- Filter columns (filled by the server)
  estimate_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL,

  row_no INTEGER NOT NULL CHECK (row_no >= 1),

  member_id BIGINT REFERENCES public.members(id),
  participant_type TEXT
    CHECK (participant_type IN ('direct', 'indirect')),
  land_record_id BIGINT REFERENCES public.land_records(id),

  length_m NUMERIC(14, 4)
    CHECK (length_m >= 0 AND length_m <= 10000000),
  latitude NUMERIC(11, 8)
    CHECK (latitude BETWEEN -90 AND 90),
  longitude NUMERIC(11, 8)
    CHECK (longitude BETWEEN -180 AND 180),

  CONSTRAINT structure_participants_estimate_fk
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

  CONSTRAINT structure_participants_row_unique
    UNIQUE (estimate_id, row_no),

  CONSTRAINT structure_participants_land_unique
    UNIQUE (estimate_id, land_record_id)
);

CREATE INDEX structure_participants_member_idx
  ON public.structure_participants(member_id);
CREATE INDEX structure_participants_location_idx
  ON public.structure_participants(location_sps_code);
CREATE INDEX structure_participants_village_idx
  ON public.structure_participants(village_id);
CREATE INDEX structure_participants_structure_idx
  ON public.structure_participants(structure_code);

-- ---------------------------------------------------------------------
-- 3. Views: codes first, then names. Open these (not the tables) to read
--    or export the data. Panchayat and Project come from the estimate.
-- ---------------------------------------------------------------------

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
  t.area_ha,
  t.top_width_m,
  t.us_slope,
  t.ds_slope,
  t.height_m,
  t.average_slope_pct,
  t.outlet_number,
  t.updated_at
FROM public.structure_contour_bund t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

CREATE VIEW public.view_structure_participants AS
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
  t.participant_type,
  m.name AS participant_name,
  h.family_sssm_id,
  m.member_sssm_id,
  lr.khasra_no,
  lr.land_owner,
  t.length_m,
  t.latitude,
  t.longitude
FROM public.structure_participants t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code
LEFT JOIN public.members m ON m.id = t.member_id
LEFT JOIN public.households h ON h.id = m.household_id
LEFT JOIN public.land_records lr ON lr.id = t.land_record_id;

COMMIT;
