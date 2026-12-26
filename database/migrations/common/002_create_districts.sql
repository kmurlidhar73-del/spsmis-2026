BEGIN;

CREATE TABLE public.districts (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    code TEXT GENERATED ALWAYS AS (
        'DT-' ||
        CASE
            WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
            ELSE id::TEXT
        END
    ) STORED UNIQUE,

    name TEXT NOT NULL CHECK (BTRIM(name) <> ''),

    -- Census 2011 District code: exactly 3 digits (zeros in front count).
    census_code TEXT NOT NULL
        CONSTRAINT districts_census_code_digits
        CHECK (census_code ~ '^[0-9]{3}$' AND census_code <> '000'),

    state_id BIGINT NOT NULL
        REFERENCES public.states(id),

    UNIQUE (state_id, census_code)
);

-- Census 2011 codes are unique in the whole country, not only in a State.
CREATE UNIQUE INDEX districts_census_code_unique
    ON public.districts (census_code);

CREATE UNIQUE INDEX districts_state_name_unique
    ON public.districts (state_id, LOWER(BTRIM(name)));

COMMIT;