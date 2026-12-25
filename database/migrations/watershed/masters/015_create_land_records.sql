
-- Migration 015: Create Land Record Master

CREATE SEQUENCE IF NOT EXISTS public.land_record_code_seq
    START WITH 1
    INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS public.land_records (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    code BIGINT NOT NULL
        DEFAULT nextval('public.land_record_code_seq'),

    location_id BIGINT NOT NULL,
    location_sps_code TEXT NOT NULL,

    village_id BIGINT NOT NULL,
    panchayat_id BIGINT NOT NULL,

    land_type VARCHAR(20) NOT NULL
        CHECK (land_type IN ('private', 'revenue', 'forest')),

    khasra_no TEXT,

    land_owner TEXT NOT NULL,
    area_ha NUMERIC(12, 4) NOT NULL
        CHECK (area_ha > 0),
    category TEXT NOT NULL,

    range_name TEXT,
    beat TEXT,
    compartment_no TEXT,

    remarks TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT land_records_code_unique
        UNIQUE (code),

    CONSTRAINT land_records_location_fk
        FOREIGN KEY (location_id, location_sps_code)
        REFERENCES public.locations(id, sps_code),

    CONSTRAINT land_records_village_fk
        FOREIGN KEY (village_id, location_id, location_sps_code)
        REFERENCES public.villages(id, location_id, location_sps_code),

    CONSTRAINT land_records_panchayat_fk
        FOREIGN KEY (panchayat_id, location_id, location_sps_code)
        REFERENCES public.panchayats(id, location_id, location_sps_code),

    CONSTRAINT land_records_type_fields_check
        CHECK (
            (
                land_type IN ('private', 'revenue')
                AND khasra_no IS NOT NULL
                AND range_name IS NULL
                AND beat IS NULL
                AND compartment_no IS NULL
            )
            OR
            (
                land_type = 'forest'
                AND range_name IS NOT NULL
                AND beat IS NOT NULL
                AND compartment_no IS NOT NULL
                AND khasra_no IS NULL
            )
        )
);

CREATE INDEX IF NOT EXISTS idx_land_records_location
    ON public.land_records(location_id);

CREATE INDEX IF NOT EXISTS idx_land_records_village
    ON public.land_records(village_id);

CREATE INDEX IF NOT EXISTS idx_land_records_khasra
    ON public.land_records(khasra_no);
