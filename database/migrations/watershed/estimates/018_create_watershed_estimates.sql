-- Migration 018: Watershed Estimates (saved estimates).
-- One row per estimate. First supported structure: 203 Farm Bunding.
--
-- "inputs" holds the Input Sheet values of that structure type.
-- Basic Detail, Quantity Sheet, Abstract and Drawing are generated from
-- the inputs and the SOR rates, so they are not stored as separate tables.
-- "status" starts as draft. Approval steps (technical sanction,
-- administrative sanction, and the extra approval above 15 lakh) are
-- added later; only a draft can be edited.

BEGIN;

CREATE TABLE public.watershed_estimates (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  sps_code TEXT GENERATED ALWAYS AS (
    'EST-' ||
    CASE
      WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
      ELSE id::TEXT
    END
  ) STORED UNIQUE,

  -- Structure type code from watershed_structures (203 = Farm Bunding).
  structure_code TEXT NOT NULL
    REFERENCES public.watershed_structures(code),

  -- SOR chosen for this estimate; one SOR applies to all its rates.
  sor_entry_id BIGINT NOT NULL
    REFERENCES public.watershed_sor_entries(id),

  -- Location doing the estimate, and the village within that Location.
  location_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL
    CHECK (location_sps_code ~ '^[0-9]{2}$'),
  village_id BIGINT NOT NULL,

  -- Khasra record (gives the landowner). Optional while in draft.
  land_record_id BIGINT
    REFERENCES public.land_records(id),

  funder_id BIGINT
    REFERENCES public.funders(id),

  project_name TEXT NOT NULL DEFAULT '',
  work_name TEXT NOT NULL
    CHECK (BTRIM(work_name) <> ''),

  -- Decimal degrees.
  latitude NUMERIC(9, 6)
    CHECK (latitude BETWEEN -90 AND 90),
  longitude NUMERIC(9, 6)
    CHECK (longitude BETWEEN -180 AND 180),

  -- Every other Input Sheet value of this structure type.
  inputs JSONB NOT NULL DEFAULT '{}'::jsonb,

  -- Filled when the estimate is calculated and saved (later step).
  grand_total NUMERIC(16, 2),

  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN (
      'draft',
      'submitted',
      'technically_sanctioned',
      'administratively_sanctioned'
    )),

  remark TEXT NOT NULL DEFAULT '',

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT watershed_estimates_location_fk
    FOREIGN KEY (location_id, location_sps_code)
    REFERENCES public.locations(id, sps_code)
    ON UPDATE CASCADE,

  -- The village must belong to the same Location.
  CONSTRAINT watershed_estimates_village_fk
    FOREIGN KEY (village_id, location_id, location_sps_code)
    REFERENCES public.villages(id, location_id, location_sps_code)
    ON UPDATE CASCADE
);

CREATE INDEX watershed_estimates_location_idx
  ON public.watershed_estimates(location_id);

CREATE INDEX watershed_estimates_structure_idx
  ON public.watershed_estimates(structure_code);

CREATE INDEX watershed_estimates_sor_idx
  ON public.watershed_estimates(sor_entry_id);

COMMIT;