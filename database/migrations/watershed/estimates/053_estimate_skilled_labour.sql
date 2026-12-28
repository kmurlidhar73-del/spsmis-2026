-- Skilled labour of an estimate (typed in Basic Information).
--   Skilled labour cost and Skilled wage rate are typed and saved.
--   Skilled labour days = Skilled labour cost / Skilled wage rate
--   Material cost = Estimated cost - Labour cost - Skilled labour cost
-- The calculated values are never stored, so they can never disagree with
-- the typed ones. Estimates made before this file have both values empty
-- (treated as zero), so their Material cost does not change.
BEGIN;

ALTER TABLE public.watershed_estimates
  ADD COLUMN IF NOT EXISTS skilled_labour_cost numeric(16, 2),
  ADD COLUMN IF NOT EXISTS skilled_wage_rate numeric(10, 2);

ALTER TABLE public.watershed_estimates
  DROP CONSTRAINT IF EXISTS watershed_estimates_skilled_check;

ALTER TABLE public.watershed_estimates
  ADD CONSTRAINT watershed_estimates_skilled_check
  CHECK (
    (skilled_labour_cost IS NULL OR skilled_labour_cost >= 0)
    AND (skilled_wage_rate IS NULL OR skilled_wage_rate > 0)
  );

COMMIT;
