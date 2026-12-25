BEGIN;

CREATE TABLE public.blocks (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    sps_code TEXT GENERATED ALWAYS AS (
        'BL-' ||
        CASE
            WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
            ELSE id::TEXT
        END
    ) STORED UNIQUE,

    name TEXT NOT NULL
        CHECK (BTRIM(name) <> ''),

    census_code TEXT NOT NULL
        CHECK (census_code ~ '^[0-9]+$'),

    district_id BIGINT NOT NULL
        REFERENCES public.districts(id),

    remark TEXT NOT NULL DEFAULT ''
);

CREATE UNIQUE INDEX blocks_district_name_unique
    ON public.blocks (district_id, LOWER(BTRIM(name)));

CREATE UNIQUE INDEX blocks_district_census_unique
    ON public.blocks (district_id, census_code);

COMMIT;