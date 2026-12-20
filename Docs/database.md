# Database notes (estimates)

Database: PostgreSQL, schema `public`. Every change is a numbered file in
`database/migrations/`. This file describes the estimate tables. The master
tables (states ... SOR) are described in their own migration files.

## How estimates are stored

An estimate has one row in the common table and, for a structure that has
been moved, one row in that structure's technical table, plus participants.

| Kind of table | Name | Rows per estimate |
|---|---|---|
| Common | `watershed_estimates` | 1 |
| Technical, one per structure | `estimate_<structure>` | 1 |
| Participants (all structures) | `estimate_participants` | many |
| Level Book rows (Earthen Dam, Stop Dam) | `estimate_level_rows` | many |

### Which structures are moved

| Code | Structure | Technical inputs are in | Status |
|---|---|---|---|
| 211 | Stone Farm Bunding | `estimate_stone_farm_bunding` | moved (migration 019) |
| 210 | Diversion Drain | `estimate_diversion_drain` | moved (migration 020) |
| 202 | Contour Bund | `estimate_contour_bund` | moved (migration 021) |
| 203 | Farm Bunding | `estimate_farm_bunding` | moved (migration 022) |
| 201 | Contour Trench | `estimate_contour_trench` | moved (migration 023) |
| 204 | Boulder Check | `estimate_boulder_check` and `estimate_boulder_check_readings` | moved (migration 024) |
| 205 | Gabion | `estimate_gabion` | moved (migration 025) |
| 103 | Farm Pond | `estimate_farm_pond` | moved (migration 026) |
| 101 | Earthen Dam | `estimate_earthen_dam` and `estimate_level_rows` | moved (migration 027) |
| 105 | Stop Dam | `estimate_stop_dam` and `estimate_level_rows` | moved (migration 028) |
| 209 | Naala Training | `estimate_naala_training` | moved (migration 029) |
| all others | | JSON column `watershed_estimates.inputs` | not moved yet |

Estimates saved before a structure was moved are not copied. Such an estimate
keeps showing its old values from the JSON column until it is saved again;
saving moves it to the new tables (`attachOwnTables` in `estimates.cjs`).

For structures not moved yet, the technical inputs and the participants are
still saved in `watershed_estimates.inputs` (JSON). The server hides this
difference: it returns the same record shape for every structure
(`server/programs/watershed/estimates/estimates.cjs`, section 7).

## The filter columns

Every estimate table carries the same five columns, in this order, so any of
them can be filtered without joins:

`estimate_id`, `location_sps_code`, `village_census_code`, `village_id`,
`structure_code`

- The server fills them in. Users never type them.
- A composite foreign key to `watershed_estimates` makes a wrong combination
  impossible. If the village of a draft estimate is changed, or a village
  census code is corrected in the Village Master, the change is carried to
  all the estimate's rows automatically.
- Names (Location, village, structure) are NOT stored in the estimate tables,
  because masters can be renamed. Use the views below to see names.

## Views (read these, not the tables, to read or export data)

Each view shows codes first, then names, then the other fields.

| View | Shows |
|---|---|
| `view_watershed_estimates` | The common table with names |
| `view_estimate_participants` | Participants with participant name, type, Khasra, land owner |
| `view_estimate_stone_farm_bunding` | Stone Farm Bunding inputs |

In pgAdmin: Databases, then the database, Schemas, public, Views. Right-click
a view, View/Edit Data, All Rows. A view can be exported to CSV from the
Query Tool.

## Tables

### watershed_estimates (common)

| Column | Meaning |
|---|---|
| `id`, `sps_code` | Number and the EST-001 style code made from it |
| `structure_code` | Structure type (101, 105, 203, ...) |
| `sor_entry_id` | The SOR chosen for the estimate |
| `location_id`, `location_sps_code` | Location (id and two-digit code) |
| `village_id`, `village_census_code` | Village (id and census code) |
| `land_record_id`, `funder_id` | Khasra record and funder (optional) |
| `project_name`, `work_name` | Names typed on the Input Sheet |
| `latitude`, `longitude` | GPS point, up to 8 digits after the decimal point |
| `inputs` | JSON of the technical inputs, only for structures not moved yet |
| `grand_total` | Grand Total (reserved, filled when the estimate is saved) |
| `status` | draft, submitted, technically_sanctioned, administratively_sanctioned |
| `remark` | Remark |
| `created_at`, `updated_at` | Dates |
| `created_by`, `updated_by` | Who (empty until the login and approval flow exists) |

Only a `draft` estimate can be changed.

### estimate_participants

One row per participant, in the order typed (`row_no`).

