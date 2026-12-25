-- Revised estimates (Watershed).
--
-- A fully approved estimate can be revised. A revision is a NEW row of
-- watershed_estimates that points to the first (original) estimate:
--   revision_of = id of the original estimate (NULL for the original itself)
--   revision_no = 0 for the original, 1 for "Revised 1", 2 for "Revised 2"
-- The original and every earlier revision stay on record, never overwritten.
-- A revision goes through ALL approval levels again. Its sanction number is
-- the original number with " Revised N" added (given when the revision is
-- created, so it is fixed from the start).
--
-- Run:  node server/run-migration.cjs

BEGIN;

ALTER TABLE public.watershed_estimates
  ADD COLUMN IF NOT EXISTS revision_of bigint
    REFERENCES public.watershed_estimates(id),
  ADD COLUMN IF NOT EXISTS revision_no integer NOT NULL DEFAULT 0;

ALTER TABLE public.watershed_estimates
  DROP CONSTRAINT IF EXISTS watershed_estimates_revision_check;

ALTER TABLE public.watershed_estimates
  ADD CONSTRAINT watershed_estimates_revision_check
  CHECK (
    (revision_of IS NULL AND revision_no = 0)
    OR (revision_of IS NOT NULL AND revision_no > 0)
  );

-- A revision number is used once for an estimate.
CREATE UNIQUE INDEX IF NOT EXISTS watershed_estimates_revision_key
  ON public.watershed_estimates (revision_of, revision_no)
  WHERE revision_of IS NOT NULL;

-- The number shown to people: EST-0001, or EST-0001 Revised 1.
CREATE OR REPLACE FUNCTION public.estimate_display_code(p_id bigint)
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT CASE
           WHEN e.revision_no > 0
             THEN r.sps_code || ' Revised ' || e.revision_no
           ELSE e.sps_code
         END
  FROM public.watershed_estimates e
  LEFT JOIN public.watershed_estimates r ON r.id = e.revision_of
  WHERE e.id = p_id
$$;

COMMIT;
