BEGIN;

-- Supports checking that a household's Village and Location match.
ALTER TABLE public.villages
ADD CONSTRAINT villages_id_location_unique
UNIQUE (id, location_id, location_sps_code);

-- Separate numbering counter for each original Location.
CREATE TABLE public.household_code_counters (
  location_prefix TEXT PRIMARY KEY
    CHECK (location_prefix ~ '^[0-9]{2}$'),

  last_serial INTEGER NOT NULL DEFAULT 0
    CHECK (last_serial BETWEEN 0 AND 99999)
);

CREATE TABLE public.households (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  -- Permanent code: original Location prefix + five-digit serial.
  sps_code TEXT NOT NULL UNIQUE
    CHECK (sps_code ~ '^[0-9]{7}$'),

  name TEXT NOT NULL
    CHECK (BTRIM(name) <> ''),
  father_husband_name TEXT NOT NULL
    CHECK (BTRIM(father_husband_name) <> ''),
  category TEXT NOT NULL
    CHECK (category IN ('SC', 'ST', 'OBC', 'GEN', 'Other')),

  village_id BIGINT NOT NULL,

  location_id BIGINT NOT NULL,

  location_sps_code TEXT NOT NULL
    CHECK (location_sps_code ~ '^[0-9]{2}$'),

  -- MP Samagra Family ID: exactly 8 digits (never padded).
  family_sssm_id TEXT UNIQUE
    CONSTRAINT households_family_sssm_id_length
    CHECK (
      family_sssm_id IS NULL
      OR family_sssm_id ~ '^[0-9]{8}$'
    ),

  job_card_number TEXT UNIQUE
    CHECK (
      job_card_number IS NULL
      OR BTRIM(job_card_number) <> ''
    ),

  remark TEXT NOT NULL DEFAULT '',

  CONSTRAINT households_location_fk
    FOREIGN KEY (location_id, location_sps_code)
    REFERENCES public.locations(id, sps_code)
    ON UPDATE CASCADE,

  CONSTRAINT households_village_location_fk
    FOREIGN KEY (village_id, location_id, location_sps_code)
    REFERENCES public.villages(id, location_id, location_sps_code)
    ON UPDATE CASCADE,

  CONSTRAINT households_id_location_unique
    UNIQUE (id, location_id, location_sps_code)
);

CREATE INDEX households_location_idx
ON public.households(location_id);

CREATE INDEX households_village_idx
ON public.households(village_id);
-- Tracks member numbers issued under each original household.
CREATE TABLE public.member_code_counters (
  household_prefix TEXT PRIMARY KEY
    REFERENCES public.households(sps_code),

  last_serial INTEGER NOT NULL DEFAULT 0
    CHECK (last_serial BETWEEN 0 AND 99)
);

CREATE TABLE public.members (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  -- Permanent code: original Household Code + two-digit serial.
  sps_code TEXT NOT NULL UNIQUE
    CHECK (sps_code ~ '^[0-9]{9}$'),

  household_id BIGINT NOT NULL,

  location_id BIGINT NOT NULL,

  location_sps_code TEXT NOT NULL
    CHECK (location_sps_code ~ '^[0-9]{2}$'),

  name TEXT NOT NULL
    CHECK (BTRIM(name) <> ''),
  
  father_husband_name TEXT NOT NULL
    CHECK (BTRIM(father_husband_name) <> ''),
  gender TEXT NOT NULL
    CHECK (gender IN ('Male', 'Female', 'Other')),

  physically_challenged TEXT NOT NULL
    CHECK (physically_challenged IN ('Y', 'N')),

  -- MP Samagra Member ID: exactly 9 digits (never padded).
  member_sssm_id TEXT UNIQUE
    CONSTRAINT members_member_sssm_id_length
    CHECK (
      member_sssm_id IS NULL
      OR member_sssm_id ~ '^[0-9]{9}$'
    ),

  job_card_member_id TEXT UNIQUE
    CHECK (
      job_card_member_id IS NULL
      OR BTRIM(job_card_member_id) <> ''
    ),

  voter_id TEXT UNIQUE
    CHECK (
      voter_id IS NULL
      OR BTRIM(voter_id) <> ''
    ),

  mobile_number TEXT
    CHECK (
      mobile_number IS NULL
      OR mobile_number ~ '^[0-9]{10}$'
    ),

  account_holder_name TEXT
    CHECK (
      account_holder_name IS NULL
      OR BTRIM(account_holder_name) <> ''
    ),

  account_number TEXT
    CHECK (
      account_number IS NULL
      OR BTRIM(account_number) <> ''
    )
    CONSTRAINT members_account_number_digits
    CHECK (
      account_number IS NULL
      OR account_number ~ '^[0-9]{9,18}$'
    ),

  bank_id BIGINT
    REFERENCES public.banks(id),

  bank_remark TEXT NOT NULL DEFAULT '',

  CONSTRAINT members_household_location_fk
    FOREIGN KEY (
      household_id,
      location_id,
      location_sps_code
    )
    REFERENCES public.households (
      id,
      location_id,
      location_sps_code
    )
    ON UPDATE CASCADE
);

