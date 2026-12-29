-- Weather Entry (Watershed): Well Inventory and Rain Gauge stations.
--
--   wells            one row per well: the header (Well Number, Village,
--                    Ownership, Owner, Main Use, Remarks), tab A Basic
--                    Details and tab B Water Quality
--   well_irrigation  tab C: irrigation survey rows of a well
--   well_readings    tab D: water level readings of a well, by date
--   rain_gauges      one row per station: header + Basic Details
--   rain_readings    tab Reading: rainfall by date (one row per day)
--
-- Program Admin creates a well or a station; the Program Officer and Data
-- Entry fill the details and readings, one row at a time. Dates are typed
-- (dd-mm-yyyy on the screen), never in the future (the server checks that).
-- The water level elevation (WL-elevation) is not stored: it is the well
-- elevation minus the water level, worked out whenever it is shown.
BEGIN;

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

  owner_name TEXT NOT NULL DEFAULT '',

  -- For a Private well the owner is chosen from the Participants; for a
  -- Public or Community well the owner is typed in owner_name.
  owner_member_id BIGINT REFERENCES public.members(id),

  main_use TEXT NOT NULL
    CONSTRAINT wells_main_use_check
    CHECK (main_use IN ('Agriculture', 'Drinking', 'Others')),

  remarks TEXT NOT NULL DEFAULT '',

  -- A Basic Details
  latitude NUMERIC(9, 6)
    CONSTRAINT wells_latitude_check CHECK (latitude BETWEEN -90 AND 90),
  longitude NUMERIC(9, 6)
    CONSTRAINT wells_longitude_check CHECK (longitude BETWEEN -180 AND 180),
  elevation_m NUMERIC(10, 2),
  depth_m NUMERIC(10, 2) CONSTRAINT wells_depth_check CHECK (depth_m >= 0),
  diameter_m NUMERIC(10, 2) CONSTRAINT wells_diameter_check CHECK (diameter_m >= 0),
  pre_monsoon_level_m NUMERIC(10, 2),
  post_monsoon_level_m NUMERIC(10, 2),
  pump_capacity NUMERIC(12, 2) CONSTRAINT wells_pump_check CHECK (pump_capacity >= 0),
  casing_length_m NUMERIC(10, 2) CONSTRAINT wells_casing_check CHECK (casing_length_m >= 0),
  static_water_level_m NUMERIC(10, 2),
  inflow_direction TEXT NOT NULL DEFAULT '',
  inflow_depth_m NUMERIC(10, 2) CONSTRAINT wells_inflow_check CHECK (inflow_depth_m >= 0),
  dug_year INTEGER CONSTRAINT wells_dug_year_check CHECK (dug_year BETWEEN 1800 AND 2200),
  re_deepened TEXT CONSTRAINT wells_re_deepened_check CHECK (re_deepened IN ('Y', 'N')),
  re_deepened_year INTEGER
    CONSTRAINT wells_re_deepened_year_check CHECK (re_deepened_year BETWEEN 1800 AND 2200),
  re_deepened_how TEXT NOT NULL DEFAULT '',
  horizontal_bore TEXT CONSTRAINT wells_hbore_check CHECK (horizontal_bore IN ('Y', 'N')),
  horizontal_bore_count INTEGER
    CONSTRAINT wells_hbore_count_check CHECK (horizontal_bore_count >= 0),
  horizontal_bore_length_m NUMERIC(10, 2)
    CONSTRAINT wells_hbore_length_check CHECK (horizontal_bore_length_m >= 0),
  land_irrigated_ha NUMERIC(10, 2)
    CONSTRAINT wells_land_check CHECK (land_irrigated_ha >= 0),

  -- B Water Quality
  temperature NUMERIC(8, 2),
  ph NUMERIC(8, 2) CONSTRAINT wells_ph_check CHECK (ph BETWEEN 0 AND 14),
  salinity NUMERIC(10, 2) CONSTRAINT wells_salinity_check CHECK (salinity >= 0),
  tds NUMERIC(10, 2) CONSTRAINT wells_tds_check CHECK (tds >= 0),
  ec NUMERIC(10, 2) CONSTRAINT wells_ec_check CHECK (ec >= 0),

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX wells_number_unique
  ON public.wells (location_id, UPPER(BTRIM(well_number)));

CREATE INDEX wells_village_idx ON public.wells (village_id);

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
    CHECK (irrigation_method IN ('Flood', 'Furrow', 'Drip', 'Sprinkler', 'Others')),
  survey_date DATE NOT NULL,
  surveyor TEXT NOT NULL DEFAULT ''
);

CREATE INDEX well_irrigation_well_idx ON public.well_irrigation (well_id);

CREATE TABLE public.well_readings (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  well_id BIGINT NOT NULL REFERENCES public.wells(id) ON DELETE CASCADE,
  reading_date DATE NOT NULL,
  surveyor TEXT NOT NULL DEFAULT '',
  water_level_m NUMERIC(10, 2) NOT NULL
    CONSTRAINT well_readings_level_check CHECK (water_level_m BETWEEN -1000 AND 1000),
  reader TEXT NOT NULL DEFAULT '',
  remarks TEXT NOT NULL DEFAULT '',
  UNIQUE (well_id, reading_date)
);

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

  remarks TEXT NOT NULL DEFAULT '',

  -- A Basic Details (the Farmer is chosen from the Participant list)
  farmer_member_id BIGINT REFERENCES public.members(id),
  latitude NUMERIC(9, 6)
    CONSTRAINT rain_gauges_latitude_check CHECK (latitude BETWEEN -90 AND 90),
  longitude NUMERIC(9, 6)
    CONSTRAINT rain_gauges_longitude_check CHECK (longitude BETWEEN -180 AND 180),
  elevation_m NUMERIC(10, 2),
  installed_on DATE,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX rain_gauges_code_unique
  ON public.rain_gauges (location_id, UPPER(BTRIM(station_code)));

CREATE INDEX rain_gauges_village_idx ON public.rain_gauges (village_id);

CREATE TABLE public.rain_readings (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  rain_gauge_id BIGINT NOT NULL REFERENCES public.rain_gauges(id) ON DELETE CASCADE,
  reading_date DATE NOT NULL,
  reading_time TIME,
  rain_mm NUMERIC(8, 2) NOT NULL
    CONSTRAINT rain_readings_rain_check CHECK (rain_mm >= 0 AND rain_mm <= 2000),
  remarks TEXT NOT NULL DEFAULT '',
  UNIQUE (rain_gauge_id, reading_date)
);

COMMIT;
