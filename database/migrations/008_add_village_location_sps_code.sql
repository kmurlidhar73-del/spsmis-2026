BEGIN;

ALTER TABLE public.locations
ADD CONSTRAINT locations_id_sps_code_unique
UNIQUE (id, sps_code);

ALTER TABLE public.villages
ADD COLUMN location_sps_code TEXT;

UPDATE public.villages AS v
SET location_sps_code = l.sps_code
FROM public.locations AS l
WHERE v.location_id = l.id;

ALTER TABLE public.villages
ALTER COLUMN location_sps_code SET NOT NULL;

ALTER TABLE public.villages
ADD CONSTRAINT villages_location_sps_code_format
CHECK (location_sps_code ~ '^[0-9]{2}$');

ALTER TABLE public.villages
ADD CONSTRAINT villages_location_id_sps_code_fk
FOREIGN KEY (location_id, location_sps_code)
REFERENCES public.locations (id, sps_code)
ON UPDATE CASCADE;

COMMIT;