CREATE INDEX members_household_idx
ON public.members(household_id);

CREATE INDEX members_location_idx
ON public.members(location_id);

CREATE INDEX members_bank_account_idx
ON public.members(bank_id, account_number);
CREATE FUNCTION public.prepare_household()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  village_location_id BIGINT;
  village_location_code TEXT;
  next_serial INTEGER;
BEGIN
  SELECT location_id, location_sps_code
  INTO village_location_id, village_location_code
  FROM public.villages
  WHERE id = NEW.village_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Select a valid Village.';
  END IF;

  NEW.location_id := village_location_id;
  NEW.location_sps_code := village_location_code;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.household_code_counters
      (location_prefix, last_serial)
    VALUES (village_location_code, 1)
    ON CONFLICT (location_prefix)
    DO UPDATE
      SET last_serial =
        public.household_code_counters.last_serial + 1
      WHERE public.household_code_counters.last_serial < 99999
    RETURNING last_serial INTO next_serial;

    IF next_serial IS NULL THEN
      RAISE EXCEPTION
        'Household numbering limit reached for this Location.';
    END IF;

    NEW.sps_code :=
      village_location_code || LPAD(next_serial::TEXT, 5, '0');

  ELSIF NEW.sps_code IS DISTINCT FROM OLD.sps_code THEN
    RAISE EXCEPTION 'SPS Household Code cannot be changed.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER households_prepare
BEFORE INSERT OR UPDATE ON public.households
FOR EACH ROW
EXECUTE FUNCTION public.prepare_household();


CREATE FUNCTION public.prepare_member()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  household_code TEXT;
  household_location_id BIGINT;
  household_location_code TEXT;
  next_serial INTEGER;
BEGIN
  SELECT sps_code, location_id, location_sps_code
  INTO household_code,
       household_location_id,
       household_location_code
  FROM public.households
  WHERE id = NEW.household_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Select a valid Household.';
  END IF;

  NEW.location_id := household_location_id;
  NEW.location_sps_code := household_location_code;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.member_code_counters
      (household_prefix, last_serial)
    VALUES (household_code, 1)
    ON CONFLICT (household_prefix)
    DO UPDATE
      SET last_serial =
        public.member_code_counters.last_serial + 1
      WHERE public.member_code_counters.last_serial < 99
    RETURNING last_serial INTO next_serial;

    IF next_serial IS NULL THEN
      RAISE EXCEPTION
        'Member numbering limit reached for this Household.';
    END IF;

    NEW.sps_code :=
      household_code || LPAD(next_serial::TEXT, 2, '0');

  ELSIF NEW.sps_code IS DISTINCT FROM OLD.sps_code THEN
    RAISE EXCEPTION 'SPS Member Code cannot be changed.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER members_prepare
BEFORE INSERT OR UPDATE ON public.members
FOR EACH ROW
EXECUTE FUNCTION public.prepare_member();
-- One household owns each Bank + Account Number combination.
CREATE TABLE public.household_bank_accounts (
  bank_id BIGINT NOT NULL
    REFERENCES public.banks(id),

  account_number TEXT NOT NULL
    CHECK (BTRIM(account_number) <> ''),

  household_id BIGINT NOT NULL
    REFERENCES public.households(id),

  PRIMARY KEY (bank_id, account_number),

  UNIQUE (bank_id, account_number, household_id)
);

