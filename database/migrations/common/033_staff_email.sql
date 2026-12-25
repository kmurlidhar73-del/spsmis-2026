-- =====================================================================
-- Migration 033: Email in the Staff Master.
--
-- WHAT THIS DOES
--   Adds `email` to staff. The email will be the person's login (User ID)
--   later. It is COMPULSORY on the Staff Master screen and server, but
--   staff saved earlier have no email, so the database allows empty (NULL)
--   for those old rows until someone opens and saves them.
--
-- RULES (kept by the database)
--   - A valid-looking email only (something@something.something).
--   - No two staff can share an email (capital/small letters ignored).
--
-- Run with:
--   node server/run-migration.cjs 033_staff_email.sql
-- =====================================================================
BEGIN;

ALTER TABLE public.staff
    ADD COLUMN IF NOT EXISTS email TEXT;

ALTER TABLE public.staff
    ADD CONSTRAINT staff_email_format_check
    CHECK (email IS NULL OR email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');

CREATE UNIQUE INDEX staff_email_unique_idx
    ON public.staff (LOWER(email))
    WHERE email IS NOT NULL;

COMMIT;
