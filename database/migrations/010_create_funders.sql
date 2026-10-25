BEGIN;

CREATE TABLE public.funders (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  sps_code TEXT GENERATED ALWAYS AS (
    'FN-' ||
    CASE
      WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
      ELSE id::TEXT
    END
  ) STORED UNIQUE,

  name TEXT NOT NULL
    CHECK (BTRIM(name) <> ''),

  short_name TEXT NOT NULL
    CHECK (BTRIM(short_name) <> '')
);

COMMIT;