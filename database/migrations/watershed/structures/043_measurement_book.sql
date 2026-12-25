-- =====================================================================
-- Migration 043: Measurement Book (MB) of a structure.
--
-- WHAT THIS DOES
--   One structure = one ORIGINAL estimate (the "root"). Its Measurement
--   Book is kept here, in 3 levels:
--     1. structure_measurement_book  header (one row per structure)
--     2. structure_mb_entries        entries (one per measurement period)
--     3. structure_mb_tasks          tasks of an entry (quantity x rate)
--   The Amount of an entry is the total of its tasks (never typed).
--
-- RULES KEPT BY THE SERVER (not here)
--   Dates (From <= To <= Measure date, nothing in the future), who may
--   edit, the paid-entry lock, and the Completed rules.
--
-- FILTER COLUMNS
--   Every table carries estimate_id, location_sps_code, village_census_code,
--   village_id and structure_code (filled by the server) like the other
--   structure tables. The views show the names.
--
-- Run it once (server/run-migration.cjs does this, in one transaction).
-- Take a database backup first.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Header
--    last_entry_no counts the entries ever made: an Entry No. is never
--    reused, even if an entry is deleted.
-- ---------------------------------------------------------------------

CREATE TABLE public.structure_measurement_book (
  estimate_id BIGINT PRIMARY KEY,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL,

  mbook_no TEXT NOT NULL CHECK (btrim(mbook_no) <> ''),
  page_from INTEGER CHECK (page_from >= 1 AND page_from <= 100000),
  page_to INTEGER CHECK (page_to >= 1 AND page_to <= 100000),
  work_start DATE NOT NULL,

  work_completed BOOLEAN NOT NULL DEFAULT FALSE,
  work_completed_date DATE,
  handover BOOLEAN NOT NULL DEFAULT FALSE,
  handover_date DATE,

  last_entry_no INTEGER NOT NULL DEFAULT 0,

  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_mb_pages_order
    CHECK (page_from IS NULL OR page_to IS NULL OR page_to >= page_from),
  CONSTRAINT structure_mb_completed_date
    CHECK (work_completed = (work_completed_date IS NOT NULL)),
  CONSTRAINT structure_mb_handover_date
    CHECK (handover = (handover_date IS NOT NULL)),

  CONSTRAINT structure_mb_estimate_fk
    FOREIGN KEY (
      estimate_id, structure_code, location_sps_code,
      village_id, village_census_code
    )
    REFERENCES public.watershed_estimates (
      id, structure_code, location_sps_code,
      village_id, village_census_code
    )
    ON UPDATE CASCADE
    ON DELETE CASCADE
);

CREATE INDEX structure_mb_location_idx
  ON public.structure_measurement_book(location_sps_code);
CREATE INDEX structure_mb_village_idx
  ON public.structure_measurement_book(village_id);

-- ---------------------------------------------------------------------
-- 2. Entries. id is the hidden unique number (Payment Entry will link to
--    it); entry_no is the 1, 2, 3 ... that people see, per structure.
-- ---------------------------------------------------------------------

CREATE TABLE public.structure_mb_entries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  estimate_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL,

  entry_no INTEGER NOT NULL CHECK (entry_no >= 1),
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  measure_date DATE NOT NULL,
  sor_entry_id BIGINT NOT NULL
    REFERENCES public.watershed_sor_entries(id),

  created_by BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_mb_entries_dates
    CHECK (from_date <= to_date AND to_date <= measure_date),
  CONSTRAINT structure_mb_entries_no_unique
    UNIQUE (estimate_id, entry_no),

  CONSTRAINT structure_mb_entries_book_fk
    FOREIGN KEY (estimate_id)
    REFERENCES public.structure_measurement_book (estimate_id)
    ON DELETE CASCADE,
  CONSTRAINT structure_mb_entries_estimate_fk
    FOREIGN KEY (
      estimate_id, structure_code, location_sps_code,
      village_id, village_census_code
    )
    REFERENCES public.watershed_estimates (
      id, structure_code, location_sps_code,
      village_id, village_census_code
    )
    ON UPDATE CASCADE
    ON DELETE CASCADE
);

CREATE INDEX structure_mb_entries_estimate_idx
  ON public.structure_mb_entries(estimate_id);
CREATE INDEX structure_mb_entries_location_idx
  ON public.structure_mb_entries(location_sps_code);
CREATE INDEX structure_mb_entries_village_idx
  ON public.structure_mb_entries(village_id);

-- ---------------------------------------------------------------------
-- 3. Tasks of an entry. Task number, description, unit and rate are
--    SAVED on the row, so a later change in the SOR never changes an old
--    measurement. Quantity and amount are calculated by the server
--    (2 decimals); the four dimension boxes are NULL when left empty.
-- ---------------------------------------------------------------------

