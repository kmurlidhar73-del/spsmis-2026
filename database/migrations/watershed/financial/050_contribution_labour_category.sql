-- =====================================================================
-- 050 Community Contribution: Labour or Skilled Labour (S-Labour)
--
-- A contribution row of a person now says which list the person comes
-- from: the structure's Labour list or its S-Labour list. Existing rows
-- are Labour. A Vendor row keeps the default and ignores it.
-- =====================================================================

BEGIN;

ALTER TABLE public.structure_contributions
  ADD COLUMN labour_category TEXT NOT NULL DEFAULT 'LABOUR'
    CONSTRAINT structure_contributions_category_check
      CHECK (labour_category IN ('LABOUR', 'SKILLED'));

COMMIT;
