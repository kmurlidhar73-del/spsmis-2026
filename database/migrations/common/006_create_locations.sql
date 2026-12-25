BEGIN;

CREATE TABLE public.locations (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    sps_code TEXT NOT NULL UNIQUE
        CHECK (sps_code ~ '^[0-9]{2}$'),

    name TEXT NOT NULL
        CHECK (BTRIM(name) <> ''),

    short_name TEXT
        CONSTRAINT locations_short_name_check
            CHECK (short_name ~ '^[A-Z0-9]{2,6}$')
        CONSTRAINT locations_short_name_key
            UNIQUE,

    district_id BIGINT NOT NULL
        REFERENCES public.districts(id),

    block_id BIGINT NOT NULL,

    start_date DATE,

    remark TEXT NOT NULL DEFAULT '',

    CONSTRAINT locations_block_district_fk
        FOREIGN KEY (block_id, district_id)
        REFERENCES public.blocks(id, district_id)
);
ALTER TABLE public.locations
ADD COLUMN IF NOT EXISTS registration_number TEXT;
COMMIT;