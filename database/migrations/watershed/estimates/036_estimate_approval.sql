-- Estimate approval flow: Submit, Technical Sanction (Program Coordinator),
-- Administrative Sanction (SPS level), Competent Authority above the limit,
-- Cancel, sanction numbers, history log, and the Rs 20 lakh setting.
BEGIN;

ALTER TABLE public.watershed_estimates
  DROP CONSTRAINT IF EXISTS watershed_estimates_status_check;

ALTER TABLE public.watershed_estimates
  ADD CONSTRAINT watershed_estimates_status_check
  CHECK (status IN (
    'draft',
    'submitted',
    'technically_sanctioned',
    'administratively_sanctioned',
    'pending_competent_authority',
    'approved_by_competent_authority',
    'cancelled'
  ));

ALTER TABLE public.watershed_estimates
  ADD COLUMN IF NOT EXISTS sanction_serial integer,
  ADD COLUMN IF NOT EXISTS sanction_number text,
  ADD COLUMN IF NOT EXISTS village_name_at_ts text,
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS submitted_by bigint,
  ADD COLUMN IF NOT EXISTS ts_at timestamptz,
  ADD COLUMN IF NOT EXISTS ts_by bigint,
  ADD COLUMN IF NOT EXISTS as_at timestamptz,
  ADD COLUMN IF NOT EXISTS as_by bigint,
  ADD COLUMN IF NOT EXISTS ca_at timestamptz,
  ADD COLUMN IF NOT EXISTS ca_by bigint,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_by bigint,
  ADD COLUMN IF NOT EXISTS cancel_reason text NOT NULL DEFAULT '';

-- A sanction number is never given twice.
CREATE UNIQUE INDEX IF NOT EXISTS watershed_estimates_sanction_number_key
  ON public.watershed_estimates (sanction_number)
  WHERE sanction_number IS NOT NULL;

-- One running count for each Location. It never restarts.
CREATE TABLE IF NOT EXISTS public.location_sanction_counters (
  location_id bigint PRIMARY KEY REFERENCES public.locations(id),
  last_serial integer NOT NULL DEFAULT 0
);

-- Every submit, approve, reject, cancel, delete and edit-after-submit.
-- No foreign key on purpose: the history stays even if a Draft is deleted.
CREATE TABLE IF NOT EXISTS public.estimate_actions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estimate_id bigint NOT NULL,
  estimate_code text NOT NULL DEFAULT '',
  action text NOT NULL,
  from_status text,
  to_status text,
  actor_id bigint,
  actor_name text NOT NULL DEFAULT '',
  actor_role text NOT NULL DEFAULT '',
  remark text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS estimate_actions_estimate_idx
  ON public.estimate_actions (estimate_id, created_at);

-- Small settings table (the Competent Authority limit lives here).
CREATE TABLE IF NOT EXISTS public.system_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

INSERT INTO public.system_settings (key, value)
VALUES ('competent_authority_limit', '2000000')
ON CONFLICT (key) DO NOTHING;

COMMIT;
