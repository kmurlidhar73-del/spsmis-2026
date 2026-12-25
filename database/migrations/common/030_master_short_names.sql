-- =====================================================================
-- Migration 030: Short Name in the Structure Master and Location Master.
--
-- WHAT THIS DOES
--   Adds a `short_name` column to watershed_structures (for example NB)
--   and to locations (for example BPS). The short names are used to build
--   the Technical Sanction and Administrative Sanction numbers, for
--   example ABF/BPS/NB/KOOP/001 (funder short name / Location short name /
--   Structure short name / village name / serial). The Funder Master
--   already has a short name (migration 010).
--
-- RULES (kept by the database)
--   - 2 to 6 characters, capital letters A-Z and digits 0-9 only.
--   - Unique inside its own master (one short name = one structure, one
--     short name = one Location).
--   - Existing rows start EMPTY (NULL). The screens ask for the short name
--     the next time a record is saved, so fill them in one by one.
--
-- A new installation already gets the column from 006 and 012 (the column
-- is written there too, like the Funder Master); on that database this
-- file changes nothing. On a database created before, it adds the column.
--
-- Run it once, in one transaction (server/run-migration.cjs does this).
-- Take a database backup first (see docs/database.md, "Backup").
-- =====================================================================

BEGIN;

ALTER TABLE public.watershed_structures
  ADD COLUMN IF NOT EXISTS short_name TEXT
    CONSTRAINT watershed_structures_short_name_check
      CHECK (short_name ~ '^[A-Z0-9]{2,6}$')
    CONSTRAINT watershed_structures_short_name_key
      UNIQUE;

ALTER TABLE public.locations
  ADD COLUMN IF NOT EXISTS short_name TEXT
    CONSTRAINT locations_short_name_check
      CHECK (short_name ~ '^[A-Z0-9]{2,6}$')
    CONSTRAINT locations_short_name_key
      UNIQUE;

COMMIT;
