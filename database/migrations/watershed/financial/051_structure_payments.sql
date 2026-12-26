-- =====================================================================
-- 051 Payment Entry (Watershed > Financial Entry, structure level)
--
-- ONE payment = ONE Measurement Book entry (an entry can be paid only
-- once). A payment has lines:
--   LABOUR   a person of the structure's Labour list
--   SKILLED  a person of the structure's S-Labour list
--   VENDOR   one purchase bill of a Vendor
-- The bank details of the payee are SAVED on the line, so the demand
-- sheets never change when a master changes later. Program Admin may
-- correct an account number on a paid payment (never an amount).
--
-- Paid = N : the payment can be changed and deleted freely.
-- Paid = Y : the payment is locked (see paid / paid_date).
--
-- FUTURE (approval flow, NOT built yet): status / submitted_* / approved_*
-- are ready for "Data Entry submits -> Program Officer submits -> only then
-- the Labour Demand, Vendor Demand and Bank Payment List can be printed".
-- Until that flow exists, status stays DRAFT and nothing reads it.
--
-- Mapping of receipts and bills:
--   * structure_contributions.payment_entry_id / payment_line_id are set
--     when a receipt is chosen on a line (the receipt is then locked);
--   * structure_payment_lines.purchase_id is set for a vendor bill (unique,
--     so a bill is mapped once).
-- Deleting a payment (or a line) frees them again.
-- =====================================================================

BEGIN;

CREATE TABLE public.structure_payments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  -- The ORIGINAL estimate of the structure (a revision never changes it).
  estimate_id BIGINT NOT NULL REFERENCES public.watershed_estimates(id),
  location_id BIGINT NOT NULL REFERENCES public.locations(id),

  -- The Measurement Book entry this payment is made against (once only).
  mb_entry_id BIGINT NOT NULL UNIQUE
    REFERENCES public.structure_mb_entries(id) ON DELETE RESTRICT,
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  measure_date DATE NOT NULL,
  measure_amount NUMERIC(16, 2) NOT NULL CHECK (measure_amount >= 0),

  paid BOOLEAN NOT NULL DEFAULT FALSE,
  paid_date DATE,
  requisition_no TEXT NOT NULL DEFAULT '',

  -- A Program Officer picked from the Staff Master of the Location.
  approved_by_staff_id BIGINT REFERENCES public.staff(id),
  approved_by_name TEXT NOT NULL DEFAULT '',

  co_funded TEXT NOT NULL DEFAULT 'NIL'
    CHECK (co_funded IN ('NIL', 'FULL', 'PARTIAL')),
  co_project_id BIGINT REFERENCES public.watershed_projects(id),
  co_fund_amount NUMERIC(16, 2),

  incl_labour_payment BOOLEAN NOT NULL DEFAULT TRUE,
  muster_number TEXT NOT NULL DEFAULT '',

  -- Totals (worked out by the server from the lines).
  t_amount NUMERIC(16, 2) NOT NULL DEFAULT 0,
  misc_ded NUMERIC(16, 2) NOT NULL DEFAULT 0,
  contrib_amount NUMERIC(16, 2) NOT NULL DEFAULT 0,
  maint_fund NUMERIC(16, 2) NOT NULL DEFAULT 0,
  net_amount NUMERIC(16, 2) NOT NULL DEFAULT 0,

  -- FUTURE approval flow (not used yet; see the note above).
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'SUBMITTED', 'APPROVED')),
  submitted_by BIGINT,
  submitted_at TIMESTAMPTZ,
  approved_by_user BIGINT,
  approved_at TIMESTAMPTZ,

  created_by BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT structure_payments_dates CHECK (from_date <= to_date),
  CONSTRAINT structure_payments_paid_date CHECK (paid = (paid_date IS NOT NULL)),
  CONSTRAINT structure_payments_cofund_rule CHECK (
    (co_funded = 'NIL' AND co_project_id IS NULL AND co_fund_amount IS NULL)
    OR (co_funded = 'FULL' AND co_project_id IS NOT NULL AND co_fund_amount IS NULL)
    OR (co_funded = 'PARTIAL' AND co_project_id IS NOT NULL AND co_fund_amount > 0)
  )
);

CREATE INDEX structure_payments_estimate_idx
  ON public.structure_payments(estimate_id);
CREATE INDEX structure_payments_location_idx
  ON public.structure_payments(location_id);

CREATE TABLE public.structure_payment_lines (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  payment_id BIGINT NOT NULL
    REFERENCES public.structure_payments(id) ON DELETE CASCADE,
  line_no INTEGER NOT NULL CHECK (line_no >= 1),

  kind TEXT NOT NULL CHECK (kind IN ('LABOUR', 'SKILLED', 'VENDOR')),
  member_id BIGINT REFERENCES public.members(id),
  vendor_id BIGINT REFERENCES public.vendors(id),
  purchase_id BIGINT REFERENCES public.purchases(id),

  -- Payee as saved with the payment.
  payee_code TEXT NOT NULL DEFAULT '',
  payee_name TEXT NOT NULL,
  account_holder TEXT NOT NULL DEFAULT '',
  bank_name TEXT NOT NULL DEFAULT '',
  branch_name TEXT NOT NULL DEFAULT '',
  ifsc_code TEXT NOT NULL DEFAULT '',
  account_number TEXT NOT NULL
    CONSTRAINT structure_payment_lines_account_digits
      CHECK (account_number ~ '^[0-9]{9,18}$'),

  work_days INTEGER CHECK (work_days >= 0),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  deduction NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (deduction >= 0),
  contrib_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (contrib_amount >= 0),
  maint_fund NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (maint_fund >= 0),
  receipt_numbers TEXT NOT NULL DEFAULT '',
  payable NUMERIC(14, 2) NOT NULL CHECK (payable >= 0),

  CONSTRAINT structure_payment_lines_who CHECK (
    (kind = 'VENDOR' AND vendor_id IS NOT NULL AND purchase_id IS NOT NULL
       AND member_id IS NULL)
    OR (kind <> 'VENDOR' AND member_id IS NOT NULL
       AND vendor_id IS NULL AND purchase_id IS NULL)
  ),
  CONSTRAINT structure_payment_lines_days CHECK (
    (kind = 'VENDOR' AND work_days IS NULL)
    OR (kind <> 'VENDOR' AND work_days IS NOT NULL)
  ),
  CONSTRAINT structure_payment_lines_line_unique UNIQUE (payment_id, line_no)
);

-- A bill is mapped once; a person once per category in one payment.
CREATE UNIQUE INDEX structure_payment_lines_purchase_unique
  ON public.structure_payment_lines(purchase_id)
  WHERE purchase_id IS NOT NULL;
CREATE UNIQUE INDEX structure_payment_lines_person_unique
  ON public.structure_payment_lines(payment_id, kind, member_id)
  WHERE member_id IS NOT NULL;

-- Receipts that Payment Entry has mapped (lock + free again on delete).
-- Nothing was mapped before this migration.
UPDATE public.structure_contributions SET payment_entry_id = NULL;

ALTER TABLE public.structure_contributions
  ADD COLUMN payment_line_id BIGINT,
  ADD CONSTRAINT structure_contributions_payment_fk
    FOREIGN KEY (payment_entry_id)
    REFERENCES public.structure_payments(id) ON DELETE SET NULL,
  ADD CONSTRAINT structure_contributions_payment_line_fk
    FOREIGN KEY (payment_line_id)
    REFERENCES public.structure_payment_lines(id) ON DELETE SET NULL;

CREATE INDEX structure_contributions_payment_idx
  ON public.structure_contributions(payment_entry_id);

COMMIT;