ALTER TABLE public.members
ADD CONSTRAINT members_bank_account_household_fk
FOREIGN KEY (bank_id, account_number, household_id)
REFERENCES public.household_bank_accounts (
  bank_id,
  account_number,
  household_id
)
DEFERRABLE INITIALLY DEFERRED;


CREATE FUNCTION public.claim_member_bank_account()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  owner_household_id BIGINT;
BEGIN
  NEW.account_number := NULLIF(BTRIM(NEW.account_number), '');
  NEW.account_holder_name :=
    NULLIF(BTRIM(NEW.account_holder_name), '');

  -- Optional bank details may remain incomplete.
  -- Ownership is checked when both bank and account are supplied.
  IF NEW.bank_id IS NULL OR NEW.account_number IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.household_bank_accounts AS accounts
    (bank_id, account_number, household_id)
  VALUES
    (NEW.bank_id, NEW.account_number, NEW.household_id)
  ON CONFLICT (bank_id, account_number)
  DO UPDATE
    SET household_id = accounts.household_id
  RETURNING household_id INTO owner_household_id;

  IF owner_household_id <> NEW.household_id THEN
    RAISE EXCEPTION
      'This bank account is already used by another Household.';
  END IF;

  RETURN NEW;
END;
$$;

-- Runs after members_prepare, which fills the Location fields.
CREATE TRIGGER members_z_claim_bank_account
BEFORE INSERT OR UPDATE ON public.members
FOR EACH ROW
EXECUTE FUNCTION public.claim_member_bank_account();


CREATE FUNCTION public.release_unused_member_bank_account()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.bank_id IS NOT NULL
     AND OLD.account_number IS NOT NULL THEN

    -- Coordinate account changes with concurrent saves.
    PERFORM 1
    FROM public.household_bank_accounts
    WHERE bank_id = OLD.bank_id
      AND account_number = OLD.account_number
    FOR UPDATE;

    DELETE FROM public.household_bank_accounts AS accounts
    WHERE accounts.bank_id = OLD.bank_id
      AND accounts.account_number = OLD.account_number
      AND NOT EXISTS (
        SELECT 1
        FROM public.members AS member
        WHERE member.bank_id = accounts.bank_id
          AND member.account_number = accounts.account_number
      );
  END IF;

  RETURN NULL;
END;
$$;

CREATE TRIGGER members_release_unused_bank_account
AFTER UPDATE OR DELETE ON public.members
FOR EACH ROW
EXECUTE FUNCTION public.release_unused_member_bank_account();
CREATE FUNCTION public.validate_household_ids()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  state_census_code TEXT;
BEGIN
  NEW.family_sssm_id := NULLIF(BTRIM(NEW.family_sssm_id), '');
  NEW.job_card_number := NULLIF(BTRIM(NEW.job_card_number), '');

  SELECT LTRIM(s.census_code, '0')
  INTO state_census_code
  FROM public.villages v
  JOIN public.panchayats p ON p.id = v.panchayat_id
  JOIN public.districts d ON d.id = p.district_id
  JOIN public.states s ON s.id = d.state_id
  WHERE v.id = NEW.village_id;

  IF state_census_code = '23'
     AND NEW.family_sssm_id IS NULL THEN
    RAISE EXCEPTION
      'Family SSSM ID is required for Madhya Pradesh.';
  END IF;

  IF state_census_code = '27'
     AND NEW.job_card_number IS NULL THEN
    RAISE EXCEPTION
      'Job Card Number is required for Maharashtra.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER households_z_validate_ids
BEFORE INSERT OR UPDATE ON public.households
FOR EACH ROW
EXECUTE FUNCTION public.validate_household_ids();


