-- =====================================================================
-- 044 Structure Labour
--
-- The workers who worked on a structure (a separate list from the
-- Participants). A Labour payment later offers only these people, so the
-- user does not search a list of hundreds of Members.
--
-- One Member can be added only once to one structure.
-- Filter columns (location, village, structure code ...) are filled by the
-- server, as in structure_participants, so a downloaded table filters easily.
-- =====================================================================

BEGIN;

CREATE TABLE public.structure_labour (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  -- Filter columns (filled by the server)
  estimate_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL,

  member_id BIGINT NOT NULL REFERENCES public.members(id),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_labour_estimate_fk
    FOREIGN KEY (
      estimate_id,
      structure_code,
      location_sps_code,
      village_id,
      village_census_code
    )
    REFERENCES public.watershed_estimates (
      id,
      structure_code,
      location_sps_code,
      village_id,
      village_census_code
    )
    ON UPDATE CASCADE
    ON DELETE CASCADE,

  -- The same person cannot be added twice to one structure.
  CONSTRAINT structure_labour_member_unique
    UNIQUE (estimate_id, member_id)
);

CREATE INDEX structure_labour_member_idx
  ON public.structure_labour(member_id);
CREATE INDEX structure_labour_location_idx
  ON public.structure_labour(location_sps_code);
CREATE INDEX structure_labour_village_idx
  ON public.structure_labour(village_id);
CREATE INDEX structure_labour_structure_idx
  ON public.structure_labour(structure_code);

COMMIT;
