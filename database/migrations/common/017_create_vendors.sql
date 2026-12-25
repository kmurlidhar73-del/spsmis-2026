
BEGIN;

CREATE TABLE vendors (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    vendor_code TEXT GENERATED ALWAYS AS (
        'VEN-' || LPAD(id::TEXT, 3, '0')
    ) STORED,

    vendor_name TEXT NOT NULL,

    address_line1 TEXT,
    address_line2 TEXT,

    district_id BIGINT REFERENCES districts(id),
    district_census_code TEXT,

    state_id BIGINT REFERENCES states(id),
    state_census_code TEXT,

    city TEXT,
    pin_code TEXT,
    country TEXT DEFAULT 'India',

    contact_person TEXT,
    contact_number TEXT,
    email_id TEXT,

    gst_registration_no TEXT,
    pan TEXT,
    service_tax_no TEXT,

    bank_id BIGINT REFERENCES banks(id),

    account_holder_name TEXT,
    account_number TEXT,

    note TEXT NOT NULL DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
