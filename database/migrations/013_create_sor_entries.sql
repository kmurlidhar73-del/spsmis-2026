BEGIN;

CREATE TABLE public.watershed_sor_entries (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    sps_code TEXT GENERATED ALWAYS AS (
        'SOR-' ||
        CASE
            WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
            ELSE id::TEXT
        END
    ) STORED UNIQUE,

    applied_date DATE NOT NULL,

    district_id BIGINT NOT NULL
        REFERENCES public.districts(id),

    remark TEXT NOT NULL DEFAULT '',

    copied_from_sor_id BIGINT
        REFERENCES public.watershed_sor_entries(id),

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT sor_entries_copy_not_self
        CHECK (copied_from_sor_id IS NULL OR copied_from_sor_id <> id)
);

CREATE INDEX watershed_sor_entries_district_date_idx
    ON public.watershed_sor_entries (
        district_id,
        applied_date DESC,
        id DESC
    );

COMMIT;