CREATE FUNCTION public.validate_member_ids()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  state_census_code TEXT;
BEGIN
  NEW.member_sssm_id := NULLIF(BTRIM(NEW.member_sssm_id), '');
  NEW.job_card_member_id :=
    NULLIF(BTRIM(NEW.job_card_member_id), '');
  NEW.voter_id := NULLIF(UPPER(BTRIM(NEW.voter_id)), '');
  NEW.mobile_number := NULLIF(BTRIM(NEW.mobile_number), '');

  SELECT LTRIM(s.census_code, '0')
  INTO state_census_code
  FROM public.households h
  JOIN public.villages v ON v.id = h.village_id
  JOIN public.panchayats p ON p.id = v.panchayat_id
  JOIN public.districts d ON d.id = p.district_id
  JOIN public.states s ON s.id = d.state_id
  WHERE h.id = NEW.household_id;

  IF state_census_code = '23'
     AND NEW.member_sssm_id IS NULL THEN
    RAISE EXCEPTION
      'Member SSSM ID is required for Madhya Pradesh.';
  END IF;

  IF state_census_code = '27'
     AND NEW.job_card_member_id IS NULL THEN
    RAISE EXCEPTION
      'Job Card Member ID is required for Maharashtra.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER members_validate_ids
BEFORE INSERT OR UPDATE ON public.members
FOR EACH ROW
EXECUTE FUNCTION public.validate_member_ids();


-- Checked at transaction completion so the household and its
-- first member can be saved together.
CREATE FUNCTION public.check_household_has_member()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  target_household_id BIGINT;
BEGIN
  IF TG_TABLE_NAME = 'households' THEN
    target_household_id := NEW.id;
  ELSE
    target_household_id := OLD.household_id;
  END IF;

  PERFORM 1
  FROM public.households
  WHERE id = target_household_id
  FOR UPDATE;

  IF FOUND AND NOT EXISTS (
    SELECT 1
    FROM public.members
    WHERE household_id = target_household_id
  ) THEN
    RAISE EXCEPTION
      'A Household must contain at least one Member.';
  END IF;

  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER households_require_member
AFTER INSERT OR UPDATE ON public.households
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.check_household_has_member();

CREATE CONSTRAINT TRIGGER members_keep_household_nonempty
AFTER UPDATE OR DELETE ON public.members
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.check_household_has_member();


CREATE FUNCTION public.prevent_household_member_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION
    'Household and Member records cannot be permanently deleted.';
  RETURN NULL;
END;
$$;

CREATE TRIGGER households_prevent_delete
BEFORE DELETE ON public.households
FOR EACH ROW
EXECUTE FUNCTION public.prevent_household_member_deletion();

CREATE TRIGGER members_prevent_delete
BEFORE DELETE ON public.members
FOR EACH ROW
EXECUTE FUNCTION public.prevent_household_member_deletion();

CREATE TRIGGER households_prevent_truncate
BEFORE TRUNCATE ON public.households
FOR EACH STATEMENT
EXECUTE FUNCTION public.prevent_household_member_deletion();

CREATE TRIGGER members_prevent_truncate
BEFORE TRUNCATE ON public.members
FOR EACH STATEMENT
EXECUTE FUNCTION public.prevent_household_member_deletion();

-- ---------------------------------------------------------------------
-- Job Card numbers are saved without spaces and in CAPITAL letters, so that
-- MH-01/001, mh-01/001 and "MH-01/001 " are the same number.
-- (Trigger names start with "clean" so they run before the ID checks.)
-- ---------------------------------------------------------------------

CREATE FUNCTION public.clean_job_card(value TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT NULLIF(UPPER(REGEXP_REPLACE(BTRIM(value), '\s+', '', 'g')), '')
$$;

CREATE FUNCTION public.clean_household_job_card()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.job_card_number := public.clean_job_card(NEW.job_card_number);
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.clean_member_job_card()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.job_card_member_id := public.clean_job_card(NEW.job_card_member_id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER households_clean_job_card
BEFORE INSERT OR UPDATE ON public.households
FOR EACH ROW
EXECUTE FUNCTION public.clean_household_job_card();

CREATE TRIGGER members_clean_job_card
BEFORE INSERT OR UPDATE ON public.members
FOR EACH ROW
EXECUTE FUNCTION public.clean_member_job_card();

COMMIT;