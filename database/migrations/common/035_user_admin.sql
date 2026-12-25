-- =====================================================================
-- Migration 035: who did what in the login log.
--
-- WHAT THIS DOES
--   auth_log gets two columns: actor_id (the admin who did the action,
--   for example who created a user or reset a password) and detail
--   (a short note). Used by the User Management screen.
--
-- Run with:
--   node server/run-migration.cjs 035_user_admin.sql
-- =====================================================================
BEGIN;

ALTER TABLE public.auth_log
    ADD COLUMN IF NOT EXISTS actor_id BIGINT
        REFERENCES public.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS detail TEXT;

COMMIT;
