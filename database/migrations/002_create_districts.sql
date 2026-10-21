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

    census_code TEXT NOT NULL
        CHECK (census_code ~ '^[0-9]+$'),

    state_id BIGINT NOT NULL
        REFERENCES public.states(id),

    UNIQUE (state_id, census_code)
);

CREATE UNIQUE INDEX districts_state_name_unique
    ON public.districts (state_id, LOWER(BTRIM(name)));

COMMIT;