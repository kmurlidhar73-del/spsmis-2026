-- Structure register: the structures that Program Admin has ADDED for
-- construction (Structure Entry > Add Structure).
--
-- One row per structure = the ROOT (original) estimate. Revisions of the
-- estimate belong to the same structure, so they never need a new row.
-- A structure that is not in this table does not appear in Structure Entry.

CREATE TABLE IF NOT EXISTS public.structure_register (
  estimate_id BIGINT PRIMARY KEY
    REFERENCES public.watershed_estimates (id),
  added_by BIGINT,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Structures that already have Actual data (made before this table existed)
-- are marked as added, so they stay visible.
INSERT INTO public.structure_register (estimate_id)
SELECT estimate_id FROM public.structure_contour_bund
UNION
SELECT estimate_id FROM public.structure_participants
ON CONFLICT (estimate_id) DO NOTHING;
