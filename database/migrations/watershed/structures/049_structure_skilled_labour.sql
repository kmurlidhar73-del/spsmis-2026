-- =====================================================================
-- 049 Structure Skilled Labour (S-Labour)
--
-- The skilled workers of a structure: the same format as the Labour list
-- (044) but a SEPARATE list with separate records. One person may be in
-- both lists (Labour on some days, Skilled Labour on others); the days of
-- both together are checked in Payment Entry.
--
-- One Member can be added only once to the S-Labour list of one structure.
-- =====================================================================

BEGIN;

CREATE TABLE public.structure_skilled_labour (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  -- Filter columns (filled by the server)
  estimate_id BIGINT NOT NULL,
  location_sps_code TEXT NOT NULL,
  village_census_code TEXT NOT NULL,
  village_id BIGINT NOT NULL,
  structure_code TEXT NOT NULL,

  member_id BIGINT NOT NULL REFERENCES public.members(id),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_skilled_labour_estimate_fk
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

  CONSTRAINT structure_skilled_labour_member_unique
    UNIQUE (estimate_id, member_id)
);

CREATE INDEX structure_skilled_labour_member_idx
  ON public.structure_skilled_labour(member_id);
CREATE INDEX structure_skilled_labour_location_idx
  ON public.structure_skilled_labour(location_sps_code);
CREATE INDEX structure_skilled_labour_village_idx
  ON public.structure_skilled_labour(village_id);
CREATE INDEX structure_skilled_labour_structure_idx
  ON public.structure_skilled_labour(structure_code);

COMMIT;
