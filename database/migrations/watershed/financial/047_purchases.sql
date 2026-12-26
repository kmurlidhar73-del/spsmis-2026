-- Purchase Entry (Watershed > Financial Entry): a bill from a Vendor for
-- materials bought for ONE structure, with one row per material.
--
-- Rules kept in the database:
--   * the same Vendor + Bill number + Bill date can be saved only once
--     (any two may match another bill, never all three);
--   * a Material appears once in a bill;
--   * Grand Total is a whole number (rounded from the line totals).
-- A bill can be locked once Payment Entry maps it (added with Payment Entry).
BEGIN;

CREATE TABLE public.purchases (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  purchase_code TEXT GENERATED ALWAYS AS (
    'PUR-' ||
    CASE
      WHEN id < 10000 THEN LPAD(id::TEXT, 4, '0')
      ELSE id::TEXT
    END
  ) STORED UNIQUE,

  location_id BIGINT NOT NULL REFERENCES public.locations(id),

  -- The ORIGINAL estimate of the structure (a revision never changes it).
  estimate_id BIGINT NOT NULL REFERENCES public.watershed_estimates(id),

  vendor_id BIGINT NOT NULL REFERENCES public.vendors(id),

  bill_number TEXT NOT NULL
    CONSTRAINT purchases_bill_number_not_blank CHECK (BTRIM(bill_number) <> ''),

  bill_date DATE NOT NULL,

  remark TEXT NOT NULL DEFAULT '',

  purchase_amount NUMERIC(14, 2) NOT NULL
    CONSTRAINT purchases_purchase_amount_check CHECK (purchase_amount >= 0),
  total_gst NUMERIC(14, 2) NOT NULL
    CONSTRAINT purchases_total_gst_check CHECK (total_gst >= 0),
  grand_total NUMERIC(14, 0) NOT NULL
    CONSTRAINT purchases_grand_total_check CHECK (grand_total >= 0),

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX purchases_vendor_bill_date_unique
  ON public.purchases (vendor_id, UPPER(BTRIM(bill_number)), bill_date);

CREATE INDEX purchases_location_date_idx
  ON public.purchases (location_id, bill_date);

CREATE INDEX purchases_estimate_idx
  ON public.purchases (estimate_id);

CREATE TABLE public.purchase_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  purchase_id BIGINT NOT NULL
    REFERENCES public.purchases(id) ON DELETE CASCADE,

  line_no INTEGER NOT NULL
    CONSTRAINT purchase_items_line_no_check CHECK (line_no >= 1),

  material_id BIGINT NOT NULL REFERENCES public.materials(id),

  -- The Unit of the Material when the bill was saved.
  unit TEXT NOT NULL,

  quantity NUMERIC(14, 3) NOT NULL
    CONSTRAINT purchase_items_quantity_check CHECK (quantity > 0),
  rate NUMERIC(14, 2) NOT NULL
    CONSTRAINT purchase_items_rate_check CHECK (rate > 0),
  amount NUMERIC(14, 2) NOT NULL,

  gst_percent NUMERIC(5, 2) NOT NULL DEFAULT 0
    CONSTRAINT purchase_items_gst_percent_check
      CHECK (gst_percent >= 0 AND gst_percent <= 100),
  gst_amount NUMERIC(14, 2) NOT NULL,
  total_amount NUMERIC(14, 2) NOT NULL,

  CONSTRAINT purchase_items_material_unique UNIQUE (purchase_id, material_id),
  CONSTRAINT purchase_items_line_unique UNIQUE (purchase_id, line_no)
);

COMMIT;