| Column | Meaning |
|---|---|
| filter columns | see above |
| `row_no` | Position in the Participant List |
| `member_id` | Participant (members master) |
| `participant_type` | `direct` or `indirect` (empty while the draft is incomplete) |
| `land_record_id` | Khasra record. Used once per estimate |
| `length_m` | Length in metres. Asked and shown only for Land Development structures; for all other structures it is saved empty |
| `latitude`, `longitude` | Optional point, up to 8 decimals |

### estimate_stone_farm_bunding (211)

One row per estimate. A box left empty in a draft is stored as empty (NULL),
never as 0. Bottom width is calculated on the screen, not stored.

| Column | Input Sheet box | Allowed |
|---|---|---|
| `area_ha` | Total Area for treatment | 0 to 1,000,000 |
| `top_width_m` | Top width | 0 to 100 |
| `us_slope` | Upstream (US) side slope (V:H), 1 : | 0 to 100 |
| `ds_slope` | Downstream (DS) side slope (V:H), 1 : | 0 to 100 |
| `height_m` | Height | 0 to 100 |
| `total_length_m` | Total length | 0 to 10,000,000 |

### estimate_diversion_drain (210)

One row per estimate. A box left empty in a draft is stored as empty (NULL),
never as 0. Excavation by machine (100 minus labour) and disintegrated rock
(100 minus the three soils) are calculated on the screen, not stored. The
table also refuses a top width smaller than the bottom width, and
soft + hard + murrum above 100 (empty counts as 0).

| Column | Input Sheet box | Allowed |
|---|---|---|
| `area_ha` | Area for treatment | 0 to 1,000,000 |
| `depth_m` | Depth of diversion drain | 0 to 100 |
| `top_width_m` | Top width of diversion drain | 0 to 100 |
| `bottom_width_m` | Bottom width of diversion drain | 0 to 100 |
| `total_length_m` | Total length of diversion drain | 0 to 10,000,000 |
| `labour_pct` | Excavation by labour | 0 to 100 |
| `soft_pct` | In soft soil / ordinary soil | 0 to 100 |
| `hard_pct` | In hard soil | 0 to 100 |
| `murrum_pct` | In murrum | 0 to 100 |

View: `view_estimate_diversion_drain`.

### estimate_contour_bund (202)

One row per estimate. A box left empty in a draft is stored as empty (NULL),
never as 0. Bottom width, excavation by machine and disintegrated rock are
calculated on the screen, not stored. The table refuses soft + hard + murrum
above 100 (empty counts as 0).

| Column | Input Sheet box | Allowed |
|---|---|---|
| `area_ha` | Area for treatment | 0 to 1,000,000 |
| `top_width_m` | Top width | 0 to 100 |
| `us_slope` | Upstream (US) side slope | 0 to 100 |
| `ds_slope` | Downstream (DS) side slope | 0 to 100 |
| `height_m` | Height | 0 to 100 |
| `total_length_m` | Total length | 0 to 10,000,000 |
| `labour_pct` | Excavation by labour | 0 to 100 |
| `soft_pct` | In soft soil / ordinary soil | 0 to 100 |
| `hard_pct` | In hard soil | 0 to 100 |
| `murrum_pct` | In murrum | 0 to 100 |
| `outlet_number` | Number of outlets | whole number, 0 to 100,000 |
| `outlet_length_m` | Outlet length | 0 to 1,000 |
| `outlet_top_width_m` | Outlet top width | 0 to 1,000 |
| `outlet_bottom_width_m` | Outlet bottom width | 0 to 1,000 |
| `outlet_height_m` | Outlet height | 0 to 1,000 |
| `lead_km` | Lead | 0 to 1,000 |
| `transport_pct` | Transportation required | 0 to 100 |
| `transport_task_id` | Transportation task | a task of the chosen SOR |

`transport_task_id` is a real link to `watershed_sor_tasks`: a task that is
used in an estimate cannot be deleted from the SOR Master. The server also
checks that the task belongs to the SOR chosen in the estimate. The task's
description, unit and rate stay in the SOR Master, not in this table.

View: `view_estimate_contour_bund` (shows the task number too).

### estimate_farm_bunding (203)

Same columns and rules as `estimate_contour_bund`. One row per estimate. A box left empty in a draft is stored as empty (NULL),
never as 0. Bottom width, excavation by machine and disintegrated rock are
calculated on the screen, not stored. The table refuses soft + hard + murrum
above 100 (empty counts as 0).

