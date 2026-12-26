-- =====================================================================
-- ONE-TIME UPGRADE for a database that was built BEFORE 25 Dec 2026.
--
-- Why this file exists
--   The table files in database/migrations now contain all the rules below.
--   A NEW database gets them automatically. A database that already exists
--   (like your test database) does not run old migration files again, so
--   this script brings it to the same state, once, WITHOUT losing data.
--
--   This is NOT a migration: the migration runner never runs it.
--   Run it by hand:   node server/run-upgrade.cjs database/upgrades/2026-12-25_apply_rules_to_existing_database.sql
--   When the database is emptied before the real data, delete this folder
--   (database/upgrades) and server/run-upgrade.cjs. A new database does not
--   need them.
--
-- What it does
--   1. Tidies the data in a safe way: Census Codes get zeros in front
--      (State 2, District 3, Sub-District 5, Village 6 digits), Job Card
--      numbers lose spaces and become CAPITALS, Vendor PAN / GST become
--      capitals without spaces, empty text becomes "not entered".
--   2. Checks every record against the new rules. If anything breaks a rule
--      (or is repeated) the script STOPS, changes NOTHING and prints the list.
--      Fix those records in the screens, then run the script again.
--   3. Adds the rules: digits, unique Census Codes (whole country), unique
--      Panchayat / Village names, Family SSSM 8 digits, Member SSSM 9 digits,
--      bank account digits, Vendor PAN / GST / PIN / phone formats, unique
--      Vendor PAN, GST and bank account, Job Card clean-up on every save.
--
-- It can be run again safely (it replaces its own rules).
-- Take a database backup first.
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- 1. Tidy
-- ---------------------------------------------------------------------

UPDATE public.states       SET census_code = LPAD(census_code, 2, '0') WHERE LENGTH(census_code) < 2;
UPDATE public.districts    SET census_code = LPAD(census_code, 3, '0') WHERE LENGTH(census_code) < 3;
UPDATE public.subdistricts SET census_code = LPAD(census_code, 5, '0') WHERE LENGTH(census_code) < 5;
UPDATE public.villages     SET census_code = LPAD(census_code, 6, '0') WHERE LENGTH(census_code) < 6;

UPDATE public.vendors
   SET state_census_code = LPAD(state_census_code, 2, '0')
 WHERE state_census_code ~ '^[0-9]$';

UPDATE public.vendors
   SET district_census_code = LPAD(district_census_code, 3, '0')
 WHERE district_census_code ~ '^[0-9]{1,2}$';

