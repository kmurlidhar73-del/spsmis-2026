BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.locations'::regclass
      AND conname = 'locations_id_sps_code_unique'
  ) THEN
    ALTER TABLE public.locations
      ADD CONSTRAINT locations_id_sps_code_unique
      UNIQUE (id, sps_code);
  END IF;
END;
$$;

ALTER TABLE public.panchayats
  ADD COLUMN location_id BIGINT NOT NULL,
  ADD COLUMN location_sps_code TEXT NOT NULL
    CHECK (location_sps_code ~ '^[0-9]{2}$'),

  ADD CONSTRAINT panchayats_location_fk
    FOREIGN KEY (location_id, location_sps_code)
    REFERENCES public.locations(id, sps_code)
    ON UPDATE CASCADE,

  ADD CONSTRAINT panchayats_id_location_unique
    UNIQUE (id, location_id, location_sps_code);

CREATE INDEX panchayats_location_idx
ON public.panchayats(location_id);

CREATE TABLE public.villages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  sps_code TEXT GENERATED ALWAYS AS (
    'VL-' ||
    CASE
      WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
      ELSE id::TEXT
    END
  ) STORED UNIQUE,

  name TEXT NOT NULL
    CHECK (BTRIM(name) <> ''),

  -- Census 2011 Village code: exactly 6 digits, 000001 to 799999.
  census_code TEXT NOT NULL
    CONSTRAINT villages_census_code_digits
    CHECK (census_code ~ '^[0-7][0-9]{5}$' AND census_code <> '000000'),

  panchayat_id BIGINT NOT NULL,

  location_id BIGINT NOT NULL,

  location_sps_code TEXT NOT NULL
    CHECK (location_sps_code ~ '^[0-9]{2}$'),

  latitude NUMERIC(9, 6)
    CHECK (latitude BETWEEN -90 AND 90),

  longitude NUMERIC(9, 6)
    CHECK (longitude BETWEEN -180 AND 180),

  remark TEXT NOT NULL DEFAULT '',

  CONSTRAINT villages_location_fk
    FOREIGN KEY (location_id, location_sps_code)
    REFERENCES public.locations(id, sps_code)
    ON UPDATE CASCADE,

  CONSTRAINT villages_panchayat_location_fk
    FOREIGN KEY (
      panchayat_id,
      location_id,
      location_sps_code
    )
    REFERENCES public.panchayats (
      id,
      location_id,
      location_sps_code
    )
    ON UPDATE CASCADE
);

-- Census 2011 codes are unique in the whole country.
CREATE UNIQUE INDEX villages_census_code_unique
ON public.villages (census_code);

-- A Village name is used once inside the same Panchayat.
CREATE UNIQUE INDEX villages_panchayat_name_unique
ON public.villages (panchayat_id, LOWER(BTRIM(name)));

CREATE INDEX villages_location_idx
ON public.villages(location_id);

CREATE INDEX villages_panchayat_idx
ON public.villages(panchayat_id);

CREATE OR REPLACE FUNCTION public.prevent_village_location_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.location_id IS DISTINCT FROM OLD.location_id THEN
    RAISE EXCEPTION
      'A Village Location cannot be changed after saving.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER villages_lock_location
BEFORE UPDATE OF location_id ON public.villages
FOR EACH ROW
EXECUTE FUNCTION public.prevent_village_location_change();

COMMIT;