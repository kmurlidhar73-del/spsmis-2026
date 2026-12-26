BEGIN;

CREATE TABLE public.subdistricts (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    sps_code TEXT GENERATED ALWAYS AS (
        'SD-' ||
        CASE
            WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
            ELSE id::TEXT
        END
    ) STORED UNIQUE,

    name TEXT NOT NULL
        CHECK (BTRIM(name) <> ''),

    -- Census 2011 Sub-District code: exactly 5 digits (zeros in front count).
    census_code TEXT NOT NULL
        CONSTRAINT subdistricts_census_code_digits
        CHECK (census_code ~ '^[0-9]{5}$' AND census_code <> '00000'),

    district_id BIGINT NOT NULL
        REFERENCES public.districts(id),

    remark TEXT NOT NULL DEFAULT ''
);

CREATE UNIQUE INDEX subdistricts_district_name_unique
    ON public.subdistricts (district_id, LOWER(BTRIM(name)));

-- Census 2011 codes are unique in the whole country, not only in a District.
CREATE UNIQUE INDEX subdistricts_census_code_unique
    ON public.subdistricts (census_code);

CREATE UNIQUE INDEX subdistricts_district_census_unique
    ON public.subdistricts (district_id, census_code);

COMMIT;