CREATE OR REPLACE FUNCTION public.clean_job_card(value TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT NULLIF(UPPER(REGEXP_REPLACE(BTRIM(value), '\s+', '', 'g')), '')
$$;

UPDATE public.households
   SET job_card_number = public.clean_job_card(job_card_number)
 WHERE job_card_number IS DISTINCT FROM public.clean_job_card(job_card_number);

UPDATE public.members
   SET job_card_member_id = public.clean_job_card(job_card_member_id)
 WHERE job_card_member_id IS DISTINCT FROM public.clean_job_card(job_card_member_id);

UPDATE public.members
   SET account_number = NULLIF(REGEXP_REPLACE(account_number, '\s+', '', 'g'), '')
 WHERE account_number IS NOT NULL
   AND account_number IS DISTINCT FROM
       NULLIF(REGEXP_REPLACE(account_number, '\s+', '', 'g'), '');

UPDATE public.vendors SET
  pan = NULLIF(UPPER(REGEXP_REPLACE(pan, '\s+', '', 'g')), ''),
  gst_registration_no =
    NULLIF(UPPER(REGEXP_REPLACE(gst_registration_no, '\s+', '', 'g')), ''),
  pin_code = NULLIF(REGEXP_REPLACE(pin_code, '\s+', '', 'g'), ''),
  contact_number = NULLIF(REGEXP_REPLACE(contact_number, '\s+', '', 'g'), ''),
  account_number = NULLIF(REGEXP_REPLACE(account_number, '\s+', '', 'g'), '');

-- Finish any waiting row checks now, so the table changes below can run.
SET CONSTRAINTS ALL IMMEDIATE;

-- ---------------------------------------------------------------------
-- 2. Check everything; stop with a list if anything is wrong
-- ---------------------------------------------------------------------

DO $$
DECLARE
  found TEXT;
BEGIN
  SELECT string_agg(line, E'\n') INTO found FROM (
    -- Census Code length / zero / range
    SELECT 'State "' || name || '" (id ' || id || ') has Census Code "' || census_code
           || '" - must be 2 digits, not zero' AS line
    FROM public.states
    WHERE census_code !~ '^[0-9]{2}$' OR census_code = '00'
    UNION ALL
    SELECT 'District "' || name || '" (id ' || id || ') has Census Code "' || census_code
           || '" - must be 3 digits, not zero'
    FROM public.districts
    WHERE census_code !~ '^[0-9]{3}$' OR census_code = '000'
    UNION ALL
    SELECT 'Sub-District "' || name || '" (id ' || id || ') has Census Code "' || census_code
           || '" - must be 5 digits, not zero'
    FROM public.subdistricts
    WHERE census_code !~ '^[0-9]{5}$' OR census_code = '00000'
    UNION ALL
    SELECT 'Village "' || name || '" (id ' || id || ') has Census Code "' || census_code
           || '" - must be 6 digits, from 000001 to 799999'
    FROM public.villages
    WHERE census_code !~ '^[0-7][0-9]{5}$' OR census_code = '000000'
    -- Repeated Census Codes (the whole country)
    UNION ALL
    SELECT 'District Census Code ' || census_code || ' is repeated: ' || names FROM (
      SELECT census_code, string_agg(name || ' (id ' || id || ')', ', ' ORDER BY id) AS names
      FROM public.districts GROUP BY census_code HAVING COUNT(*) > 1 LIMIT 20) d
    UNION ALL
    SELECT 'Sub-District Census Code ' || census_code || ' is repeated: ' || names FROM (
      SELECT census_code, string_agg(name || ' (id ' || id || ')', ', ' ORDER BY id) AS names
      FROM public.subdistricts GROUP BY census_code HAVING COUNT(*) > 1 LIMIT 20) s
    UNION ALL
    SELECT 'Village Census Code ' || census_code || ' is repeated: ' || names FROM (
      SELECT census_code, string_agg(name || ' (id ' || id || ')', ', ' ORDER BY id) AS names
      FROM public.villages GROUP BY census_code HAVING COUNT(*) > 1 LIMIT 20) v
    -- Repeated names
    UNION ALL
    SELECT 'Panchayat name repeated in the same Block and Sub-District: ' || names FROM (
      SELECT string_agg(name || ' (id ' || id || ')', ', ' ORDER BY id) AS names
      FROM public.panchayats
      GROUP BY block_id, subdistrict_id, LOWER(BTRIM(name))
      HAVING COUNT(*) > 1 LIMIT 20) p
    UNION ALL
    SELECT 'Village name repeated in the same Panchayat: ' || names FROM (
      SELECT string_agg(name || ' (id ' || id || ')', ', ' ORDER BY id) AS names
      FROM public.villages
      GROUP BY panchayat_id, LOWER(BTRIM(name))
      HAVING COUNT(*) > 1 LIMIT 20) vn
    -- Job Cards repeated after clean-up
    UNION ALL
    SELECT 'Household Job Card Number ' || job_card_number || ' is repeated in households: ' || ids FROM (
      SELECT job_card_number, string_agg(sps_code, ', ' ORDER BY id) AS ids
      FROM public.households WHERE job_card_number IS NOT NULL
      GROUP BY job_card_number HAVING COUNT(*) > 1 LIMIT 20) h
    UNION ALL
    SELECT 'Member Job Card Member ID ' || job_card_member_id || ' is repeated in members: ' || ids FROM (
      SELECT job_card_member_id, string_agg(sps_code, ', ' ORDER BY id) AS ids
      FROM public.members WHERE job_card_member_id IS NOT NULL
      GROUP BY job_card_member_id HAVING COUNT(*) > 1 LIMIT 20) m
    -- SSSM IDs and bank accounts
    UNION ALL
    SELECT 'Household ' || sps_code || ' Family SSSM ID "' || family_sssm_id
           || '" must be exactly 8 digits'
    FROM public.households
    WHERE family_sssm_id IS NOT NULL AND family_sssm_id !~ '^[0-9]{8}$'
    UNION ALL
    SELECT 'Member ' || sps_code || ' Member SSSM ID "' || member_sssm_id
           || '" must be exactly 9 digits'
    FROM public.members
    WHERE member_sssm_id IS NOT NULL AND member_sssm_id !~ '^[0-9]{9}$'
    UNION ALL
    SELECT 'Member ' || sps_code || ' Bank Account Number "' || account_number
           || '" must be digits only, 9 to 18 digits'
    FROM public.members
    WHERE account_number IS NOT NULL AND account_number !~ '^[0-9]{9,18}$'
    -- Vendors
    UNION ALL
    SELECT 'Vendor "' || vendor_name || '" (id ' || id || ') has PAN "' || pan
           || '" - must be like ABCDE1234F'
    FROM public.vendors
    WHERE pan IS NOT NULL AND pan !~ '^[A-Z]{5}[0-9]{4}[A-Z]$'
    UNION ALL
    SELECT 'Vendor "' || vendor_name || '" (id ' || id || ') has GST No. "'
           || gst_registration_no || '" - must be 15 characters like 23ABCDE1234F1Z5'
    FROM public.vendors
    WHERE gst_registration_no IS NOT NULL
      AND gst_registration_no !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'
    UNION ALL
    SELECT 'Vendor "' || vendor_name || '" (id ' || id || ') has PIN Code "'
           || pin_code || '" - must be 6 digits'
    FROM public.vendors
    WHERE pin_code IS NOT NULL AND pin_code !~ '^[1-9][0-9]{5}$'
    UNION ALL
    SELECT 'Vendor "' || vendor_name || '" (id ' || id || ') has Contact Number "'
           || contact_number || '" - must be 10 digits'
    FROM public.vendors
    WHERE contact_number IS NOT NULL AND contact_number !~ '^[0-9]{10}$'
    UNION ALL
    SELECT 'Vendor "' || vendor_name || '" (id ' || id || ') has Account Number "'
           || account_number || '" - must be digits only, 9 to 18 digits'
    FROM public.vendors
    WHERE account_number IS NOT NULL AND account_number !~ '^[0-9]{9,18}$'
    UNION ALL
    SELECT 'Vendors ' || names || ' share PAN ' || pan FROM (
      SELECT pan, string_agg(vendor_name || ' (id ' || id || ')', ', ' ORDER BY id) AS names
      FROM public.vendors WHERE pan IS NOT NULL
      GROUP BY pan HAVING COUNT(*) > 1 LIMIT 20) vp
    UNION ALL
    SELECT 'Vendors ' || names || ' share GST No. ' || g FROM (
      SELECT gst_registration_no AS g,
             string_agg(vendor_name || ' (id ' || id || ')', ', ' ORDER BY id) AS names
      FROM public.vendors WHERE gst_registration_no IS NOT NULL
      GROUP BY gst_registration_no HAVING COUNT(*) > 1 LIMIT 20) vg
    UNION ALL
    SELECT 'Vendors ' || names || ' share Bank Account ' || account_number FROM (
      SELECT account_number,
             string_agg(vendor_name || ' (id ' || id || ')', ', ' ORDER BY id) AS names
      FROM public.vendors WHERE account_number IS NOT NULL AND bank_id IS NOT NULL
      GROUP BY bank_id, account_number HAVING COUNT(*) > 1 LIMIT 20) va
  ) all_found;

  IF found IS NOT NULL THEN
    RAISE EXCEPTION E'Rule check failed. NOTHING was changed. Fix these records in the screens, then run this script again:\n%', found;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 3. Add the rules (same names as in the migration files)
-- ---------------------------------------------------------------------

-- Census Code digits
ALTER TABLE public.states DROP CONSTRAINT IF EXISTS states_census_code_check;
ALTER TABLE public.states DROP CONSTRAINT IF EXISTS states_census_code_digits;
ALTER TABLE public.states ADD CONSTRAINT states_census_code_digits
  CHECK (census_code ~ '^[0-9]{2}$' AND census_code <> '00');

ALTER TABLE public.districts DROP CONSTRAINT IF EXISTS districts_census_code_check;
ALTER TABLE public.districts DROP CONSTRAINT IF EXISTS districts_census_code_digits;
ALTER TABLE public.districts ADD CONSTRAINT districts_census_code_digits
  CHECK (census_code ~ '^[0-9]{3}$' AND census_code <> '000');

ALTER TABLE public.subdistricts DROP CONSTRAINT IF EXISTS subdistricts_census_code_check;
ALTER TABLE public.subdistricts DROP CONSTRAINT IF EXISTS subdistricts_census_code_digits;
ALTER TABLE public.subdistricts ADD CONSTRAINT subdistricts_census_code_digits
  CHECK (census_code ~ '^[0-9]{5}$' AND census_code <> '00000');

ALTER TABLE public.villages DROP CONSTRAINT IF EXISTS villages_census_code_check;
ALTER TABLE public.villages DROP CONSTRAINT IF EXISTS villages_census_code_digits;
ALTER TABLE public.villages ADD CONSTRAINT villages_census_code_digits
  CHECK (census_code ~ '^[0-7][0-9]{5}$' AND census_code <> '000000');

-- Census Codes unique in the whole country
DROP INDEX IF EXISTS public.districts_census_code_unique;
CREATE UNIQUE INDEX districts_census_code_unique ON public.districts (census_code);

DROP INDEX IF EXISTS public.subdistricts_census_code_unique;
CREATE UNIQUE INDEX subdistricts_census_code_unique ON public.subdistricts (census_code);

DROP INDEX IF EXISTS public.villages_census_code_unique;
CREATE UNIQUE INDEX villages_census_code_unique ON public.villages (census_code);

-- Names
CREATE UNIQUE INDEX IF NOT EXISTS panchayats_block_subdistrict_name_unique
  ON public.panchayats (block_id, subdistrict_id, LOWER(BTRIM(name)));

CREATE UNIQUE INDEX IF NOT EXISTS villages_panchayat_name_unique
  ON public.villages (panchayat_id, LOWER(BTRIM(name)));

-- SSSM IDs and member bank account
ALTER TABLE public.households DROP CONSTRAINT IF EXISTS households_family_sssm_id_check;
ALTER TABLE public.households DROP CONSTRAINT IF EXISTS households_family_sssm_id_length;
ALTER TABLE public.households ADD CONSTRAINT households_family_sssm_id_length
  CHECK (family_sssm_id IS NULL OR family_sssm_id ~ '^[0-9]{8}$');

ALTER TABLE public.members DROP CONSTRAINT IF EXISTS members_member_sssm_id_check;
ALTER TABLE public.members DROP CONSTRAINT IF EXISTS members_member_sssm_id_length;
ALTER TABLE public.members ADD CONSTRAINT members_member_sssm_id_length
  CHECK (member_sssm_id IS NULL OR member_sssm_id ~ '^[0-9]{9}$');

ALTER TABLE public.members DROP CONSTRAINT IF EXISTS members_account_number_digits;
ALTER TABLE public.members ADD CONSTRAINT members_account_number_digits
  CHECK (account_number IS NULL OR account_number ~ '^[0-9]{9,18}$');

-- Job Card clean-up on every save
CREATE OR REPLACE FUNCTION public.clean_household_job_card()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.job_card_number := public.clean_job_card(NEW.job_card_number);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.clean_member_job_card()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.job_card_member_id := public.clean_job_card(NEW.job_card_member_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS households_clean_job_card ON public.households;
CREATE TRIGGER households_clean_job_card
  BEFORE INSERT OR UPDATE ON public.households
  FOR EACH ROW EXECUTE FUNCTION public.clean_household_job_card();

DROP TRIGGER IF EXISTS members_clean_job_card ON public.members;
CREATE TRIGGER members_clean_job_card
  BEFORE INSERT OR UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.clean_member_job_card();

-- Vendors
ALTER TABLE public.vendors DROP CONSTRAINT IF EXISTS vendors_pan_format;
ALTER TABLE public.vendors ADD CONSTRAINT vendors_pan_format
  CHECK (pan IS NULL OR pan ~ '^[A-Z]{5}[0-9]{4}[A-Z]$');

ALTER TABLE public.vendors DROP CONSTRAINT IF EXISTS vendors_gst_format;
ALTER TABLE public.vendors ADD CONSTRAINT vendors_gst_format
  CHECK (gst_registration_no IS NULL
         OR gst_registration_no ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$');

ALTER TABLE public.vendors DROP CONSTRAINT IF EXISTS vendors_pin_code_format;
ALTER TABLE public.vendors ADD CONSTRAINT vendors_pin_code_format
  CHECK (pin_code IS NULL OR pin_code ~ '^[1-9][0-9]{5}$');

ALTER TABLE public.vendors DROP CONSTRAINT IF EXISTS vendors_contact_number_format;
ALTER TABLE public.vendors ADD CONSTRAINT vendors_contact_number_format
  CHECK (contact_number IS NULL OR contact_number ~ '^[0-9]{10}$');

ALTER TABLE public.vendors DROP CONSTRAINT IF EXISTS vendors_account_number_digits;
ALTER TABLE public.vendors ADD CONSTRAINT vendors_account_number_digits
  CHECK (account_number IS NULL OR account_number ~ '^[0-9]{9,18}$');

CREATE UNIQUE INDEX IF NOT EXISTS vendors_pan_unique
  ON public.vendors (pan) WHERE pan IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS vendors_gst_unique
  ON public.vendors (gst_registration_no) WHERE gst_registration_no IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS vendors_bank_account_unique
  ON public.vendors (bank_id, account_number)
  WHERE account_number IS NOT NULL AND bank_id IS NOT NULL;

COMMIT;
