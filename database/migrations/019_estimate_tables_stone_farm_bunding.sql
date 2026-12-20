-- =====================================================================
-- Migration 019: first step of the new Estimate tables.
--
-- WHAT THIS DOES
--   Saves Stone Farm Bunding (structure 211) in normal tables with one
--   column per field, instead of the single JSON column
--   `watershed_estimates.inputs`. The other structures stay on JSON until
--   they are moved one by one in later migrations. Estimates saved earlier
--   are not copied (they were test data).
--
-- THE FOUR KINDS OF ESTIMATE TABLE (see docs/database.md)
--   1. watershed_estimates      common table, one row per estimate
--   2. estimate_<structure>     technical inputs, one table per structure
--   3. estimate_participants    participants, shared by all structures
--   4. estimate_level_rows      Level Book rows (added with Earthen Dam
--                               and Stop Dam, not in this migration)
--
-- FILTER COLUMNS
--   Every estimate table carries the same codes so that data can be
--   filtered without joins: estimate_id, location_sps_code,
--   village_census_code, village_id, structure_code.
--   The server fills them in. A composite foreign key makes it impossible
--   for them to disagree with the estimate they belong to. Names are NOT
--   copied: use the view_* views to see names next to the codes.
--
-- SECTIONS
--   1. Village master: allow a link on (id, census_code)
--   2. watershed_estimates: new columns, 8-decimal coordinates
--   3. estimate_participants
--   4. estimate_stone_farm_bunding
--   5. Views (names next to the codes)
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- Take a database backup first (see docs/database.md, "Backup").
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Village master
--    Lets estimate tables link to a village by id AND census code, so a
--    renamed census code is carried to the estimates automatically.
-- ---------------------------------------------------------------------

ALTER TABLE public.villages
  ADD CONSTRAINT villages_id_census_code_unique
  UNIQUE (id, census_code);

-- ---------------------------------------------------------------------
-- 2. watershed_estimates (the common table)
-- ---------------------------------------------------------------------

-- Census code of the village, copied by the server when the estimate is
-- saved. The foreign key below keeps it equal to the village master.
ALTER TABLE public.watershed_estimates
  ADD COLUMN village_census_code TEXT;

UPDATE public.watershed_estimates e
SET village_census_code = v.census_code
FROM public.villages v
WHERE v.id = e.village_id;

ALTER TABLE public.watershed_estimates
  ALTER COLUMN village_census_code SET NOT NULL;

ALTER TABLE public.watershed_estimates
  ADD CONSTRAINT watershed_estimates_village_census_fk
  FOREIGN KEY (village_id, village_census_code)
  REFERENCES public.villages(id, census_code)
  ON UPDATE CASCADE;

-- Who created / last changed the estimate. Empty until the login and
-- approval flow exists; a link to the users table is added at that time.
ALTER TABLE public.watershed_estimates
  ADD COLUMN created_by BIGINT,
  ADD COLUMN updated_by BIGINT;

-- Latitude and longitude: up to 8 digits after the decimal point.
ALTER TABLE public.watershed_estimates
  ALTER COLUMN latitude TYPE NUMERIC(11, 8),
  ALTER COLUMN longitude TYPE NUMERIC(11, 8);

-- The key that every child table links to (the filter columns).
ALTER TABLE public.watershed_estimates
  ADD CONSTRAINT watershed_estimates_filter_key_unique
  UNIQUE (
    id,
    structure_code,
    location_sps_code,
    village_id,
    village_census_code
  );

-- ---------------------------------------------------------------------
-- 3. estimate_participants (shared by all structures)
--    One row per participant of an estimate, in the order typed.
-- ---------------------------------------------------------------------

CREATE TABLE public.estimate_participants (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  -- Filter columns (filled by the server)
  estimate_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL,

  -- Position in the Participant List (1, 2, 3 ...)
  row_no INTEGER NOT NULL CHECK (row_no >= 1),

  -- Participant (member master); empty while the draft is incomplete
  member_id BIGINT REFERENCES public.members(id),

  -- Direct or Indirect participant; empty while the draft is incomplete
  participant_type TEXT
    CHECK (participant_type IN ('direct', 'indirect')),

  -- Land Record (Khasra); one Land Record can be used once per estimate
  land_record_id BIGINT REFERENCES public.land_records(id),

  length_m NUMERIC(14, 4)
    CHECK (length_m >= 0 AND length_m <= 10000000),

  latitude NUMERIC(11, 8)
    CHECK (latitude BETWEEN -90 AND 90),
  longitude NUMERIC(11, 8)
    CHECK (longitude BETWEEN -180 AND 180),

  CONSTRAINT estimate_participants_estimate_fk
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

  CONSTRAINT estimate_participants_row_unique
    UNIQUE (estimate_id, row_no),

  CONSTRAINT estimate_participants_land_unique
    UNIQUE (estimate_id, land_record_id)
);

