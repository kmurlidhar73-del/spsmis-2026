-- Initial State Master table.
-- Provisional generated code format: ST-001.
-- Already created manually in the current development database.
-- Save this script for setting up a NEW database.

BEGIN;

CREATE TABLE public.states (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code TEXT GENERATED ALWAYS AS (
        'ST-' ||
        CASE
            WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
            ELSE id::TEXT
        END
    ) STORED UNIQUE,
    name TEXT NOT NULL CHECK (BTRIM(name) <> ''),
    census_code TEXT NOT NULL UNIQUE
        CHECK (census_code ~ '^[0-9]+$')
);

CREATE UNIQUE INDEX states_name_unique
    ON public.states (LOWER(BTRIM(name)));

COMMIT;