| Column | Input Sheet box | Allowed |
|---|---|---|
| `area_ha` | Area for treatment | 0 to 1,000,000 |
| `top_width_m` | Top width | 0 to 100 |
| `us_slope` | Upstream (US) side slope | 0 to 100 |
| `ds_slope` | Downstream (DS) side slope | 0 to 100 |
| `height_m` | Height | 0 to 100 |
| `total_length_m` | Total length | 0 to 10,000,000 |
| `labour_pct` | Excavation by labour | 0 to 100 |
| `soft_pct` | In soft soil / ordinary soil | 0 to 100 |
| `hard_pct` | In hard soil | 0 to 100 |
| `murrum_pct` | In murrum | 0 to 100 |
| `outlet_number` | Number of outlets | whole number, 0 to 100,000 |
| `outlet_length_m` | Outlet length | 0 to 1,000 |
| `outlet_top_width_m` | Outlet top width | 0 to 1,000 |
| `outlet_bottom_width_m` | Outlet bottom width | 0 to 1,000 |
| `outlet_height_m` | Outlet height | 0 to 1,000 |
| `lead_km` | Lead | 0 to 1,000 |
| `transport_pct` | Transportation required | 0 to 100 |
| `transport_task_id` | Transportation task | a task of the chosen SOR |

`transport_task_id` is a real link to `watershed_sor_tasks`: a task that is
used in an estimate cannot be deleted from the SOR Master. The server also
checks that the task belongs to the SOR chosen in the estimate. The task's
description, unit and rate stay in the SOR Master, not in this table.

View: `view_estimate_farm_bunding` (shows the task number too).

### estimate_contour_trench (201)

One row per estimate. A box left empty in a draft is stored as empty (NULL),
never as 0. Total length of contour trench and disintegrated rock are
calculated on the screen, not stored. The table refuses: top width smaller
than bottom width, net treatable area more than total area, and soft + hard +
murrum above 100 (empty counts as 0). There is no transportation task.

| Column | Input Sheet box | Allowed |
|---|---|---|
| `area_ha` | Total area for treatment | 0 to 1,000,000 |
| `net_area_ha` | Net treatable area | 0 to 1,000,000 |
| `slope_pct` | Average slope of the treatable area | 0 to 100 |
| `top_width_m` | Top width of contour trench | 0 to 100 |
| `bottom_width_m` | Bottom width of contour trench | 0 to 100 |
| `depth_m` | Depth of contour trench | 0 to 100 |
| `avg_length_m` | Average length of trench | 0 to 100,000 |
| `trenches_per_ha` | Number of trenches per ha | 0 to 100,000 |
| `soft_pct` | In soft soil / ordinary soil | 0 to 100 |
| `hard_pct` | In hard soil | 0 to 100 |
| `murrum_pct` | In hard murrum | 0 to 100 |

View: `view_estimate_contour_trench`.

### estimate_boulder_check (204)

One row per estimate. A box left empty in a draft is stored as empty (NULL),
never as 0. Length and height of the Boulder Check (from the Measurement
Sheet) and disintegrated rock are calculated on the screen, not stored. The
table refuses soft + hard + murrum above 100 (empty counts as 0).

| Column | Input Sheet box | Allowed |
|---|---|---|
| `area_ha` | Area for treatment | 0 to 1,000,000 |
| `top_width_m` | Top width of Boulder Check | 0 to 100 |
| `us_slope` | Upstream (US) side slope | 0 to 100 |
| `ds_slope` | Downstream (DS) side slope | 0 to 100 |
| `foundation_depth_m` | Depth of foundation trench | 0 to 100 |
| `foundation_width_m` | Width of foundation trench | 0 to 100 |
| `number_of_checks` | Number of Boulder Checks | whole number, 0 to 100,000 |
| `soft_pct` | In soft soil / ordinary soil | 0 to 100 |
| `hard_pct` | In hard soil | 0 to 100 |
| `murrum_pct` | In murrum | 0 to 100 |
| `lead_km` | Lead | 0 to 1,000 |
| `transport_pct` | Transportation required | 0 to 100 |
| `transport_task_id` | Transportation task | a task of the chosen SOR |

`transport_task_id` is a real link to `watershed_sor_tasks` (same as Contour
Bund). View: `view_estimate_boulder_check` (shows the task number too).

### estimate_boulder_check_readings (204)

The Measurement Sheet: one row per reading taken in the field, kept in order
by `row_no` (1, 2, 3 ...; at most 100). Primary key (`estimate_id`, `row_no`).
Same filter columns as the other tables; deleting the estimate deletes its
readings. A draft may keep a box of a row empty. The server (not the table)
checks that the chainage grows from row to row.

| Column | Input Sheet box | Allowed |
|---|---|---|
| `row_no` | Sr. No. | 1 to 100 |
| `chainage_m` | Chainage (m) | 0 to 100,000 |
| `height_m` | Height (m) | 0 to 100,000 |

View: `view_estimate_boulder_check_readings`.

### estimate_gabion (205)

