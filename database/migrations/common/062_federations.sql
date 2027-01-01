-- =====================================================================
-- 062  Federation: a new level between Block and Location
--
--   State > District > Block > FEDERATION > Location
--
--   One Block can have many Federations; one Federation can have many
--   Locations; a Location belongs to ONE Federation.
--
--   federations     the Federation Master (added by the Super Admin).
--                   It sits in a District, a Block and a Sub-District of
--                   that District. The code FD-001 is made by the system.
--   locations       gets federation_id. The database checks that the
--                   Federation is of the SAME District and Block as the
--                   Location. It may stay empty for the Locations that
--                   were saved before this update (the screen asks for it
--                   when a Location is saved).
--
--   The Registration Number of a Location stays saved but is no longer
--   shown (it belongs to the Federation now).
--
-- Take a database backup before running this file.
-- =====================================================================
BEGIN;

CREATE TABLE public.federations (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    sps_code TEXT GENERATED ALWAYS AS (
        'FD-' ||
        CASE
            WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
            ELSE id::TEXT
        END
    ) STORED UNIQUE,

    name TEXT NOT NULL
        CONSTRAINT federations_name_not_blank CHECK (BTRIM(name) <> ''),

    short_name TEXT
        CONSTRAINT federations_short_name_check
            CHECK (short_name ~ '^[A-Z0-9]{2,6}$'),

    district_id BIGINT NOT NULL REFERENCES public.districts(id),
    block_id BIGINT NOT NULL,
    subdistrict_id BIGINT NOT NULL,

    registration_number TEXT,
    registration_date DATE
        CONSTRAINT federations_registration_date_check
            CHECK (registration_date >= DATE '1900-01-01'),

    remark TEXT NOT NULL DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Block and Sub-District must belong to the chosen District.
    CONSTRAINT federations_block_district_fk
        FOREIGN KEY (block_id, district_id)
        REFERENCES public.blocks(id, district_id),
    CONSTRAINT federations_subdistrict_district_fk
        FOREIGN KEY (subdistrict_id, district_id)
        REFERENCES public.subdistricts(id, district_id),

    -- Lets a Location check that its Federation is in its District and Block.
    CONSTRAINT federations_id_district_block_unique
        UNIQUE (id, district_id, block_id)
);

-- The same Federation name cannot be used twice in one Block.
CREATE UNIQUE INDEX federations_block_name_unique
    ON public.federations (block_id, LOWER(BTRIM(name)));

CREATE INDEX federations_district_idx ON public.federations (district_id);

ALTER TABLE public.locations
    ADD COLUMN federation_id BIGINT;

-- Checked only when federation_id is filled in.
ALTER TABLE public.locations
    ADD CONSTRAINT locations_federation_fk
    FOREIGN KEY (federation_id, district_id, block_id)
    REFERENCES public.federations(id, district_id, block_id);

CREATE INDEX locations_federation_idx ON public.locations (federation_id);

COMMIT;
