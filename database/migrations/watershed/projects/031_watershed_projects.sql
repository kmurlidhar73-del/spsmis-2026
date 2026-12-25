-- Migration 031: Watershed Projects (Project Entry).
--
-- A Project is created once by the Program Admin: Funder, name, dates and
-- the Particulars grid with the TOTAL of every intervention for the whole
-- project (quantity, amount, co-fund, community contribution, project
-- contribution, employment). The Project Cost is NOT stored: it is always
-- the total of the Amount column (the screens and the view work it out).
--
-- The total is then split across Locations. Each Location gets its own
-- share of every column and its own list of villages. A Location can never
-- be given more than what is left of the project total (the server checks
-- this; the balance is shown on the screen).
--
-- An estimate picks one Project in its Basic Information (project_id on
-- watershed_estimates). The Funder and the project name then come from the
-- Project, and the village must be one of the villages chosen for that
-- Project at the estimate's Location. Old estimates have no project_id and
-- keep opening as they are.
--
-- Tables:
--   watershed_projects                  one row per project (header)
--   watershed_project_items             project totals, one row per intervention
--   watershed_project_locations         the Locations taking part in a project
--   watershed_project_location_items    each Location's share per intervention
--   watershed_project_villages          villages chosen for a project at a Location
-- Views to read or export the data:
--   view_watershed_projects, view_watershed_project_location_items
--
-- An "intervention" is a structure of the Structure Master.

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Project header
-- ---------------------------------------------------------------------

