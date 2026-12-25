-- 1. Co-funding of an estimate: one co-funder Project and a typed amount.
--    Set by the SPS level when the Administrative Sanction is given.
--      Project cost = Estimated cost (grand_total) - co_fund_amount
-- 2. Labour cost and Wage rate (typed in Basic Information).
--      Material cost = Estimated cost - Labour cost        (calculated)
--      Person days   = Labour cost / Wage rate, whole number (calculated)
--    Only the two typed values are saved; the other two are never stored,
--    so they can never disagree with them.
BEGIN;

ALTER TABLE public.watershed_estimates
  ADD COLUMN IF NOT EXISTS co_project_id bigint
    REFERENCES public.watershed_projects(id),
  ADD COLUMN IF NOT EXISTS co_fund_amount numeric(16, 2);

ALTER TABLE public.watershed_estimates
  DROP CONSTRAINT IF EXISTS watershed_estimates_cofund_check;

ALTER TABLE public.watershed_estimates
  ADD CONSTRAINT watershed_estimates_cofund_check
  CHECK (
    (co_project_id IS NULL AND co_fund_amount IS NULL)
    OR (co_project_id IS NOT NULL AND co_fund_amount > 0)
  );

ALTER TABLE public.watershed_estimates
  ADD COLUMN IF NOT EXISTS labour_cost numeric(16, 2),
  ADD COLUMN IF NOT EXISTS wage_rate numeric(10, 2);

ALTER TABLE public.watershed_estimates
  DROP CONSTRAINT IF EXISTS watershed_estimates_labour_check;

ALTER TABLE public.watershed_estimates
  ADD CONSTRAINT watershed_estimates_labour_check
  CHECK (
    (labour_cost IS NULL OR labour_cost >= 0)
    AND (wage_rate IS NULL OR wage_rate > 0)
  );

COMMIT;
