BEGIN;

CREATE TABLE public.villages (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    sps_code TEXT GENERATED ALWAYS AS (
        'VL-' ||
        CASE
            WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
            ELSE id::TEXT
        END
    ) STORED UNIQUE,

    name TEXT NOT NULL
        CHECK (BTRIM(name) <> ''),

    census_code TEXT NOT NULL
        CHECK (census_code ~ '^[0-9]+$'),

    panchayat_id BIGINT NOT NULL
        REFERENCES public.panchayats(id),

    location_id BIGINT NOT NULL
        REFERENCES public.locations(id),

    latitude NUMERIC(9, 6)
        CHECK (latitude BETWEEN -90 AND 90),

    longitude NUMERIC(9, 6)
        CHECK (longitude BETWEEN -180 AND 180),

    remark TEXT NOT NULL DEFAULT ''
);

CREATE INDEX villages_location_idx
    ON public.villages(location_id);

CREATE INDEX villages_panchayat_idx
    ON public.villages(panchayat_id);

-- Prevent a saved Village from moving to another Location.

CREATE FUNCTION public.prevent_village_location_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.location_id IS DISTINCT FROM OLD.location_id THEN
        RAISE EXCEPTION
            'A Village Location cannot be changed after saving.';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER villages_lock_location
BEFORE UPDATE OF location_id ON public.villages
FOR EACH ROW
EXECUTE FUNCTION public.prevent_village_location_change();

COMMIT;