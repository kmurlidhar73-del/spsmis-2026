BEGIN;

-- These keys allow the database to check that
-- Block and Sub-District belong to the same District.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.blocks'::regclass
      AND conname = 'blocks_id_district_unique'
  ) THEN
    ALTER TABLE public.blocks
      ADD CONSTRAINT blocks_id_district_unique
      UNIQUE (id, district_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.subdistricts'::regclass
      AND conname = 'subdistricts_id_district_unique'
  ) THEN
    ALTER TABLE public.subdistricts
      ADD CONSTRAINT subdistricts_id_district_unique
      UNIQUE (id, district_id);
  END IF;
END;
$$;
CREATE TABLE public.panchayats (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    sps_code TEXT GENERATED ALWAYS AS (
        'PN-' ||
        CASE
            WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
            ELSE id::TEXT
        END
    ) STORED UNIQUE,

    name TEXT NOT NULL
        CHECK (BTRIM(name) <> ''),

    district_id BIGINT NOT NULL
        REFERENCES public.districts(id),

    block_id BIGINT NOT NULL,

    subdistrict_id BIGINT NOT NULL,

    remark TEXT NOT NULL DEFAULT '',

    CONSTRAINT panchayats_block_district_fk
        FOREIGN KEY (block_id, district_id)
        REFERENCES public.blocks(id, district_id),

    CONSTRAINT panchayats_subdistrict_district_fk
        FOREIGN KEY (subdistrict_id, district_id)
        REFERENCES public.subdistricts(id, district_id)
);

-- A Panchayat name is used once inside the same Block and Sub-District.
CREATE UNIQUE INDEX panchayats_block_subdistrict_name_unique
    ON public.panchayats (block_id, subdistrict_id, LOWER(BTRIM(name)));

COMMIT;