-- Community Contribution entry (Watershed > Financial Entry).
--
-- The contribution of the community to ONE structure: labour (a person of
-- the structure's Labour list), material or cash. A row is either a person
-- (Add Labour) or a Vendor (Add Vendor).
--
-- Rules kept in the database:
--   * the Receipt No. is unique in the whole Watershed program (this table
--     is Watershed only, so one index covers it);
--   * Material is filled only for Mode MATERIAL;
--   * a row has a person OR a Vendor, never both.
-- payment_entry_id stays empty until Payment Entry maps the contribution;
-- from then on the row is locked.
BEGIN;

CREATE TABLE public.structure_contributions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  -- The ORIGINAL estimate of the structure (a revision never changes it).
  estimate_id BIGINT NOT NULL REFERENCES public.watershed_estimates(id),
  location_id BIGINT NOT NULL REFERENCES public.locations(id),

  line_no INTEGER NOT NULL CHECK (line_no >= 1),

  mode TEXT NOT NULL
    CONSTRAINT structure_contributions_mode_check
      CHECK (mode IN ('LABOUR', 'MATERIAL', 'CASH')),

  material_id BIGINT REFERENCES public.materials(id),

  book_no TEXT NOT NULL DEFAULT '',
  receipt_no TEXT NOT NULL
    CONSTRAINT structure_contributions_receipt_not_blank
      CHECK (BTRIM(receipt_no) <> ''),
  receipt_date DATE NOT NULL,

  contribution_amount NUMERIC(14, 2) NOT NULL
    CONSTRAINT structure_contributions_amount_check
      CHECK (contribution_amount > 0),
  maint_fund NUMERIC(14, 2) NOT NULL DEFAULT 0
    CONSTRAINT structure_contributions_maint_check CHECK (maint_fund >= 0),

  -- A person of the structure's Labour list ...
  member_id BIGINT REFERENCES public.members(id),
  -- ... kept as they were when the row was saved.
  family_sssm_id TEXT,
  job_card_number TEXT,
  member_sssm_id TEXT,
  job_card_member_id TEXT,

  -- ... or a Vendor.
  vendor_id BIGINT REFERENCES public.vendors(id),

  remark TEXT NOT NULL DEFAULT '',

  -- Filled by Payment Entry later (no foreign key until that table exists).
  payment_entry_id BIGINT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT structure_contributions_material_rule
    CHECK ((mode = 'MATERIAL') = (material_id IS NOT NULL)),
  CONSTRAINT structure_contributions_who_rule
    CHECK ((member_id IS NULL) <> (vendor_id IS NULL))
);

CREATE UNIQUE INDEX structure_contributions_receipt_unique
  ON public.structure_contributions (UPPER(BTRIM(receipt_no)));

CREATE INDEX structure_contributions_estimate_idx
  ON public.structure_contributions (estimate_id, line_no);

CREATE INDEX structure_contributions_member_idx
  ON public.structure_contributions (member_id);

COMMIT;
