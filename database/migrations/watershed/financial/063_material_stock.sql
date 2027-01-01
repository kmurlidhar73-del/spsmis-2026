-- Migration 063: Material Stock (Issue, Transfer, Write-off) per structure.
--
-- Stock of a material on a structure =
--     purchased (Purchase Entry bills of that structure)
--   + received by transfer from another structure
--   - issued  - transferred out  - written off.
-- It can never go below 0 (the server checks it on every save and delete,
-- and Purchase Entry refuses a change that would make it negative).
--
-- ONE header table for the three kinds (ISSUE, TRANSFER, WRITEOFF) and one
-- item table. Numbers (Issue No, Transfer No, Write-off No) run 1, 2, 3 ...
-- per Location and kind.
--
-- The structure is always the ROOT estimate (like Purchase Entry).

BEGIN;

CREATE TABLE public.stock_entries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  kind TEXT NOT NULL
    CONSTRAINT stock_entries_kind_check
      CHECK (kind IN ('ISSUE', 'TRANSFER', 'WRITEOFF')),

  location_id BIGINT NOT NULL REFERENCES public.locations(id),

  entry_no INTEGER NOT NULL
    CONSTRAINT stock_entries_no_check CHECK (entry_no >= 1),

  -- Issue / Write-off: the structure. Transfer: the structure that GIVES.
  estimate_id BIGINT NOT NULL REFERENCES public.watershed_estimates(id),

  -- Transfer only: the structure that RECEIVES.
  to_estimate_id BIGINT REFERENCES public.watershed_estimates(id),

  entry_date DATE NOT NULL,

  -- Write-off only.
  reason TEXT
    CONSTRAINT stock_entries_reason_check CHECK (
      reason IS NULL OR
      reason IN ('Damaged', 'Too small to move', 'Lost or stolen', 'Other')
    ),

  remark TEXT NOT NULL DEFAULT '',

  created_by BIGINT,
  updated_by BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT stock_entries_number_unique UNIQUE (location_id, kind, entry_no),

  CONSTRAINT stock_entries_transfer_check CHECK (
    (kind = 'TRANSFER' AND to_estimate_id IS NOT NULL
       AND to_estimate_id <> estimate_id)
    OR (kind <> 'TRANSFER' AND to_estimate_id IS NULL)
  ),

  CONSTRAINT stock_entries_writeoff_check CHECK (
    (kind = 'WRITEOFF' AND reason IS NOT NULL AND BTRIM(remark) <> '')
    OR (kind <> 'WRITEOFF' AND reason IS NULL)
  )
);

CREATE INDEX stock_entries_estimate_idx ON public.stock_entries (estimate_id);
CREATE INDEX stock_entries_to_estimate_idx
  ON public.stock_entries (to_estimate_id) WHERE to_estimate_id IS NOT NULL;
CREATE INDEX stock_entries_location_date_idx
  ON public.stock_entries (location_id, kind, entry_date);

CREATE TABLE public.stock_entry_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  entry_id BIGINT NOT NULL
    REFERENCES public.stock_entries(id) ON DELETE CASCADE,

  line_no INTEGER NOT NULL
    CONSTRAINT stock_entry_items_line_check CHECK (line_no >= 1),

  material_id BIGINT NOT NULL REFERENCES public.materials(id),

  unit TEXT NOT NULL,

  quantity NUMERIC(14, 3) NOT NULL
    CONSTRAINT stock_entry_items_quantity_check CHECK (quantity > 0),

  -- Write-off only: quantity x average purchase rate, fixed when saved.
  value_amount NUMERIC(14, 2)
    CONSTRAINT stock_entry_items_value_check
      CHECK (value_amount IS NULL OR value_amount >= 0),

  CONSTRAINT stock_entry_items_material_unique UNIQUE (entry_id, material_id),
  CONSTRAINT stock_entry_items_line_unique UNIQUE (entry_id, line_no)
);

CREATE INDEX stock_entry_items_material_idx
  ON public.stock_entry_items (material_id);

-- Every stock figure of ONE structure, one row per material that has any
-- movement. p_except lets a screen ask "what would the stock be if this
-- saved entry did not exist" (used while an entry is being edited).
CREATE OR REPLACE FUNCTION public.structure_stock(
  p_estimate BIGINT,
  p_except BIGINT DEFAULT NULL
)
RETURNS TABLE (
  material_id BIGINT,
  purchased NUMERIC,
  received NUMERIC,
  issued NUMERIC,
  transferred_out NUMERIC,
  written_off NUMERIC,
  balance NUMERIC
)
LANGUAGE sql
STABLE
AS $$
  WITH moves AS (
    SELECT i.material_id, i.quantity AS p, 0::numeric AS r, 0::numeric AS s,
           0::numeric AS o, 0::numeric AS w
    FROM public.purchases b
    JOIN public.purchase_items i ON i.purchase_id = b.id
    WHERE b.estimate_id = p_estimate

    UNION ALL
    SELECT i.material_id, 0, i.quantity, 0, 0, 0
    FROM public.stock_entries e
    JOIN public.stock_entry_items i ON i.entry_id = e.id
    WHERE e.kind = 'TRANSFER' AND e.to_estimate_id = p_estimate
      AND e.id IS DISTINCT FROM p_except

    UNION ALL
    SELECT i.material_id, 0, 0,
           CASE WHEN e.kind = 'ISSUE' THEN i.quantity ELSE 0 END,
           CASE WHEN e.kind = 'TRANSFER' THEN i.quantity ELSE 0 END,
           CASE WHEN e.kind = 'WRITEOFF' THEN i.quantity ELSE 0 END
    FROM public.stock_entries e
    JOIN public.stock_entry_items i ON i.entry_id = e.id
    WHERE e.estimate_id = p_estimate
      AND e.id IS DISTINCT FROM p_except
  )
  SELECT m.material_id,
         SUM(m.p), SUM(m.r), SUM(m.s), SUM(m.o), SUM(m.w),
         SUM(m.p) + SUM(m.r) - SUM(m.s) - SUM(m.o) - SUM(m.w)
  FROM moves m
  GROUP BY m.material_id
$$;

COMMIT;
