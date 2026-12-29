-- =====================================================================
-- Migration 061: Weather Entry, redesigned (Well and Rain Gauge).
--
-- WHAT THIS DOES
--   1. Removes the tables of the first Weather Entry design (migration
--      060). That design held test data only, so nothing is carried over.
--      File 060 stays in its folder (the database remembers its name);
--      this file simply replaces what it built.
--   2. Builds the new design:
--
--      MASTERS (created by the Watershed Program Admin)
--        wells          one row per well: Well ID, Location, Village,
--                       Well Number, Ownership, Owner Name, Main Use,
--                       Remarks.
--        rain_gauges    one row per station: Station ID, Location,
--                       Village, Station Code, Farmer, Latitude,
--                       Longitude, Elevation, Date of installation,
--                       Remarks.
--
--      HOLDING BY A PROGRAM
--        Both masters have program_id. A well or station is "held" by
--        ONE program at a time (program_id filled). Another program
--        cannot add it while it is held. "Deselect" sets program_id back
--        to empty and deletes nothing: the next program that adds it
--        sees all the earlier data.
--
--      ENTRY (filled by Program Officer / Data Entry of the holding
--      program, editable later by the location team)
--        well_details     tabs A Basic Details and B Water Quality, one
--                         row per well (one set of boxes)
--        well_irrigation  tab C Irrigation: rows
--        well_readings    tab D Readings: one row per date
--        rain_readings    rain gauge Reading: one row per date
--
--      Every entry row keeps the PROGRAM and the PERSON who entered it
--      (program_id, entered_by) and who changed it last (updated_by).
--      Only the program short name is shown on a screen; the person
--      stays in the database for reports.
--
--   The water level elevation (WL-elevation) is not stored: it is the
--   Well Elevation minus the Water Level, worked out when it is shown.
--
-- Take a database backup before running this file (it drops tables).
-- =====================================================================
BEGIN;

-- ===== 1. Remove the first design (test data only) ===================

DROP TABLE IF EXISTS public.well_irrigation CASCADE;
DROP TABLE IF EXISTS public.well_readings CASCADE;
DROP TABLE IF EXISTS public.rain_readings CASCADE;
DROP TABLE IF EXISTS public.wells CASCADE;
DROP TABLE IF EXISTS public.rain_gauges CASCADE;

-- ===== 2. Well Master ================================================

CREATE TABLE public.wells (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  well_code TEXT GENERATED ALWAYS AS (
    'WL-' ||
    CASE
      WHEN id < 10000 THEN LPAD(id::TEXT, 4, '0')
      ELSE id::TEXT
    END
  ) STORED UNIQUE,

  location_id BIGINT NOT NULL REFERENCES public.locations(id),
  village_id BIGINT NOT NULL REFERENCES public.villages(id),

  well_number TEXT NOT NULL
    CONSTRAINT wells_well_number_not_blank CHECK (BTRIM(well_number) <> ''),

  ownership TEXT NOT NULL
    CONSTRAINT wells_ownership_check
    CHECK (ownership IN ('Public', 'Community', 'Private')),

  -- Private well: the owner is chosen from the Participants of the
  -- Location (owner_member_id) and owner_name keeps the name.
  -- Public or Community well: the owner name is typed by hand.
  owner_name TEXT NOT NULL
    CONSTRAINT wells_owner_name_not_blank CHECK (BTRIM(owner_name) <> ''),
  owner_member_id BIGINT REFERENCES public.members(id),

  main_use TEXT NOT NULL
    CONSTRAINT wells_main_use_check
    CHECK (main_use IN ('Agriculture', 'Drinking', 'Others')),

  remarks TEXT NOT NULL DEFAULT '',

  -- The program that holds the well now (empty = free to add).
  program_id BIGINT REFERENCES public.programs(id),

  created_by BIGINT REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT wells_private_owner_check
    CHECK (ownership <> 'Private' OR owner_member_id IS NOT NULL)
);

CREATE UNIQUE INDEX wells_number_unique
  ON public.wells (location_id, UPPER(BTRIM(well_number)));

