BEGIN;

CREATE TABLE public.watershed_structure_categories (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  sps_code TEXT GENERATED ALWAYS AS (
    'WC-' ||
    CASE
      WHEN id < 1000 THEN LPAD(id::TEXT, 3, '0')
      ELSE id::TEXT
    END
  ) STORED UNIQUE,

  name TEXT NOT NULL
    CHECK (BTRIM(name) <> '')
);

INSERT INTO public.watershed_structure_categories (name)
VALUES
  ('Water Harvesting'),
  ('Land Development'),
  ('Drainage Line Treatment'),
  ('Water Governance'),
  ('Other Structure'),
  ('Renovation');

COMMIT;