CREATE TABLE public.structure_mb_tasks (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  entry_id BIGINT NOT NULL
    REFERENCES public.structure_mb_entries(id) ON DELETE CASCADE,

  estimate_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL,

  row_no INTEGER NOT NULL CHECK (row_no >= 1),
  sor_task_id BIGINT NOT NULL
    REFERENCES public.watershed_sor_tasks(id),
  task_number TEXT NOT NULL,
  description TEXT NOT NULL,
  unit TEXT NOT NULL,
  rate NUMERIC(14, 2) NOT NULL CHECK (rate >= 0),

  numbers NUMERIC(14, 4) CHECK (numbers >= 0),
  length_m NUMERIC(14, 4) CHECK (length_m >= 0),
  width_m NUMERIC(14, 4) CHECK (width_m >= 0),
  depth_m NUMERIC(14, 4) CHECK (depth_m >= 0),

  quantity NUMERIC(16, 2) NOT NULL CHECK (quantity >= 0),
  amount NUMERIC(16, 2) NOT NULL CHECK (amount >= 0),
  remark TEXT NOT NULL DEFAULT '',

  CONSTRAINT structure_mb_tasks_row_unique UNIQUE (entry_id, row_no),
  CONSTRAINT structure_mb_tasks_estimate_fk
    FOREIGN KEY (
      estimate_id, structure_code, location_sps_code,
      village_id, village_census_code
    )
    REFERENCES public.watershed_estimates (
      id, structure_code, location_sps_code,
      village_id, village_census_code
    )
    ON UPDATE CASCADE
    ON DELETE CASCADE
);

CREATE INDEX structure_mb_tasks_entry_idx ON public.structure_mb_tasks(entry_id);
CREATE INDEX structure_mb_tasks_location_idx
  ON public.structure_mb_tasks(location_sps_code);
CREATE INDEX structure_mb_tasks_village_idx ON public.structure_mb_tasks(village_id);

-- ---------------------------------------------------------------------
-- 4. Views: codes first, then names (open these to read or export).
-- ---------------------------------------------------------------------

CREATE VIEW public.view_structure_measurement_book AS
SELECT
  m.location_sps_code,
  l.name AS location_name,
  p.name AS panchayat_name,
  m.village_census_code,
  v.name AS village_name,
  m.structure_code,
  s.name AS structure_name,
  m.estimate_id,
  public.estimate_display_code(m.estimate_id) AS estimate_number,
  e.project_id,
  e.project_name,
  e.work_name,
  m.mbook_no,
  m.page_from,
  m.page_to,
  m.work_start,
  m.work_completed,
  m.work_completed_date,
  m.handover,
  m.handover_date
FROM public.structure_measurement_book m
JOIN public.watershed_estimates e ON e.id = m.estimate_id
JOIN public.villages v ON v.id = m.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = m.structure_code
JOIN public.locations l ON l.sps_code = m.location_sps_code;

CREATE VIEW public.view_structure_mb_entries AS
SELECT
  en.location_sps_code,
  l.name AS location_name,
  p.name AS panchayat_name,
  en.village_census_code,
  v.name AS village_name,
  en.structure_code,
  s.name AS structure_name,
  en.estimate_id,
  public.estimate_display_code(en.estimate_id) AS estimate_number,
  e.project_id,
  e.project_name,
  en.id AS entry_id,
  en.entry_no,
  en.from_date,
  en.to_date,
  en.measure_date,
  so.sps_code AS sor_code,
  COALESCE((SELECT SUM(t.amount) FROM public.structure_mb_tasks t
            WHERE t.entry_id = en.id), 0) AS amount
FROM public.structure_mb_entries en
JOIN public.watershed_estimates e ON e.id = en.estimate_id
JOIN public.villages v ON v.id = en.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = en.structure_code
JOIN public.locations l ON l.sps_code = en.location_sps_code
JOIN public.watershed_sor_entries so ON so.id = en.sor_entry_id;

CREATE VIEW public.view_structure_mb_tasks AS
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
  en.id AS entry_id,
  en.entry_no,
  en.from_date,
  en.to_date,
  en.measure_date,
  t.row_no,
  t.task_number,
  t.description,
  t.numbers,
  t.length_m,
  t.width_m,
  t.depth_m,
  t.quantity,
  t.unit,
  t.rate,
  t.amount,
  t.remark
FROM public.structure_mb_tasks t
JOIN public.structure_mb_entries en ON en.id = t.entry_id
JOIN public.watershed_estimates e ON e.id = t.estimate_id
JOIN public.villages v ON v.id = t.village_id
JOIN public.panchayats p ON p.id = v.panchayat_id
JOIN public.watershed_structures s ON s.code = t.structure_code
JOIN public.locations l ON l.sps_code = t.location_sps_code;

COMMIT;