CREATE INDEX wells_village_idx ON public.wells (village_id);
CREATE INDEX wells_program_idx ON public.wells (program_id);

-- ===== 3. Well entry: A Basic Details + B Water Quality ===============

CREATE TABLE public.well_details (
  well_id BIGINT PRIMARY KEY REFERENCES public.wells(id) ON DELETE CASCADE,

  -- A Basic Details: location
  latitude NUMERIC(9, 6)
    CONSTRAINT well_details_latitude_check CHECK (latitude BETWEEN -90 AND 90),
  longitude NUMERIC(9, 6)
    CONSTRAINT well_details_longitude_check CHECK (longitude BETWEEN -180 AND 180),
  elevation_m NUMERIC(10, 2),

  -- A Basic Details: well size
  depth_m NUMERIC(10, 2) CONSTRAINT well_details_depth_check CHECK (depth_m >= 0),
  diameter_m NUMERIC(10, 2) CONSTRAINT well_details_diameter_check CHECK (diameter_m >= 0),
  casing_length_m NUMERIC(10, 2)
    CONSTRAINT well_details_casing_check CHECK (casing_length_m >= 0),
  dug_year INTEGER
    CONSTRAINT well_details_dug_year_check CHECK (dug_year BETWEEN 1800 AND 2200),

  -- A Basic Details: water condition (one-time, filled by hand)
  pre_monsoon_level_m NUMERIC(10, 2),
  post_monsoon_level_m NUMERIC(10, 2),
  static_water_level_m NUMERIC(10, 2),
  inflow_direction TEXT NOT NULL DEFAULT '',
  inflow_depth_m NUMERIC(10, 2)
    CONSTRAINT well_details_inflow_check CHECK (inflow_depth_m >= 0),

  -- A Basic Details: pump and land
  pump_capacity NUMERIC(12, 2)
    CONSTRAINT well_details_pump_check CHECK (pump_capacity >= 0),
  land_irrigated_ha NUMERIC(10, 2)
    CONSTRAINT well_details_land_check CHECK (land_irrigated_ha >= 0),

  -- A Basic Details: re-deepening and horizontal bore
  re_deepened TEXT
    CONSTRAINT well_details_re_deepened_check CHECK (re_deepened IN ('Y', 'N')),
  re_deepened_year INTEGER
    CONSTRAINT well_details_re_deepened_year_check
    CHECK (re_deepened_year BETWEEN 1800 AND 2200),
  re_deepened_how TEXT NOT NULL DEFAULT '',
  horizontal_bore TEXT
    CONSTRAINT well_details_hbore_check CHECK (horizontal_bore IN ('Y', 'N')),
  horizontal_bore_count INTEGER
    CONSTRAINT well_details_hbore_count_check CHECK (horizontal_bore_count >= 0),
  horizontal_bore_length_m NUMERIC(10, 2)
    CONSTRAINT well_details_hbore_length_check CHECK (horizontal_bore_length_m >= 0),

  -- B Water Quality
  temperature NUMERIC(8, 2),
  ph NUMERIC(8, 2) CONSTRAINT well_details_ph_check CHECK (ph BETWEEN 0 AND 14),
  salinity NUMERIC(10, 2) CONSTRAINT well_details_salinity_check CHECK (salinity >= 0),
  tds NUMERIC(10, 2) CONSTRAINT well_details_tds_check CHECK (tds >= 0),
  ec NUMERIC(10, 2) CONSTRAINT well_details_ec_check CHECK (ec >= 0),

  program_id BIGINT REFERENCES public.programs(id),
  entered_by BIGINT REFERENCES public.users(id),
  updated_by BIGINT REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== 4. Well entry: C Irrigation ====================================

CREATE TABLE public.well_irrigation (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  well_id BIGINT NOT NULL REFERENCES public.wells(id) ON DELETE CASCADE,
  season TEXT NOT NULL
    CONSTRAINT well_irrigation_season_check
    CHECK (season IN ('Kharif', 'Rabi', 'Summer')),
  crop TEXT NOT NULL
    CONSTRAINT well_irrigation_crop_check CHECK (BTRIM(crop) <> ''),
  area_ha NUMERIC(10, 2) CONSTRAINT well_irrigation_area_check CHECK (area_ha >= 0),
  water_nos INTEGER CONSTRAINT well_irrigation_nos_check CHECK (water_nos >= 0),
  pump_hours NUMERIC(8, 2) CONSTRAINT well_irrigation_hours_check CHECK (pump_hours >= 0),
  irrigation_method TEXT NOT NULL
    CONSTRAINT well_irrigation_method_check
    CHECK (irrigation_method IN ('Flood', 'Drip', 'Sprinkler')),
  survey_date DATE NOT NULL,
  surveyor TEXT NOT NULL DEFAULT '',

  program_id BIGINT REFERENCES public.programs(id),
  entered_by BIGINT REFERENCES public.users(id),
  updated_by BIGINT REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX well_irrigation_well_idx ON public.well_irrigation (well_id);

-- ===== 5. Well entry: D Readings (no Surveyor) =========================

CREATE TABLE public.well_readings (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  well_id BIGINT NOT NULL REFERENCES public.wells(id) ON DELETE CASCADE,
  reading_date DATE NOT NULL,
  water_level_m NUMERIC(10, 2) NOT NULL
    CONSTRAINT well_readings_level_check CHECK (water_level_m BETWEEN -1000 AND 1000),
  reader TEXT NOT NULL DEFAULT '',
  remarks TEXT NOT NULL DEFAULT '',

  program_id BIGINT REFERENCES public.programs(id),
  entered_by BIGINT REFERENCES public.users(id),
  updated_by BIGINT REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE (well_id, reading_date)
);

-- ===== 6. Rain Gauge Master ===========================================

CREATE TABLE public.rain_gauges (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  station_id TEXT GENERATED ALWAYS AS (
    'RG-' ||
    CASE
      WHEN id < 10000 THEN LPAD(id::TEXT, 4, '0')
      ELSE id::TEXT
    END
  ) STORED UNIQUE,

  location_id BIGINT NOT NULL REFERENCES public.locations(id),
  village_id BIGINT NOT NULL REFERENCES public.villages(id),

  station_code TEXT NOT NULL
    CONSTRAINT rain_gauges_code_not_blank CHECK (BTRIM(station_code) <> ''),

  -- The farmer is chosen from the Participants of the Location.
  farmer_member_id BIGINT NOT NULL REFERENCES public.members(id),

  latitude NUMERIC(9, 6)
    CONSTRAINT rain_gauges_latitude_check CHECK (latitude BETWEEN -90 AND 90),
  longitude NUMERIC(9, 6)
    CONSTRAINT rain_gauges_longitude_check CHECK (longitude BETWEEN -180 AND 180),
  elevation_m NUMERIC(10, 2),
  installed_on DATE,

  remarks TEXT NOT NULL DEFAULT '',

  -- The program that holds the station now (empty = free to add).
  program_id BIGINT REFERENCES public.programs(id),

  created_by BIGINT REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX rain_gauges_code_unique
  ON public.rain_gauges (location_id, UPPER(BTRIM(station_code)));

CREATE INDEX rain_gauges_village_idx ON public.rain_gauges (village_id);
CREATE INDEX rain_gauges_program_idx ON public.rain_gauges (program_id);

-- ===== 7. Rain Gauge Reading ==========================================

CREATE TABLE public.rain_readings (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  rain_gauge_id BIGINT NOT NULL REFERENCES public.rain_gauges(id) ON DELETE CASCADE,
  reading_date DATE NOT NULL,
  reading_time TIME,
  rain_mm NUMERIC(8, 2) NOT NULL
    CONSTRAINT rain_readings_rain_check CHECK (rain_mm >= 0 AND rain_mm <= 2000),
  remarks TEXT NOT NULL DEFAULT '',

  program_id BIGINT REFERENCES public.programs(id),
  entered_by BIGINT REFERENCES public.users(id),
  updated_by BIGINT REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE (rain_gauge_id, reading_date)
);

COMMIT;