CREATE TABLE public.watershed_projects (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  sps_code TEXT GENERATED ALWAYS AS (
    'PRJ-' ||
    CASE
      WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
      ELSE id::TEXT
    END
  ) STORED UNIQUE,

  funder_id BIGINT NOT NULL
    REFERENCES public.funders(id),

  name TEXT NOT NULL
    CHECK (BTRIM(name) <> ''),

  project_date DATE,
  start_date DATE,
  end_date DATE,

  remark TEXT NOT NULL DEFAULT '',

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT watershed_projects_dates_check
    CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX watershed_projects_funder_idx
  ON public.watershed_projects(funder_id);

-- ---------------------------------------------------------------------
-- 2. Project totals (the Particulars grid of the whole project)
-- ---------------------------------------------------------------------

CREATE TABLE public.watershed_project_items (
  project_id BIGINT NOT NULL
    REFERENCES public.watershed_projects(id) ON DELETE CASCADE,

  -- The intervention: a structure of the Structure Master.
  structure_id BIGINT NOT NULL
    REFERENCES public.watershed_structures(id),

  -- Unit of the intervention (for example MTRS, NOS). Locations use the
  -- same unit, so their quantities can be added up.
  unit TEXT NOT NULL DEFAULT ''
    CHECK (unit = BTRIM(unit) AND LENGTH(unit) <= 10),

  quantity NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  amount NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  co_fund NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (co_fund >= 0),
  community_contribution NUMERIC(16, 2) NOT NULL DEFAULT 0
    CHECK (community_contribution >= 0),
  project_contribution NUMERIC(16, 2) NOT NULL DEFAULT 0
    CHECK (project_contribution >= 0),
  -- Person-days of employment.
  employment NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (employment >= 0),

  PRIMARY KEY (project_id, structure_id)
);

-- ---------------------------------------------------------------------
-- 3. Locations taking part in a project
-- ---------------------------------------------------------------------

CREATE TABLE public.watershed_project_locations (
  project_id BIGINT NOT NULL
    REFERENCES public.watershed_projects(id) ON DELETE CASCADE,

  location_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL
    CHECK (location_sps_code ~ '^[0-9]{2}$'),

  PRIMARY KEY (project_id, location_id),

  CONSTRAINT watershed_project_locations_location_fk
    FOREIGN KEY (location_id, location_sps_code)
    REFERENCES public.locations(id, sps_code)
    ON UPDATE CASCADE
);

CREATE INDEX watershed_project_locations_location_idx
  ON public.watershed_project_locations(location_id);

-- ---------------------------------------------------------------------
-- 4. Each Location's share of every intervention
-- ---------------------------------------------------------------------

CREATE TABLE public.watershed_project_location_items (
  project_id BIGINT NOT NULL,
  location_id BIGINT NOT NULL,
  structure_id BIGINT NOT NULL,

  quantity NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  amount NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  co_fund NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (co_fund >= 0),
  community_contribution NUMERIC(16, 2) NOT NULL DEFAULT 0
    CHECK (community_contribution >= 0),
  project_contribution NUMERIC(16, 2) NOT NULL DEFAULT 0
    CHECK (project_contribution >= 0),
  employment NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (employment >= 0),

  PRIMARY KEY (project_id, location_id, structure_id),

  CONSTRAINT watershed_project_location_items_location_fk
    FOREIGN KEY (project_id, location_id)
    REFERENCES public.watershed_project_locations(project_id, location_id)
    ON DELETE CASCADE,

  -- A Location can share only an intervention that is in the project.
  CONSTRAINT watershed_project_location_items_item_fk
    FOREIGN KEY (project_id, structure_id)
    REFERENCES public.watershed_project_items(project_id, structure_id)
    ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- 5. Villages chosen for a project at a Location
-- ---------------------------------------------------------------------

CREATE TABLE public.watershed_project_villages (
  project_id BIGINT NOT NULL,
  location_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL
    CHECK (location_sps_code ~ '^[0-9]{2}$'),
  village_id BIGINT NOT NULL,

  -- A village is chosen once in a project.
  PRIMARY KEY (project_id, village_id),

  CONSTRAINT watershed_project_villages_location_fk
    FOREIGN KEY (project_id, location_id)
    REFERENCES public.watershed_project_locations(project_id, location_id)
    ON DELETE CASCADE,

  -- The village must belong to the same Location.
  CONSTRAINT watershed_project_villages_village_fk
    FOREIGN KEY (village_id, location_id, location_sps_code)
    REFERENCES public.villages(id, location_id, location_sps_code)
    ON UPDATE CASCADE
);

CREATE INDEX watershed_project_villages_location_idx
  ON public.watershed_project_villages(project_id, location_id);

-- ---------------------------------------------------------------------
-- 6. Estimates pick a project. Empty for estimates saved before this
--    migration. A project that has estimates cannot be deleted.
-- ---------------------------------------------------------------------

ALTER TABLE public.watershed_estimates
  ADD COLUMN IF NOT EXISTS project_id BIGINT
    REFERENCES public.watershed_projects(id);

CREATE INDEX IF NOT EXISTS watershed_estimates_project_idx
  ON public.watershed_estimates(project_id);

-- Same view as before, with the project added at the end.
CREATE OR REPLACE VIEW public.view_watershed_estimates AS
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
  e.updated_at,
  pr.sps_code AS project_code
FROM public.watershed_estimates e
JOIN public.locations l ON l.sps_code = e.location_sps_code
JOIN public.villages v ON v.id = e.village_id
JOIN public.watershed_structures s ON s.code = e.structure_code
LEFT JOIN public.watershed_projects pr ON pr.id = e.project_id;

-- ---------------------------------------------------------------------
-- 7. Views: codes first, then names. Open these (not the tables) to read
--    or filter data, or to export it to Excel.
-- ---------------------------------------------------------------------

-- One row per project. project_cost = total of the Amount column.
CREATE VIEW public.view_watershed_projects AS
SELECT
  pr.sps_code AS project_code,
  f.short_name AS funder_short_name,
  f.name AS funder_name,
  pr.name AS project_name,
  pr.project_date,
  pr.start_date,
  pr.end_date,
  COALESCE(t.project_cost, 0) AS project_cost,
  COALESCE(lc.location_count, 0) AS location_count,
  pr.remark
FROM public.watershed_projects pr
JOIN public.funders f ON f.id = pr.funder_id
LEFT JOIN (
  SELECT project_id, SUM(amount) AS project_cost
  FROM public.watershed_project_items
  GROUP BY project_id
) t ON t.project_id = pr.id
LEFT JOIN (
  SELECT project_id, COUNT(*) AS location_count
  FROM public.watershed_project_locations
  GROUP BY project_id
) lc ON lc.project_id = pr.id;

-- One row per project, Location and intervention.
CREATE VIEW public.view_watershed_project_location_items AS
SELECT
  pr.sps_code AS project_code,
  pr.name AS project_name,
  pl.location_sps_code,
  l.name AS location_name,
  s.code AS structure_code,
  s.name AS structure_name,
  pi.unit,
  li.quantity,
  li.amount,
  li.co_fund,
  li.community_contribution,
  li.project_contribution,
  li.employment
FROM public.watershed_project_location_items li
JOIN public.watershed_projects pr ON pr.id = li.project_id
JOIN public.watershed_project_locations pl
  ON pl.project_id = li.project_id AND pl.location_id = li.location_id
JOIN public.locations l ON l.id = li.location_id
JOIN public.watershed_structures s ON s.id = li.structure_id
JOIN public.watershed_project_items pi
  ON pi.project_id = li.project_id AND pi.structure_id = li.structure_id;

COMMIT;
