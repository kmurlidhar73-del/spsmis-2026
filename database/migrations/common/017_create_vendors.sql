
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
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Optional fields; when filled they must have the right format.
    CONSTRAINT vendors_pan_format
        CHECK (pan IS NULL OR pan ~ '^[A-Z]{5}[0-9]{4}[A-Z]$'),
    CONSTRAINT vendors_gst_format
        CHECK (gst_registration_no IS NULL
               OR gst_registration_no ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
    CONSTRAINT vendors_pin_code_format
        CHECK (pin_code IS NULL OR pin_code ~ '^[1-9][0-9]{5}$'),
    CONSTRAINT vendors_contact_number_format
        CHECK (contact_number IS NULL OR contact_number ~ '^[0-9]{10}$'),
    CONSTRAINT vendors_account_number_digits
        CHECK (account_number IS NULL OR account_number ~ '^[0-9]{9,18}$')
);

-- One PAN, one GST number and one bank account belong to one Vendor.
CREATE UNIQUE INDEX vendors_pan_unique
    ON vendors (pan) WHERE pan IS NOT NULL;

CREATE UNIQUE INDEX vendors_gst_unique
    ON vendors (gst_registration_no) WHERE gst_registration_no IS NOT NULL;

CREATE UNIQUE INDEX vendors_bank_account_unique
    ON vendors (bank_id, account_number)
    WHERE account_number IS NOT NULL AND bank_id IS NOT NULL;

COMMIT;
