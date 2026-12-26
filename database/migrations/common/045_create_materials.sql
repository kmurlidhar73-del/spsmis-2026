-- Material Master (shared, Admin level): the list of materials such as
-- clay soil, cement, sand, aggregate, with a Unit. Codes start at 101
-- (MAT-101, MAT-102 ...). A material name can be saved only once (capital
-- or small letters do not matter).
BEGIN;

CREATE TABLE public.materials (
  id BIGINT GENERATED ALWAYS AS IDENTITY (START WITH 101) PRIMARY KEY,

  material_code TEXT GENERATED ALWAYS AS ('MAT-' || id::TEXT) STORED UNIQUE,

  name TEXT NOT NULL
    CONSTRAINT materials_name_not_blank CHECK (BTRIM(name) <> ''),

  unit TEXT NOT NULL
    CONSTRAINT materials_unit_allowed CHECK (
      unit IN ('Nos', 'Cum', 'Sqm', 'Rmt', 'Kg', 'Quintal', 'MT', 'Litre', 'Bag', 'Day')
    ),

  remark TEXT NOT NULL DEFAULT ''
);

CREATE UNIQUE INDEX materials_name_unique
  ON public.materials (LOWER(BTRIM(name)));

COMMIT;
