-- =====================================================================
-- Migration 032: Programs table and the Location-Program link.
--
-- WHAT THIS DOES
--   1. Creates `programs` with the six SPS programs that are listed on
--      the Admin page (so the login, roles and users can refer to them).
--   2. Creates `location_programs`: which Programs run at which Location.
--      Used later by the user form (a Location-level user is given one
--      Location and one or more of that Location's Programs).
--   3. Maps Watershed to every Location that exists today (Watershed is
--      the only program running now). You can remove it per Location
--      afterwards in Location Master.
--
-- Safe to run once. Run with:
--   node server/run-migration.cjs 032_programs.sql
-- =====================================================================
BEGIN;

CREATE TABLE public.programs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code TEXT NOT NULL UNIQUE
        CHECK (code ~ '^[A-Z]{2,6}$'),
    name TEXT NOT NULL UNIQUE
        CHECK (BTRIM(name) <> ''),
    status TEXT NOT NULL DEFAULT 'Future'
        CHECK (status IN ('Active', 'Future')),
    sort_order INTEGER NOT NULL DEFAULT 0
);

INSERT INTO public.programs (code, name, status, sort_order) VALUES
    ('WS',  'Watershed',                       'Active', 1),
    ('AGR', 'Agriculture',                     'Future', 2),
    ('LIV', 'Livestock',                       'Future', 3),
    ('SHG', 'Self Help Groups',                'Future', 4),
    ('EHN', 'Entitalment, Health & Nutrition', 'Future', 5),
    ('CM',  'Community Media',                 'Future', 6);

CREATE TABLE public.location_programs (
    location_id BIGINT NOT NULL
        REFERENCES public.locations(id),
    program_id BIGINT NOT NULL
        REFERENCES public.programs(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (location_id, program_id)
);

CREATE INDEX location_programs_program_idx
    ON public.location_programs(program_id);

INSERT INTO public.location_programs (location_id, program_id)
SELECT l.id, p.id
FROM public.locations l
CROSS JOIN public.programs p
WHERE p.code = 'WS';

COMMIT;
