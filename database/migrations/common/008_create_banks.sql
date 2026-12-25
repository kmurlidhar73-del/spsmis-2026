BEGIN;

CREATE TABLE public.banks (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  bank_code TEXT GENERATED ALWAYS AS (
    'BK-' ||
    CASE
      WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
      ELSE id::TEXT
    END
  ) STORED UNIQUE,

  name TEXT NOT NULL
    CHECK (BTRIM(name) <> ''),

  ifsc_code TEXT NOT NULL UNIQUE
    CHECK (ifsc_code ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),

  branch_name TEXT NOT NULL
    CHECK (BTRIM(branch_name) <> ''),

  remark TEXT NOT NULL DEFAULT ''
);

COMMIT;