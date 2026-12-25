-- Community contribution of an estimate (Watershed).
--
-- Typed by the Program Officer in Basic Information while preparing the
-- estimate. Amounts of an estimate:
--   Estimated cost (grand_total)
--     = Project share + Community contribution + Co-fund
--   Project share = Estimated cost - Community contribution - Co-fund
-- Project share is calculated, never saved.
--
-- Run:  node server/run-migration.cjs

BEGIN;

ALTER TABLE public.watershed_estimates
  ADD COLUMN IF NOT EXISTS community_contribution numeric(16, 2);

ALTER TABLE public.watershed_estimates
  DROP CONSTRAINT IF EXISTS watershed_estimates_community_contribution_check;

ALTER TABLE public.watershed_estimates
  ADD CONSTRAINT watershed_estimates_community_contribution_check
  CHECK (community_contribution IS NULL OR community_contribution >= 0);

COMMIT;
