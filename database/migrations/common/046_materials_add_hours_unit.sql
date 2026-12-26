-- Adds "Hours" to the Units allowed in the Material Master.
BEGIN;

ALTER TABLE public.materials DROP CONSTRAINT materials_unit_allowed;

ALTER TABLE public.materials
  ADD CONSTRAINT materials_unit_allowed CHECK (
    unit IN ('Nos', 'Cum', 'Sqm', 'Rmt', 'Kg', 'Quintal', 'MT', 'Litre', 'Bag', 'Day', 'Hours')
  );

COMMIT;
