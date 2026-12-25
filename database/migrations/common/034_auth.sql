-- =====================================================================
-- Migration 034: Login - roles, users, sessions and the login log.
--
-- WHAT THIS DOES
--   roles          the eight roles (Super Admin, Program Admin, Program
--                  Officer, Data Entry, Program Coordinator, SPS Level,
--                  Competent Authority, Guest). Their tick boxes come
--                  later (role settings page).
--   users          one login per person. User ID = the email.
--                  Password is stored scrambled (never readable).
--   user_programs  Programs a user can work in.
--   user_locations Locations a Guest can see (chosen by the admin).
--   sessions       who is logged in (12 hours, then login again).
--   auth_log       every login, failed login, lock, logout and setup.
--
-- Run with:
--   node server/run-migration.cjs 034_auth.sql
-- =====================================================================
BEGIN;

CREATE TABLE public.roles (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code TEXT NOT NULL UNIQUE
        CHECK (code ~ '^[A-Z_]+$'),
    name TEXT NOT NULL UNIQUE
        CHECK (BTRIM(name) <> ''),
    level_code TEXT NOT NULL
        CHECK (level_code IN
            ('ADMIN', 'LOCATION', 'PROGRAM', 'SPS', 'COMPETENT', 'GUEST')),
    sort_order INTEGER NOT NULL DEFAULT 0
);

INSERT INTO public.roles (code, name, level_code, sort_order) VALUES
    ('SUPER_ADMIN',         'Super Admin',         'ADMIN',     1),
    ('PROGRAM_ADMIN',       'Program Admin',       'ADMIN',     2),
    ('PROGRAM_OFFICER',     'Program Officer',     'LOCATION',  3),
    ('DATA_ENTRY',          'Data Entry',          'LOCATION',  4),
    ('PROGRAM_COORDINATOR', 'Program Coordinator', 'PROGRAM',   5),
    ('SPS_LEVEL',           'SPS Level',           'SPS',       6),
    ('COMPETENT_AUTHORITY', 'Competent Authority', 'COMPETENT', 7),
    ('GUEST',               'Guest',               'GUEST',     8);

CREATE TABLE public.users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    staff_id BIGINT UNIQUE
        REFERENCES public.staff(id),

    full_name TEXT NOT NULL
        CHECK (BTRIM(full_name) <> ''),

    email TEXT NOT NULL
        CHECK (email = LOWER(email)
           AND email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),

    password_hash TEXT NOT NULL,

    role_id BIGINT NOT NULL
        REFERENCES public.roles(id),

    -- Location-level users: their ONE Location. Others: empty.
    location_id BIGINT
        REFERENCES public.locations(id),

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    -- Guest accounts can stop working by themselves after this date.
    valid_until DATE,

    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    last_login_at TIMESTAMPTZ,

    -- TRUE for the test people made for development quick sign-in.
    is_test BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX users_email_unique_idx
    ON public.users (LOWER(email));

CREATE INDEX users_role_idx ON public.users(role_id);

CREATE TABLE public.user_programs (
    user_id BIGINT NOT NULL
        REFERENCES public.users(id) ON DELETE CASCADE,
    program_id BIGINT NOT NULL
        REFERENCES public.programs(id),
    PRIMARY KEY (user_id, program_id)
);

CREATE TABLE public.user_locations (
    user_id BIGINT NOT NULL
        REFERENCES public.users(id) ON DELETE CASCADE,
    location_id BIGINT NOT NULL
        REFERENCES public.locations(id),
    PRIMARY KEY (user_id, location_id)
);

CREATE TABLE public.sessions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    user_id BIGINT NOT NULL
        REFERENCES public.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    ip TEXT,
    user_agent TEXT
);

CREATE INDEX sessions_user_idx ON public.sessions(user_id);
CREATE INDEX sessions_expires_idx ON public.sessions(expires_at);

CREATE TABLE public.auth_log (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
    email TEXT,
    event TEXT NOT NULL,
    ip TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX auth_log_created_idx ON public.auth_log(created_at);

COMMIT;