One row per estimate. A box left empty in a draft is stored as empty (NULL),
never as 0. Peak discharge, depth of flow, boxes per metre in the head wall,
boxes in each side wall, excavation by machine and hard rock requiring
blasting are calculated on the screen, not stored. The table refuses soft +
hard + murrum + disintegrated rock above 100 (empty counts as 0). The
participants' Length is not asked (Gabion is Drainage Line Treatment).

| Column | Input Sheet box | Allowed |
|---|---|---|
| `catchment_ha` | Catchment area | 0 to 1,000,000 |
| `dickens_c` | Dicken's coefficient (C) | 0 to 1,000 |
| `nala_slope_pct` | Slope of the nala bed | 0 to 100 |
| `box_length_m`, `box_width_m`, `box_height_m` | Length, width, height of box | 0 to 100 each |
| `mesh_width_m` | Width of GI wire mesh (information only) | 0 to 100 |
| `mesh_gauge` | Gauge of GI wire mesh (information only) | 0 to 1,000 |
| `foundation_depth_m` | Depth of foundation | 0 to 100 |
| `head_length_m` | Length of head wall | 0 to 10,000 |
| `head_steps` | Number of steps in head wall | whole number, 0 to 50 |
| `side_length_m` | Length of side wall (both side walls) | 0 to 10,000 |
| `key_length_left_m`, `key_length_right_m` | Length of key wall (left, right) | 0 to 10,000 each |
| `key_across` | Boxes across in key wall | whole number, 0 to 50 |
| `apron_length_m`, `apron_width_m` | Length, width of apron | 0 to 10,000 each |
| `labour_pct` | Excavation by labour | 0 to 100 |
| `soft_pct`, `hard_pct`, `murrum_pct`, `rock_pct` | Soil types of labour excavation | 0 to 100 each, together at most 100 |
| `lead_km` | Lead | 0 to 1,000 |
| `transport_pct` | Transportation required | 0 to 100 |
| `transport_task_id` | Transportation task | a task of the chosen SOR |

`transport_task_id` is a real link to `watershed_sor_tasks`. View:
`view_estimate_gabion` (shows the task number too).

### estimate_farm_pond (103)

One row per estimate. A box left empty in a draft is stored as empty (NULL),
never as 0. Peak discharge, weir length, outlet length, bottom length and
width, excavation by machine and hard rock requiring blasting are calculated
on the screen, not stored. The table refuses soft + hard + murrum +
disintegrated rock above 100, and Lift 1 + Lift 2 above 100 (empty counts as
0). The extra lift is separate from transportation and applies even when no
transportation is needed. The participants' Length is not asked (Farm Pond is
Water Harvesting).

| Column | Input Sheet box | Allowed |
|---|---|---|
| `catchment_ha` | Catchment area | 0 to 1,000,000 |
| `dickens_c` | Dicken's coefficient (C) | 0 to 1,000 |
| `flow_height_m` | Height of flow over weir | 0 to 100 |
| `top_length_m`, `top_width_m` | Top length, top width of Farm Pond | 0 to 10,000 each |
| `depth_m` | Depth of Farm Pond | 0 to 5 |
| `side_slope` | Side slope (V:H) 1 : | 0 to 100 |
| `deduction_cum` | Deduction quantity due to undulation | 0 to 10,000,000 |
| `labour_pct` | Excavation by labour | 0 to 100 |
| `soft_pct`, `hard_pct`, `murrum_pct`, `rock_pct` | Soil types of labour excavation | 0 to 100 each, together at most 100 |
| `bund_length_m` | Length of bund | 0 to 100,000 |
| `dressing_width_m` | Bund dressing width | 0 to 1,000 |
| `dressing_thickness_m` | Dressing thickness | 0 to 100 |
| `soil_transport_pct` | Soil transportation required | 0 to 100 |
| `soil_lead_km` | Soil transportation lead | 0 to 1,000 |
| `soil_transport_task_id` | Soil transportation task | a task of the chosen SOR |
| `lift1_pct`, `lift2_pct` | Lift 1.5 to 3 m, Lift 3 to 4.5 m | 0 to 100 each, together at most 100 |
| `inlet_length_m`, `inlet_width_m` | Length, width of inlet | 0 to 1,000 each |
| `inlet_depth_m` | Depth of inlet | 0 to 100 |
| `outlet_width_m` | Width of outlet | 0 to 1,000 |
| `outlet_depth_m` | Depth of outlet | 0 to 100 |
| `pitch_length_m` | Length of stone pitching | 0 to 100,000 |
| `pitch_height_m` | Height of stone pitching | 0 to 1,000 |
| `pitch_thickness_m` | Thickness of stone pitching | 0 to 100 |
| `lead_km` | Stone transportation lead | 0 to 1,000 |
| `transport_pct` | Stone transportation required | 0 to 100 |
| `transport_task_id` | Stone transportation task | a task of the chosen SOR |