CREATE INDEX estimate_participants_member_idx
  ON public.estimate_participants(member_id);
CREATE INDEX estimate_participants_location_idx
  ON public.estimate_participants(location_sps_code);
CREATE INDEX estimate_participants_village_idx
  ON public.estimate_participants(village_id);
CREATE INDEX estimate_participants_structure_idx
  ON public.estimate_participants(structure_code);

-- ---------------------------------------------------------------------
-- 4. estimate_stone_farm_bunding (structure 211)
--    One row per estimate. A technical box left empty in a draft is
--    stored as NULL (never as 0). Bottom width is calculated, not stored.
-- ---------------------------------------------------------------------

CREATE TABLE public.estimate_stone_farm_bunding (
  -- Filter columns (filled by the server)
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL
    CHECK (structure_code = '211'),

  -- Area to be treated (ha)
  area_ha NUMERIC(14, 4)
    CHECK (area_ha >= 0 AND area_ha <= 1000000),

  -- Stone farm bund section and length
  top_width_m NUMERIC(14, 4)
    CHECK (top_width_m >= 0 AND top_width_m <= 100),
  us_slope NUMERIC(14, 4)
    CHECK (us_slope >= 0 AND us_slope <= 100),
  ds_slope NUMERIC(14, 4)
    CHECK (ds_slope >= 0 AND ds_slope <= 100),
  height_m NUMERIC(14, 4)
    CHECK (height_m >= 0 AND height_m <= 100),
  total_length_m NUMERIC(14, 4)
    CHECK (total_length_m >= 0 AND total_length_m <= 10000000),

  CONSTRAINT estimate_stone_farm_bunding_estimate_fk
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

CREATE INDEX estimate_stone_farm_bunding_location_idx
  ON public.estimate_stone_farm_bunding(location_sps_code);
CREATE INDEX estimate_stone_farm_bunding_village_idx
  ON public.estimate_stone_farm_bunding(village_id);

-- ---------------------------------------------------------------------
-- 5. Views: codes first, then names. Open these (not the tables) to read
--    or filter data, or to export it to Excel.
-- ---------------------------------------------------------------------

CREATE VIEW public.view_watershed_estimates AS
SELECT
  e.location_sps_code,
  l.name AS location_name,
  e.village_census_code,
  v.name AS village_name,
  e.structure_code,
  s.name AS structure_name,
  e.id AS estimate_id,
  e.sps_code AS estimate_number,
  e.status,
  e.project_name,
  e.work_name,
  e.latitude,
  e.longitude,
  e.grand_total,
  e.remark,
  e.created_at,
  e.updated_at
FROM public.watershed_estimates e
JOIN public.locations l ON l.sps_code = e.location_sps_code
JOIN public.villages v ON v.id = e.village_id
JOIN public.watershed_structures s ON s.code = e.structure_code;

CREATE VIEW public.view_estimate_participants AS
SELECT
  p.location_sps_code,
  l.name AS location_name,
  p.village_census_code,
  v.name AS village_name,
  p.structure_code,
  s.name AS structure_name,
  p.estimate_id,
  e.sps_code AS estimate_number,
  p.row_no,
  m.name AS participant_name,
  p.participant_type,
  lr.khasra_no,
  lr.land_owner,
  p.length_m,
  p.latitude,
  p.longitude
FROM public.estimate_participants p
JOIN public.watershed_estimates e ON e.id = p.estimate_id
JOIN public.locations l ON l.sps_code = p.location_sps_code
JOIN public.villages v ON v.id = p.village_id
JOIN public.watershed_structures s ON s.code = p.structure_code
LEFT JOIN public.members m ON m.id = p.member_id
LEFT JOIN public.land_records lr ON lr.id = p.land_record_id;

CREATE VIEW public.view_estimate_stone_farm_bunding AS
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
  t.area_ha,
  t.top_width_m,
  t.us_slope,
  t.ds_slope,
  t.height_m,
  t.total_length_m
FROM public.estimate_stone_farm_bunding t
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.locations l ON l.sps_code = t.location_sps_code
JOIN public.villages v ON v.id = t.village_id
JOIN public.watershed_structures s ON s.code = t.structure_code;

-- Note: estimates saved before this migration (test data) are NOT copied
-- into the new tables. A Stone Farm Bunding estimate saved earlier keeps
-- showing its old values from the JSON column watershed_estimates.inputs
-- until it is saved again; saving moves it to the new tables.

COMMIT;
