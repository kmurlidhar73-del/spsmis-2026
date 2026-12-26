-- =====================================================================
-- ONE-TIME UPGRADE (26 Dec 2026): one Account Number = one Vendor.
--
-- Before: the same Account Number could be saved for two Vendors if the
-- Bank was different. Now an Account Number can belong to ONE Vendor only.
-- New databases get this rule from migration 017. This script gives the
-- same rule to a database that already exists. No data is changed.
--
-- Run by hand:
--   node server/run-upgrade.cjs database/upgrades/2026-12-26_vendor_account_number_unique.sql
-- If two Vendors share an Account Number, NOTHING is changed and the script
-- lists them. Correct them in Vendor Master, then run it again.
-- Delete this file when the database is emptied before the real data.
-- =====================================================================
BEGIN;

DO $$
DECLARE
  found TEXT;
BEGIN
  SELECT string_agg(
           'Vendors ' || names || ' share Account Number ' || account_number,
           E'\n')
    INTO found
  FROM (
    SELECT account_number,
           string_agg(vendor_name || ' (id ' || id || ')', ', ' ORDER BY id) AS names
    FROM public.vendors
    WHERE account_number IS NOT NULL
    GROUP BY account_number
    HAVING COUNT(*) > 1
  ) d;

  IF found IS NOT NULL THEN
    RAISE EXCEPTION E'Rule check failed. NOTHING was changed. Fix these records in Vendor Master, then run this script again:\n%', found;
  END IF;
END $$;

DROP INDEX IF EXISTS public.vendors_bank_account_unique;

CREATE UNIQUE INDEX IF NOT EXISTS vendors_account_number_unique
  ON public.vendors (account_number)
  WHERE account_number IS NOT NULL;

COMMIT;