Both task columns are real links to `watershed_sor_tasks`. View:
`view_estimate_farm_pond` (shows both task numbers).

### estimate_earthen_dam (101)

One row per estimate. A box left empty in a draft is stored as empty (NULL),
never as 0. Everything calculated (levels, designed widths, quantities) is
worked out on the screen, not stored. The Yes / No boxes hold 1 = Yes or
0 = No; the "up to" boxes hold 0 = FRL or 1 = MFL; empty means the default
of the screen. The table refuses: soft + hard + murrum above 100 (separately
for the exit weir, the embankment and the puddle trench; empty counts as 0);
the four lifts together above 100.

| Column | Input Sheet box | Allowed |
|---|---|---|
| `catchment_ha` | Catchment area | 0 to 1,000,000 |
| `dickens_c` | Dicken's coefficient (C) | 0 to 1,000 |
| `freeboard_m` | Freeboard | 0 to 100 |
| `settlement_pct` | Settlement allowance (information only) | 0 to 100 |
| `flow_depth_m` | Depth of flow over weir | 0 to 100 |
| `exit_width_adopted_m` | Exit weir width, Adopted | 0 to 10,000 |
| `exit_length_m` | Length of exit weir | 0 to 10,000 |
| `exit_depth_m` | Average depth of exit weir | 0 to 100 |
| `exit_soft_pct` | Exit weir: soft soil | 0 to 100 |
| `exit_hard_pct` | Exit weir: hard soil | 0 to 100 |
| `exit_murrum_pct` | Exit weir: murrum | 0 to 100 |
| `exit_cost_rs` | Cost of cement exit (Rs) | 0 to 1,000,000,000 |
| `bm_bs` | Bench mark back sight | 0 to 1,000 |
| `bm_rl` | Bench mark RL | 0 to 100,000 |
| `top_width_adopted_m` | Top width of dam, Adopted | 0 to 1,000 |
| `us_slope` | Upstream slope | 0 to 100 |
| `ds_slope` | Downstream slope | 0 to 100 |
| `emb_soft_pct` | Embankment: soft soil | 0 to 100 |
| `emb_hard_pct` | Embankment: hard soil | 0 to 100 |
| `emb_murrum_pct` | Embankment: murrum | 0 to 100 |
| `lead_pct` | Extra lead required | 0 to 100 |
| `lead_km` | Extra lead distance | 0 to 1,000 |
| `lead_task_id` | Extra lead task | a task of the chosen SOR |
| `lift1_pct` | Lift 1.5 to 3 m | 0 to 100 |
| `lift2_pct` | Lift 3 to 4.5 m | 0 to 100 |
| `lift3_pct` | Lift 4.5 to 6 m | 0 to 100 |
| `lift4_pct` | Lift 6 to 7.5 m | 0 to 100 |
| `water_adopted` | Water for compaction, Adopted | 0 to 1,000 |
| `stripping_depth_m` | Depth of stripping | 0 to 100 |
| `trench_bottom_width_m` | Bottom width of puddle trench | 0 to 1,000 |
| `trench_top_width_m` | Top width of puddle trench | 0 to 1,000 |
| `trench_depth_pct_adopted` | Depth of trench, Adopted (% of height) | 0 to 1,000 |
| `trench_soft_pct` | Puddle trench: soft soil | 0 to 100 |
| `trench_hard_pct` | Puddle trench: hard soil | 0 to 100 |
| `trench_murrum_pct` | Puddle trench: murrum | 0 to 100 |
| `clay_pct` | Clay transportation required | 0 to 100 |
| `clay_km` | Clay transportation lead | 0 to 1,000 |
| `clay_task_id` | Clay transportation task | a task of the chosen SOR |
| `puddle_water` | Water for puddle filling | 0 to 1,000 |
| `core_yes` | Core wall: Yes / No | 0 or 1 |
| `core_top` | Core wall up to FRL / MFL | 0 or 1 |
| `core_top_width_m` | Top width of core wall | 0 to 1,000 |
| `core_us_slope` | Upstream slope of core wall | 0 to 100 |
| `core_ds_slope` | Downstream slope of core wall | 0 to 100 |
| `pitch_yes` | Stone pitching: Yes / No | 0 or 1 |
| `pitch_top` | Stone pitching up to FRL / MFL | 0 or 1 |
| `pitch_thickness_m` | Thickness of stone pitching | 0 to 100 |
| `stone_km` | Stone transportation lead | 0 to 1,000 |
| `stone_pct` | Stone transportation required | 0 to 100 |
| `stone_task_id` | Stone transportation task | a task of the chosen SOR |
| `grass_yes` | Grass turfing: Yes / No | 0 or 1 |
| `seed_kg` | Quantity of grass seed (kg) | 0 to 1,000,000 |
| `rock_toe_yes` | Rock toe: Yes / No | 0 or 1 |

