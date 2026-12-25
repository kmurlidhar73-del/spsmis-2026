BEGIN;

CREATE TABLE public.staff (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    staff_code TEXT GENERATED ALWAYS AS (
        'STF' || LPAD(id::TEXT, 3, '0')
    ) STORED UNIQUE,

    staff_name TEXT NOT NULL
        CHECK (BTRIM(staff_name) <> ''),

    location_id BIGINT NOT NULL
        REFERENCES public.locations(id),

    date_of_joining DATE NOT NULL,

    designation TEXT NOT NULL
        CHECK (BTRIM(designation) <> ''),

    qualification TEXT NOT NULL DEFAULT '',

    status TEXT NOT NULL DEFAULT 'Active'
        CHECK (status IN ('Active', 'Inactive')),

    remarks TEXT NOT NULL DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX staff_location_id_idx
    ON public.staff(location_id);

CREATE INDEX staff_status_idx
    ON public.staff(status);

COMMIT;