The three task columns are real links to `watershed_sor_tasks`. View:
`view_estimate_earthen_dam` (shows the three task numbers too).

### estimate_stop_dam (105)

One row per estimate. A box left empty in a draft is stored as empty (NULL),
never as 0. Everything calculated (design, levels, quantities) is worked out on
the screen, not stored. The Adopted boxes that remain (top width, bottom
width, foundation depth, apron length and thickness, wing wall height at the
bank, head wall height) keep an empty value when the designed value is to be
used. The Adopted boxes of the D/S apron average width, baffle wall length,
wing wall lengths, number of middle piers and length of the right end pier
were removed (migration 028): the designed value is always used, so these have
no column. The bench mark of the Level Book (`bm_bs`, `bm_rl`) is in this table;
the rows are in `estimate_level_rows`. The table refuses: soft + hard + murrum +
disintegrated rock above 100; the four materials up to ground level above 100;
the four materials of the super structure above 100; plaster 1:4 + plaster 1:5
+ pointing above 100 (empty counts as 0).

| Column | Input Sheet box | Allowed |
|---|---|---|
| `catchment_ha` | Catchment area | 0 to 1,000,000 |
| `dickens_c` | Dicken's coefficient (C) | 0 to 1,000,000 |
| `nala_slope_pct` | Slope of nala | 0 to 100 |
| `submergence_ha` | Area of submergence | 0 to 100 |
| `command_ha` | Command area (from the beneficiary list) | 0 to 1,000,000 |
| `wells` | Number of wells in the command | whole number 0 to 1,000 |
| `tubewells` | Number of tubewells in the command | whole number 0 to 1,000 |
| `google_link` | Google location link | text, up to 500 characters |
| `gravity_rrm` | Dam wall of gravity RRM masonry: Yes / No | 0 or 1 |
| `k_value` | Constant for the hydraulic gradient (K) | 0 to 1,000,000 |
| `clear_length_m` | Site clearance: length | 0 to 1,000,000 |
| `clear_width_m` | Site clearance: width | 0 to 1,000,000 |
| `head_length_m` | Length of head wall (L) | 0 to 1,000,000 |
| `dam_height_m` | Height of Head wall, Adopted (H) | 0 to 1,000,000 |
| `top_width_adopted_m` | Top width, Adopted | 0 to 1,000,000 |
| `bottom_width_adopted_m` | Bottom width, Adopted | 0 to 1,000,000 |
| `foundation_depth_adopted_m` | Average foundation depth, Adopted | 0 to 1,000,000 |
| `us_apron_length_adopted_m` | Up stream apron: length, Adopted | 0 to 1,000,000 |
| `us_apron_thickness_adopted_m` | Up stream apron: thickness, Adopted | 0 to 1,000,000 |
| `us_apron_width_m` | Up stream apron: width | 0 to 1,000,000 |
| `ds_apron_length_adopted_m` | Down stream apron: length, Adopted | 0 to 1,000,000 |
| `ds_apron_thickness_adopted_m` | Down stream apron: thickness, Adopted | 0 to 1,000,000 |
| `baffle_height_m` | Baffle wall: height above ground | 0 to 1,000,000 |
| `baffle_thickness_m` | Baffle wall: thickness | 0 to 1,000,000 |
| `baffle_depth_m` | Baffle wall: depth of foundation | 0 to 1,000,000 |
| `wing_angle_degree` | Wing wall: angle with the axis of the dam (degrees) | 0 to 80 |
| `wing_extension_m` | Wing wall: extension beyond the baffle wall | 0 to 1,000,000 |
| `wing_height_adopted_m` | Wing wall: height above ground at the bank, Adopted | 0 to 1,000,000 |
| `wing_ds_end_height_m` | Wing wall: height at the D/S end | 0 to 1,000,000 |
| `wing_us_end_height_m` | Wing wall: height at the U/S end | 0 to 1,000,000 |
| `wing_top_width_m` | Wing wall: top width | 0 to 1,000,000 |
| `wing_bottom_width_m` | Wing wall: bottom width | 0 to 1,000,000 |
| `wing_depth_m` | Wing wall: depth of foundation | 0 to 1,000,000 |
| `key_length_left_m` | Key wall: length (left) | 0 to 1,000,000 |
| `key_length_right_m` | Key wall: length (right) | 0 to 1,000,000 |
| `key_top_width_m` | Key wall: top width | 0 to 1,000,000 |
| `key_bottom_width_m` | Key wall: bottom width | 0 to 1,000,000 |
| `key_height_m` | Key wall: height above ground level | 0 to 1,000,000 |
| `key_depth_m` | Key wall: depth of foundation | 0 to 1,000,000 |
| `work_head_m` | Working space: head wall | 0 to 1,000,000 |
| `work_key_m` | Working space: key wall | 0 to 1,000,000 |
| `work_wing_m` | Working space: wing wall | 0 to 1,000,000 |
| `work_baffle_m` | Working space: baffle wall | 0 to 1,000,000 |
| `nala_left_length_m` | Left side: length | 0 to 1,000,000 |
| `nala_left_width_m` | Left side: width | 0 to 1,000,000 |
| `nala_left_depth_m` | Left side: depth | 0 to 1,000,000 |
| `nala_right_length_m` | Right side: length | 0 to 1,000,000 |
| `nala_right_width_m` | Right side: width | 0 to 1,000,000 |
| `nala_right_depth_m` | Right side: depth | 0 to 1,000,000 |
| `gate_height_m` | Gate opening: height | 0 to 1,000,000 |
| `gate_count` | Number of gate openings | whole number 0 to 1,000 |
| `shutter_count` | Number of shutters | whole number 0 to 1,000 |
| `end_piers` | Number of end piers | whole number 0 to 1,000 |
| `gate_width_m` | Gate opening: width | 0 to 1,000,000 |
| `middle_pier_length_m` | Length of each middle pier | 0 to 1,000,000 |
| `left_end_pier_m` | Length of left end pier | 0 to 1,000,000 |
| `shutter_angles` | Number of angles in a shutter | whole number 0 to 1,000 |
| `bm_bs` | Bench mark back sight | 0 to 1,000,000 |
| `bm_rl` | Bench mark RL | 0 to 100,000 |
| `labour_pct` | Excavation by labour | 0 to 100 |
| `soft_pct` | Loose or soft soil | 0 to 100 |
| `hard_pct` | Dense or hard soil | 0 to 100 |
| `murrum_pct` | Hard moorum | 0 to 100 |
| `rock_pct` | Disintegrated or soft rock | 0 to 100 |
| `gl_pcc136_pct` | Up to ground level: PCC 1:3:6 | 0 to 100 |
| `gl_pcc124_pct` | Up to ground level: PCC 1:2:4 | 0 to 100 |
| `gl_rrm14_pct` | Up to ground level: RRM in cement mortar 1:4 | 0 to 100 |
| `gl_rrm15_pct` | Up to ground level: RRM in cement mortar 1:5 | 0 to 100 |
| `su_pcc136_pct` | Super structure: PCC 1:3:6 | 0 to 100 |
| `su_pcc124_pct` | Super structure: PCC 1:2:4 | 0 to 100 |
| `su_rrm14_pct` | Super structure: RRM in cement mortar 1:4 | 0 to 100 |
| `su_rrm15_pct` | Super structure: RRM in cement mortar 1:5 | 0 to 100 |
| `plaster14_pct` | Plastering: cement mortar 1:4 | 0 to 100 |
| `plaster15_pct` | Plastering: cement mortar 1:5 | 0 to 100 |
| `pointing_pct` | Raised and cut pointing | 0 to 1,000,000 |
| `agg40_km` | 40 mm aggregate transportation lead (km) | 0 to 1,000,000 |
| `agg40_pct` | 40 mm aggregate transportation required (%) | 0 to 100 |
| `agg40_task_id` | 40 mm aggregate transportation task | a task of the chosen SOR |
| `agg20_km` | 20 mm aggregate transportation lead (km) | 0 to 1,000,000 |
| `agg20_pct` | 20 mm aggregate transportation required (%) | 0 to 100 |
| `agg20_task_id` | 20 mm aggregate transportation task | a task of the chosen SOR |
| `sand_km` | Coarse sand transportation lead (km) | 0 to 1,000,000 |
| `sand_pct` | Coarse sand transportation required (%) | 0 to 100 |
| `sand_task_id` | Coarse sand transportation task | a task of the chosen SOR |
| `cement_km` | Cement transportation lead (km) | 0 to 1,000,000 |
| `cement_pct` | Cement transportation required (%) | 0 to 100 |
| `cement_task_id` | Cement transportation task | a task of the chosen SOR |
| `exc_km` | Excavated material transportation lead (km) | 0 to 1,000,000 |
| `exc_pct` | Excavated material transportation required (%) | 0 to 100 |
| `exc_task_id` | Excavated material transportation task | a task of the chosen SOR |
| `water_cum` | Water (cum) | 0 to 1,000,000 |

The five task columns are real links to `watershed_sor_tasks`. View:
`view_estimate_stop_dam` (shows the five task numbers).

### estimate_naala_training (209)

One row per estimate. A box left empty in a draft is stored as empty (NULL), never as 0. Site clearance, excavation and all quantities are worked out on the screen, not stored. Excavation by machine (100 - Labour) and hard rock requiring blasting (the rest up to 100) are calculated, not stored. The table refuses: soft + hard + murrum + disintegrated rock above 100. There is no Drawing and the Participant Length is not used.

| Column | Input Sheet box | Allowed |
|---|---|---|
| `catchment_ha` | Catchment area (ha), information only | 0 to 1,000,000 |
| `nala_slope_pct` | Slope of the nala bed (%), information only | 0 to 100 |
| `google_link` | Google location link, information only | up to 500 characters |
| `left_length_m` | Length of treatment, left side (m) | 0 to 100,000 |
| `left_width_m` | Width of treatment, left side (m) | 0 to 1,000 |
| `left_depth_m` | Average depth of treatment, left side (m) | 0 to 100 |
| `right_length_m` | Length of treatment, right side (m) | 0 to 100,000 |
| `right_width_m` | Width of treatment, right side (m) | 0 to 1,000 |
| `right_depth_m` | Average depth of treatment, right side (m) | 0 to 100 |
| `labour_pct` | Excavation by Labour (%) | 0 to 100 |
| `soft_pct` | Labour: loose or soft soil (%) | 0 to 100 |
| `hard_pct` | Labour: dense or hard soil (%) | 0 to 100 |
| `murrum_pct` | Labour: hard moorum (%) | 0 to 100 |
| `rock_pct` | Labour: disintegrated or soft rock (%) | 0 to 100 |
| `lead_km` | Lead, distance of transportation of excavated material (km) | 0 to 1,000 |
| `transport_pct` | Transportation of excavated material required (%), default 0 | 0 to 100 |
| `transport_task_id` | Transportation task | a task of the chosen SOR |

The task column is a real link to `watershed_sor_tasks`. View: `view_estimate_naala_training` (shows the task number too).

### estimate_level_rows (101, 105)

The Level Book (cross section of the nala): one row per point, kept in order
by `row_no` (1, 2, 3 ...; at most 100). Primary key (`estimate_id`,
`row_no`). Same filter columns as the other tables; deleting the estimate
deletes its rows. The bench mark is not a row: it is in `estimate_earthen_dam`
or `estimate_stop_dam` (`bm_bs`, `bm_rl`). A draft may keep a box of a row empty. The server (not the
table) checks that the chainage grows from row to row.

| Column | Input Sheet box | Allowed |
|---|---|---|
| `row_no` | Order of the row | 1 to 100 |
| `chainage_m` | Chainage (m) | 0 to 100,000 |
| `bs_m` | BS | 0 to 100,000 |
| `is_m` | IS | 0 to 100,000 |
| `fs_m` | FS | 0 to 100,000 |

View: `view_estimate_level_rows`.

## Rules for new tables

- Ordinary decimals: `NUMERIC(14, 4)` with a CHECK for the allowed range.
- Latitude and longitude: `NUMERIC(11, 8)`.
- One technical table per structure, named `estimate_<structure>`, with the
  five filter columns first, a primary key on `estimate_id`, and the composite
  foreign key to `watershed_estimates` with `ON UPDATE CASCADE` and
  `ON DELETE CASCADE`.
- One view `view_estimate_<structure>` per table.
- Update this file and the structure list above in the same change.

## Moving another structure to its own tables

1. Write a migration (next number): the technical table and its view (use
   migration 019 as the pattern). If real estimates of that structure
   already exist, also add an `INSERT ... SELECT` that copies their JSON
   values into the new tables and then clears the JSON (019 did not need
   this because the earlier estimates were test data).
2. In `estimates.cjs`, give the structure's entry in `ESTIMATE_TYPES` a
   `table` and a `columns` list (see structure 211).
3. Split the structure's Input Sheet into sub-tabs (see `README.md`, "The
   Input Sheet sub-tabs"): copy the Diversion Drain files as the pattern,
   and show Participants as a sub-tab inside it (in `EstimatesWorkspace.tsx`
   the structure is then left out of the separate Participants box).
4. Test: create, change and open an estimate of that structure; check the
   Excel and print pages.

## Backup

The database lives on the computer that runs PostgreSQL. GitHub does not hold
it. Before any migration, and regularly, take a backup. On Windows, in
PowerShell (use the host, port, database and user from `server/.env`; it asks
for the password):

```
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -h localhost -p 5432 -U <user> -d <database> -F c -f "C:\sps-backups\sps_mis_2026-12-19.backup"
```

Create the folder `C:\sps-backups` first. Keep the backup files outside the
project folder and out of Git (they contain real data).

To restore into an empty database, use `pg_restore` with the same options.
