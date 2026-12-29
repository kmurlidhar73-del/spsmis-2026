const express = require('express')

// =====================================================================
// Saved Watershed Estimates (route: /api/watershed/estimates)
//
// Supported structures: 101 Earthen Dam, 103 Farm Pond, 105 Stop Dam,
// 201 Contour Trench, 202 Contour Bund, 203 Farm Bunding,
// 204 Boulder Check, 205 Gabion, 209 Naala Training, 210 Diversion Drain,
// 211 Stone Farm Bunding.
//
// Staff fill in the Input Sheet only. This route saves those values as a
// DRAFT and loads them again. Only a draft can be changed. Basic Detail,
// Quantity Sheet, Abstract and Drawing are generated from the saved inputs.
//
// WHERE THE DATA IS SAVED (see docs/database.md)
//   - Common details of every estimate: table watershed_estimates.
//   - Structures that already have their own tables (type.table below,
//     today 211 Stone Farm Bunding, 210 Diversion Drain, 202 Contour Bund, 203 Farm
//     Bunding, 201 Contour Trench, 204 Boulder Check, 205 Gabion, 103 Farm Pond, 101 Earthen Dam, 105 Stop Dam and 209 Naala Training): technical inputs in
//     estimate_<structure> and participants in estimate_participants.
//   - Every other structure still keeps its inputs, with its
//     participants, in the JSON column watershed_estimates.inputs until
//     it is moved to its own tables.
//   The screens do not notice the difference: this file always returns
//   the same record shape.
//
// SECTIONS
//   1. Small helpers
//   2. Input Sheet number lists, one per structure
//   3. ESTIMATE_TYPES: what each structure saves
//   4. Checking what the Input Sheet sends
//   5. Checks against other tables
//   6. Saving into the structure's own tables
//   7. Loading (the SQL that reads an estimate)
//   8. Routes: list, open, create, change
// =====================================================================
module.exports = function createEstimateRouter(pool) {
  const router = express.Router()
  const maxId = 9223372036854775807n

  // ===== Section 1: small helpers =====================================

  function validId(value) {
    return (
      typeof value === 'string' &&
      /^[1-9]\d*$/.test(value) &&
      BigInt(value) <= maxId
    )
  }

  function text(value) {
    return typeof value === 'string' ? value.trim() : ''
  }

  // Id fields arrive as text; an empty value means "not chosen".
  function optionalId(value) {
    if (value === undefined || value === null || value === '') return null
    return String(value)
  }

  // ===== Section 2: Input Sheet number lists ==========================

  // ---- Input Sheet numbers of a Farm Bunding -------------------------
  // [key, label, maximum, whole number only?]  (minimum is always 0)
  const FARM_BUNDING_NUMBERS = [
    ['areaHa', 'Gross area (ha)', 1000000],
    ['topWidth', 'Top width of bund (m)', 100],
    ['usSlope', 'Upstream slope', 100],
    ['dsSlope', 'Downstream slope', 100],
    ['height', 'Height of bund (m)', 100],
    ['totalLength', 'Total length of bund (m)', 10000000],
    ['labourPct', 'Excavation by labour (%)', 100],
    ['softPct', 'Soft soil (%)', 100],
    ['hardPct', 'Hard soil (%)', 100],
    ['murrumPct', 'Murrum (%)', 100],
    ['outletNumber', 'Number of stone outlets', 100000, true],
    ['outletLength', 'Length of outlet (m)', 1000],
    ['outletTopWidth', 'Top width of outlet (m)', 1000],
    ['outletBottomWidth', 'Bottom width of outlet (m)', 1000],
    ['outletHeight', 'Height of outlet (m)', 1000],
    ['leadKm', 'Lead (km)', 1000],
    ['transportPct', 'Transportation required (%)', 100],
  ]

  // Contour Bund: the Farm Bunding numbers plus Average slope of field.
  const CONTOUR_BUND_NUMBERS = [
    ...FARM_BUNDING_NUMBERS,
    ['averageSlopePct', 'Average slope of field (%)', 100],
  ]

  // ---- Input Sheet numbers of a Diversion Drain ----------------------
  const DIVERSION_DRAIN_NUMBERS = [
    ['areaHa', 'Gross area (ha)', 1000000],
    ['depth', 'Depth of diversion drain (m)', 100],
    ['topWidth', 'Top width of diversion drain (m)', 100],
    ['bottomWidth', 'Bottom width of diversion drain (m)', 100],
    ['totalLength', 'Total length of diversion drain (m)', 10000000],
    ['labourPct', 'Excavation by labour (%)', 100],
    ['softPct', 'Soft soil (%)', 100],
    ['hardPct', 'Hard soil (%)', 100],
    ['murrumPct', 'Murrum (%)', 100],
  ]

  // ---- Input Sheet numbers of a Stone Farm Bunding -------------------
  const STONE_FARM_BUNDING_NUMBERS = [
    ['areaHa', 'Gross area (ha)', 1000000],
    ['topWidth', 'Top width of bund (m)', 100],
    ['usSlope', 'Upstream slope', 100],
    ['dsSlope', 'Downstream slope', 100],
    ['height', 'Height of bund (m)', 100],
    ['totalLength', 'Total length of bund (m)', 10000000],
  ]

  // ---- Input Sheet numbers of a Contour Trench -----------------------
  const CONTOUR_TRENCH_NUMBERS = [
    ['areaHa', 'Gross area (ha)', 1000000],
    ['netAreaHa', 'Net area (ha)', 1000000],
    ['slopePct', 'Average slope (%)', 100],
    ['topWidth', 'Top width of trench (m)', 100],
    ['bottomWidth', 'Bottom width of trench (m)', 100],
    ['depth', 'Depth of trench (m)', 100],
    ['avgLength', 'Average length of trench (m)', 100000],
    ['trenchesPerHa', 'Number of trenches per ha', 100000],
    ['softPct', 'Soft soil (%)', 100],
    ['hardPct', 'Hard soil (%)', 100],
    ['murrumPct', 'Murrum (%)', 100],
  ]

  // ---- Input Sheet numbers of a Boulder Check ------------------------
  // (the Measurement Sheet readings are checked separately, below)
  const BOULDER_CHECK_NUMBERS = [
    ['areaHa', 'Gross area (ha)', 1000000],
    ['topWidth', 'Top width of Boulder Check (m)', 100],
    ['usSlope', 'Upstream slope', 100],
    ['dsSlope', 'Downstream slope', 100],
    ['foundationDepth', 'Depth of foundation trench (m)', 100],
    ['foundationWidth', 'Width of foundation trench (m)', 100],
    ['numberOfChecks', 'Number of Boulder Checks', 100000, true],
    ['softPct', 'Soft soil (%)', 100],
    ['hardPct', 'Hard soil (%)', 100],
    ['murrumPct', 'Murrum (%)', 100],
    ['leadKm', 'Lead (km)', 1000],
    ['transportPct', 'Transportation required (%)', 100],
  ]

  // ---- Input Sheet numbers of a Gabion --------------------------------
  const GABION_NUMBERS = [
    ['catchmentHa', 'Catchment area (ha)', 1000000],
    ['dickensC', "Dicken's coefficient (C)", 1000],
    ['nalaSlopePct', 'Slope of the nala bed (%)', 100],
    ['boxLength', 'Length of box (m)', 100],
    ['boxWidth', 'Width of box (m)', 100],
    ['boxHeight', 'Height of box (m)', 100],
    ['meshWidth', 'Width of GI wire mesh (m)', 100],
    ['meshGauge', 'Gauge of GI wire mesh', 1000],
    ['foundationDepth', 'Depth of foundation (m)', 100],
    ['headLength', 'Length of head wall (m)', 10000],
    ['headSteps', 'Number of steps in head wall', 50, true],
    ['sideLength', 'Length of side wall (m)', 10000],
    ['keyLengthLeft', 'Length of left key wall (m)', 10000],
    ['keyLengthRight', 'Length of right key wall (m)', 10000],
    ['keyAcross', 'Boxes across in key wall', 50, true],
    ['apronLength', 'Length of apron (m)', 10000],
    ['apronWidth', 'Width of apron (m)', 10000],
    ['labourPct', 'Excavation by labour (%)', 100],
    ['softPct', 'Soft soil (%)', 100],
    ['hardPct', 'Hard soil (%)', 100],
    ['murrumPct', 'Murrum (%)', 100],
    ['rockPct', 'Disintegrated rock (%)', 100],
    ['leadKm', 'Lead (km)', 1000],
    ['transportPct', 'Transportation required (%)', 100],
  ]

  // ---- Input Sheet numbers of a Naala Training ------------------------
  const NAALA_TRAINING_NUMBERS = [
    ['catchmentHa', 'Catchment area (ha)', 1000000],
    ['nalaSlopePct', 'Slope of the nala bed (%)', 100],
    ['leftLength', 'Length of treatment, left side (m)', 100000],
    ['leftWidth', 'Width of treatment, left side (m)', 1000],
    ['leftDepth', 'Average depth of treatment, left side (m)', 100],
    ['rightLength', 'Length of treatment, right side (m)', 100000],
    ['rightWidth', 'Width of treatment, right side (m)', 1000],
    ['rightDepth', 'Average depth of treatment, right side (m)', 100],
    ['labourPct', 'Excavation by labour (%)', 100],
    ['softPct', 'Soft soil (%)', 100],
    ['hardPct', 'Hard soil (%)', 100],
    ['murrumPct', 'Murrum (%)', 100],
    ['rockPct', 'Disintegrated rock (%)', 100],
    ['leadKm', 'Lead (km)', 1000],
    ['transportPct', 'Transportation required (%)', 100],
  ]

  // ---- Input Sheet numbers of a Farm Pond -----------------------------
  const FARM_POND_NUMBERS = [
    ['catchmentHa', 'Catchment area (ha)', 1000000],
    ['dickensC', "Dicken's coefficient (C)", 1000],
    ['flowHeight', 'Height of flow over weir (m)', 100],
    ['topLength', 'Top length of pond (m)', 10000],
    ['topWidth', 'Top width of pond (m)', 10000],
    ['depth', 'Depth of pond (m)', 5],
    ['sideSlope', 'Side slope', 100],
    ['deduction', 'Deduction quantity due to undulation (cum)', 10000000],
    ['labourPct', 'Excavation by labour (%)', 100],
    ['softPct', 'Soft soil (%)', 100],
    ['hardPct', 'Hard soil (%)', 100],
    ['murrumPct', 'Murrum (%)', 100],
    ['rockPct', 'Disintegrated rock (%)', 100],
    ['bundLength', 'Length of bund (m)', 100000],
    ['dressingWidth', 'Bund dressing width (m)', 1000],
    ['dressingThickness', 'Dressing thickness (m)', 100],
    ['soilTransportPct', 'Soil transportation required (%)', 100],
    ['soilLeadKm', 'Soil transportation lead (km)', 1000],
    ['lift1Pct', 'Lift 1.5 to 3 m (%)', 100],
    ['lift2Pct', 'Lift 3 to 4.5 m (%)', 100],
    ['inletLength', 'Length of inlet (m)', 1000],
    ['inletWidth', 'Width of inlet (m)', 1000],
    ['inletDepth', 'Depth of inlet (m)', 100],
    ['outletWidth', 'Width of outlet (m)', 1000],
    ['outletDepth', 'Depth of outlet (m)', 100],
    ['pitchLength', 'Length of stone pitching (m)', 100000],
    ['pitchHeight', 'Height of stone pitching (m)', 1000],
    ['pitchThickness', 'Thickness of stone pitching (m)', 100],
    ['leadKm', 'Stone transportation lead (km)', 1000],
    ['transportPct', 'Stone transportation required (%)', 100],
    // Information only (migration 059): shown in Structure Entry.
    ['submergenceHa', 'Submergence area (ha)', 1000000],
    ['storageCum', 'Storage capacity (cum)', 1000000000],
    ['wells', 'Number of wells', 100000, true],
    ['borewells', 'Number of borewells', 100000, true],
    ['bundTopWidth', 'Top width of bund (m)', 1000],
    ['bundHeight', 'Height of bund (m)', 100],
    ['bundUsSlope', 'Upstream (US) side slope of bund', 100],
    ['bundDsSlope', 'Downstream (DS) side slope of bund', 100],
    ['freeBoard', 'Free board (m)', 100],
    ['maxFloodLevel', 'Maximum flood level (m)', 100000],
    ['fullReservoirLevel', 'Full reservoir level (m)', 100000],
    ['coreWallWidth', 'Core wall width (m)', 1000],
    ['cutoffDepth', 'Depth of cut-off trench (m)', 100],
  ]

  // ---- Input Sheet numbers of an Earthen Dam --------------------------
  // The Level book rows are saved separately (hasReadings). Yes / No and
  // FRL / MFL choices are saved as 1 or 0.
  const EARTHEN_DAM_NUMBERS = [
    ['catchmentHa', 'Catchment area (ha)', 1000000],
    ['dickensC', "Dicken's coefficient (C)", 1000],
    ['freeboard', 'Freeboard (m)', 100],
    ['settlementPct', 'Settlement allowance (%)', 100],
    ['flowDepth', 'Depth of flow over weir (m)', 100],
    ['exitWidthAdopted', 'Adopted width of exit weir (m)', 10000],
    ['exitLength', 'Length of exit weir (m)', 10000],
    ['exitDepth', 'Average depth of exit weir (m)', 100],
    ['exitSoftPct', 'Exit weir: soft soil (%)', 100],
    ['exitHardPct', 'Exit weir: hard soil (%)', 100],
    ['exitMurrumPct', 'Exit weir: murrum (%)', 100],
    ['exitCost', 'Cement exit cost (Rs)', 1000000000],
    ['bmBs', 'Bench mark back sight (m)', 1000],
    ['bmRl', 'Bench mark RL (m)', 100000],
    ['topWidthAdopted', 'Adopted top width of dam (m)', 1000],
    ['usSlope', 'Upstream slope', 100],
    ['dsSlope', 'Downstream slope', 100],
    ['embSoftPct', 'Embankment: soft soil (%)', 100],
    ['embHardPct', 'Embankment: hard soil (%)', 100],
    ['embMurrumPct', 'Embankment: murrum (%)', 100],
    ['leadPct', 'Extra lead required (%)', 100],
    ['leadKm', 'Extra lead distance (km)', 1000],
    ['lift1Pct', 'Lift 1.5 to 3 m (%)', 100],
    ['lift2Pct', 'Lift 3 to 4.5 m (%)', 100],
    ['lift3Pct', 'Lift 4.5 to 6 m (%)', 100],
    ['lift4Pct', 'Lift 6 to 7.5 m (%)', 100],
    ['waterAdopted', 'Adopted water for compaction (cum per cum)', 1000],
    ['strippingDepth', 'Depth of stripping (m)', 100],
    ['trenchBottomWidth', 'Bottom width of puddle trench (m)', 1000],
    ['trenchTopWidth', 'Top width of puddle trench (m)', 1000],
    ['trenchDepthPctAdopted', 'Adopted depth of puddle trench (%)', 1000],
    ['trenchSoftPct', 'Puddle trench: soft soil (%)', 100],
    ['trenchHardPct', 'Puddle trench: hard soil (%)', 100],
    ['trenchMurrumPct', 'Puddle trench: murrum (%)', 100],
    ['clayPct', 'Clay transportation required (%)', 100],
    ['clayKm', 'Clay transportation lead (km)', 1000],
    ['puddleWater', 'Water for puddle filling (cum per cum)', 1000],
    ['coreYes', 'Core wall provided (1 = Yes, 0 = No)', 1, true],
    ['coreTop', 'Core wall up to (0 = FRL, 1 = MFL)', 1, true],
    ['coreTopWidth', 'Top width of core wall (m)', 1000],
    ['coreUsSlope', 'Upstream slope of core wall', 100],
    ['coreDsSlope', 'Downstream slope of core wall', 100],
    ['pitchYes', 'Stone pitching provided (1 = Yes, 0 = No)', 1, true],
    ['pitchTop', 'Stone pitching up to (0 = FRL, 1 = MFL)', 1, true],
    ['pitchThickness', 'Thickness of stone pitching (m)', 100],
    ['stoneKm', 'Stone transportation lead (km)', 1000],
    ['stonePct', 'Stone transportation required (%)', 100],
    ['grassYes', 'Grass turfing provided (1 = Yes, 0 = No)', 1, true],
    ['seedKg', 'Quantity of grass seed (kg)', 1000000],
    ['rockToeYes', 'Rock toe provided (1 = Yes, 0 = No)', 1, true],
    // Information only (migration 059): shown in Structure Entry.
    ['submergenceHa', 'Submergence area (ha)', 1000000],
    ['storageCum', 'Storage capacity (cum)', 1000000000],
    ['wells', 'Number of wells', 100000, true],
    ['borewells', 'Number of borewells', 100000, true],
  ]

  // ---- Input Sheet numbers of a Stop Dam ------------------------------
  // The Level book rows are saved separately (hasLevelBook).
  const STOP_DAM_NUMBERS = [
    ['catchmentHa', 'Stop Dam: catchment ha', 1000000],
    ['dickensC', 'Stop Dam: dickens c', 1000000],
    ['nalaSlopePct', 'Stop Dam: nala slope pct', 100],
    ['submergenceHa', 'Stop Dam: submergence ha', 100],
    ['commandHa', 'Stop Dam: command ha', 1000000],
    ['wells', 'Stop Dam: wells', 1000, true],
    ['tubewells', 'Stop Dam: tubewells', 1000, true],
    ['gravityRrm', 'Stop Dam: gravity rrm', 1, true],
    ['kValue', 'Stop Dam: k value', 1000000],
    ['clearLength', 'Stop Dam: clear length', 1000000],
    ['clearWidth', 'Stop Dam: clear width', 1000000],
    ['headLength', 'Stop Dam: head length', 1000000],
    ['damHeight', 'Stop Dam: dam height', 1000000],
    ['topWidthAdopted', 'Stop Dam: top width adopted', 1000000],
    ['bottomWidthAdopted', 'Stop Dam: bottom width adopted', 1000000],
    ['foundationDepthAdopted', 'Stop Dam: foundation depth adopted', 1000000],
    ['usApronLengthAdopted', 'Stop Dam: us apron length adopted', 1000000],
    ['usApronThicknessAdopted', 'Stop Dam: us apron thickness adopted', 1000000],
    ['usApronWidth', 'Stop Dam: us apron width', 1000000],
    ['dsApronLengthAdopted', 'Stop Dam: ds apron length adopted', 1000000],
    ['dsApronThicknessAdopted', 'Stop Dam: ds apron thickness adopted', 1000000],
    ['baffleHeight', 'Stop Dam: baffle height', 1000000],
    ['baffleThickness', 'Stop Dam: baffle thickness', 1000000],
    ['baffleDepth', 'Stop Dam: baffle depth', 1000000],
    ['wingAngle', 'Stop Dam: wing angle', 80],
    ['wingExtension', 'Stop Dam: wing extension', 1000000],
    ['wingHeightAdopted', 'Stop Dam: wing height adopted', 1000000],
    ['wingDsEndHeight', 'Stop Dam: wing ds end height', 1000000],
    ['wingUsEndHeight', 'Stop Dam: wing us end height', 1000000],
    ['wingTopWidth', 'Stop Dam: wing top width', 1000000],
    ['wingBottomWidth', 'Stop Dam: wing bottom width', 1000000],
    ['wingDepth', 'Stop Dam: wing depth', 1000000],
    ['keyLengthLeft', 'Stop Dam: key length left', 1000000],
    ['keyLengthRight', 'Stop Dam: key length right', 1000000],
    ['keyTopWidth', 'Stop Dam: key top width', 1000000],
    ['keyBottomWidth', 'Stop Dam: key bottom width', 1000000],
    ['keyHeight', 'Stop Dam: key height', 1000000],
    ['keyDepth', 'Stop Dam: key depth', 1000000],
    ['workHead', 'Stop Dam: work head', 1000000],
    ['workKey', 'Stop Dam: work key', 1000000],
    ['workWing', 'Stop Dam: work wing', 1000000],
    ['workBaffle', 'Stop Dam: work baffle', 1000000],
    ['nalaLeftLength', 'Stop Dam: nala left length', 1000000],
    ['nalaLeftWidth', 'Stop Dam: nala left width', 1000000],
    ['nalaLeftDepth', 'Stop Dam: nala left depth', 1000000],
    ['nalaRightLength', 'Stop Dam: nala right length', 1000000],
    ['nalaRightWidth', 'Stop Dam: nala right width', 1000000],
    ['nalaRightDepth', 'Stop Dam: nala right depth', 1000000],
    ['gateHeight', 'Stop Dam: gate height', 1000000],
    ['gateCount', 'Stop Dam: gate count', 1000, true],
    ['shutterCount', 'Stop Dam: shutter count', 1000, true],
    ['endPiers', 'Stop Dam: end piers', 1000, true],
    ['gateWidth', 'Stop Dam: gate width', 1000000],
    ['middlePierLength', 'Stop Dam: middle pier length', 1000000],
    ['leftEndPier', 'Stop Dam: left end pier', 1000000],
    ['shutterAngles', 'Stop Dam: shutter angles', 1000, true],
    ['bmBs', 'Stop Dam: bm bs', 1000000],
    ['bmRl', 'Stop Dam: bm rl', 100000],
    ['labourPct', 'Stop Dam: labour pct', 100],
    ['softPct', 'Stop Dam: soft pct', 100],
    ['hardPct', 'Stop Dam: hard pct', 100],
    ['murrumPct', 'Stop Dam: murrum pct', 100],
    ['rockPct', 'Stop Dam: rock pct', 100],
    ['glPcc136', 'Stop Dam: gl pcc136', 100],
    ['glPcc124', 'Stop Dam: gl pcc124', 100],
    ['glRrm14', 'Stop Dam: gl rrm14', 100],
    ['glRrm15', 'Stop Dam: gl rrm15', 100],
    ['suPcc136', 'Stop Dam: su pcc136', 100],
    ['suPcc124', 'Stop Dam: su pcc124', 100],
    ['suRrm14', 'Stop Dam: su rrm14', 100],
    ['suRrm15', 'Stop Dam: su rrm15', 100],
    ['plaster14', 'Stop Dam: plaster14', 100],
    ['plaster15', 'Stop Dam: plaster15', 100],
    ['pointing', 'Stop Dam: pointing', 1000000],
    ['agg40Km', 'Stop Dam: agg40 km', 1000000],
    ['agg40Pct', 'Stop Dam: agg40 pct', 100],
    ['agg20Km', 'Stop Dam: agg20 km', 1000000],
    ['agg20Pct', 'Stop Dam: agg20 pct', 100],
    ['sandKm', 'Stop Dam: sand km', 1000000],
    ['sandPct', 'Stop Dam: sand pct', 100],
    ['cementKm', 'Stop Dam: cement km', 1000000],
    ['cementPct', 'Stop Dam: cement pct', 100],
    ['excKm', 'Stop Dam: exc km', 1000000],
    ['excPct', 'Stop Dam: exc pct', 100],
    ['waterCum', 'Stop Dam: water cum', 1000000],
    // Information only (migration 059): shown in Structure Entry.
    ['topBundLevel', 'Top bund level (m)', 100000],
    ['freeBoard', 'Free board (m)', 100],
    ['maxFloodLevel', 'Maximum flood level (m)', 100000],
    ['fullReservoirLevel', 'Full reservoir level (m)', 100000],
  ]

  // ===== Section 3: ESTIMATE_TYPES ====================================
  // table / columns: the structure is saved in its own table (see
  // Section 6). Without them its inputs are kept in the JSON column.
  // hasTransport: the Input Sheet has a Transportation task to save.
  // hasSoilTransport: it also has a second (soil) Transportation task.
  // hasReadings: the Input Sheet has a Measurement Sheet (Boulder Check).
  // check: extra rules on the typed numbers. Returns an error text or null.
  const ESTIMATE_TYPES = {
    // Simple structures (no calculation sheets): the Estimated Amount typed
    // by the person is saved as the Grand Total; no own table.
    206: {
      name: 'Plantation',
      numbers: [],
      simple: true,
    },
    207: {
      name: 'Grass Development',
      numbers: [],
      simple: true,
    },
    208: {
      name: 'Vegetables',
      numbers: [],
      simple: true,
    },
    102: {
      name: 'Underground Dyke',
      numbers: [],
      simple: true,
    },
    104: {
      name: 'Central Exit',
      numbers: [],
      simple: true,
    },
    212: {
      name: 'Doha',
      numbers: [],
      simple: true,
    },
    401: {
      name: 'Ground Water Management',
      numbers: [],
      simple: true,
    },
    402: {
      name: 'Irrigation Management',
      numbers: [],
      simple: true,
    },
    701: {
      name: 'Renovation',
      numbers: [],
      simple: true,
    },
    301: {
      name: 'Other Structure',
      numbers: [],
      simple: true,
    },
    101: {
      name: 'Earthen Dam',
      numbers: EARTHEN_DAM_NUMBERS,
      hasTransport: false,
      hasLevelBook: true,
      // Transportation tasks chosen on the Input Sheet (clay, extra lead of
      // the embankment, stone).
      extraTaskIds: [
        ['clayTaskId', 'Clay transportation task'],
        ['leadTaskId', 'Extra lead task'],
        ['stoneTaskId', 'Stone transportation task'],
      ],
      // Saved in its own tables (migration 027): the design in
      // estimate_earthen_dam and the Level Book rows in estimate_level_rows.
      // columns: [Input Sheet key, column of the table]. The three task
      // choices are links to watershed_sor_tasks.
      table: 'estimate_earthen_dam',
      levelRowsTable: 'estimate_level_rows',
      columns: [
        ['catchmentHa', 'catchment_ha'],
        ['dickensC', 'dickens_c'],
        ['freeboard', 'freeboard_m'],
        ['settlementPct', 'settlement_pct'],
        ['flowDepth', 'flow_depth_m'],
        ['exitWidthAdopted', 'exit_width_adopted_m'],
        ['exitLength', 'exit_length_m'],
        ['exitDepth', 'exit_depth_m'],
        ['exitSoftPct', 'exit_soft_pct'],
        ['exitHardPct', 'exit_hard_pct'],
        ['exitMurrumPct', 'exit_murrum_pct'],
        ['exitCost', 'exit_cost_rs'],
        ['bmBs', 'bm_bs'],
        ['bmRl', 'bm_rl'],
        ['topWidthAdopted', 'top_width_adopted_m'],
        ['usSlope', 'us_slope'],
        ['dsSlope', 'ds_slope'],
        ['embSoftPct', 'emb_soft_pct'],
        ['embHardPct', 'emb_hard_pct'],
        ['embMurrumPct', 'emb_murrum_pct'],
        ['leadPct', 'lead_pct'],
        ['leadKm', 'lead_km'],
        ['leadTaskId', 'lead_task_id'],
        ['lift1Pct', 'lift1_pct'],
        ['lift2Pct', 'lift2_pct'],
        ['lift3Pct', 'lift3_pct'],
        ['lift4Pct', 'lift4_pct'],
        ['waterAdopted', 'water_adopted'],
        ['strippingDepth', 'stripping_depth_m'],
        ['trenchBottomWidth', 'trench_bottom_width_m'],
        ['trenchTopWidth', 'trench_top_width_m'],
        ['trenchDepthPctAdopted', 'trench_depth_pct_adopted'],
        ['trenchSoftPct', 'trench_soft_pct'],
        ['trenchHardPct', 'trench_hard_pct'],
        ['trenchMurrumPct', 'trench_murrum_pct'],
        ['clayPct', 'clay_pct'],
        ['clayKm', 'clay_km'],
        ['clayTaskId', 'clay_task_id'],
        ['puddleWater', 'puddle_water'],
        ['coreYes', 'core_yes'],
        ['coreTop', 'core_top'],
        ['coreTopWidth', 'core_top_width_m'],
        ['coreUsSlope', 'core_us_slope'],
        ['coreDsSlope', 'core_ds_slope'],
        ['pitchYes', 'pitch_yes'],
        ['pitchTop', 'pitch_top'],
        ['pitchThickness', 'pitch_thickness_m'],
        ['stoneKm', 'stone_km'],
        ['stonePct', 'stone_pct'],
        ['stoneTaskId', 'stone_task_id'],
        ['grassYes', 'grass_yes'],
        ['seedKg', 'seed_kg'],
        ['rockToeYes', 'rock_toe_yes'],
        ['submergenceHa', 'submergence_ha'],
        ['storageCum', 'storage_cum'],
        ['wells', 'wells'],
        ['borewells', 'borewells'],
      ],
      check(inputs) {
        const sum = (...keys) =>
          keys.reduce((total, key) => total + Number(inputs[key] || 0), 0)

        if (sum('trenchSoftPct', 'trenchHardPct', 'trenchMurrumPct') > 100) {
          return 'Puddle trench: soft, hard and murrum together cannot be more than 100%.'
        }

        if (sum('embSoftPct', 'embHardPct', 'embMurrumPct') > 100) {
          return 'Embankment: soft, hard and murrum together cannot be more than 100%.'
        }

        if (sum('exitSoftPct', 'exitHardPct', 'exitMurrumPct') > 100) {
          return 'Exit weir: soft, hard and murrum together cannot be more than 100%.'
        }

        if (sum('lift1Pct', 'lift2Pct', 'lift3Pct', 'lift4Pct') > 100) {
          return 'The four lifts together cannot be more than 100%.'
        }

        return null
      },
    },
    105: {
      name: 'Stop Dam',
      numbers: STOP_DAM_NUMBERS,
      textKeys: ['googleLink'],
      hasTransport: false,
      hasLevelBook: true,
      // Transportation tasks chosen on the Input Sheet.
      extraTaskIds: [
        ['agg40TaskId', '40 mm aggregate transportation task'],
        ['agg20TaskId', '20 mm aggregate transportation task'],
        ['sandTaskId', 'Coarse sand transportation task'],
        ['cementTaskId', 'Cement transportation task'],
        ['excTaskId', 'Excavated material transportation task'],
      ],
      // Saved in its own tables (migration 028): the design in
      // estimate_stop_dam and the Level Book rows in estimate_level_rows.
      // columns: [Input Sheet key, column of the table, 'text' for a text
      // box]. The five task choices are links to watershed_sor_tasks.
      table: 'estimate_stop_dam',
      levelRowsTable: 'estimate_level_rows',
      columns: [
        ['catchmentHa', 'catchment_ha'],
        ['dickensC', 'dickens_c'],
        ['nalaSlopePct', 'nala_slope_pct'],
        ['submergenceHa', 'submergence_ha'],
        ['commandHa', 'command_ha'],
        ['wells', 'wells'],
        ['tubewells', 'tubewells'],
        ['googleLink', 'google_link', 'text'],
        ['gravityRrm', 'gravity_rrm'],
        ['kValue', 'k_value'],
        ['clearLength', 'clear_length_m'],
        ['clearWidth', 'clear_width_m'],
        ['headLength', 'head_length_m'],
        ['damHeight', 'dam_height_m'],
        ['topWidthAdopted', 'top_width_adopted_m'],
        ['bottomWidthAdopted', 'bottom_width_adopted_m'],
        ['foundationDepthAdopted', 'foundation_depth_adopted_m'],
        ['usApronLengthAdopted', 'us_apron_length_adopted_m'],
        ['usApronThicknessAdopted', 'us_apron_thickness_adopted_m'],
        ['usApronWidth', 'us_apron_width_m'],
        ['dsApronLengthAdopted', 'ds_apron_length_adopted_m'],
        ['dsApronThicknessAdopted', 'ds_apron_thickness_adopted_m'],
        ['baffleHeight', 'baffle_height_m'],
        ['baffleThickness', 'baffle_thickness_m'],
        ['baffleDepth', 'baffle_depth_m'],
        ['wingAngle', 'wing_angle_degree'],
        ['wingExtension', 'wing_extension_m'],
        ['wingHeightAdopted', 'wing_height_adopted_m'],
        ['wingDsEndHeight', 'wing_ds_end_height_m'],
        ['wingUsEndHeight', 'wing_us_end_height_m'],
        ['wingTopWidth', 'wing_top_width_m'],
        ['wingBottomWidth', 'wing_bottom_width_m'],
        ['wingDepth', 'wing_depth_m'],
        ['keyLengthLeft', 'key_length_left_m'],
        ['keyLengthRight', 'key_length_right_m'],
        ['keyTopWidth', 'key_top_width_m'],
        ['keyBottomWidth', 'key_bottom_width_m'],
        ['keyHeight', 'key_height_m'],
        ['keyDepth', 'key_depth_m'],
        ['workHead', 'work_head_m'],
        ['workKey', 'work_key_m'],
        ['workWing', 'work_wing_m'],
        ['workBaffle', 'work_baffle_m'],
        ['nalaLeftLength', 'nala_left_length_m'],
        ['nalaLeftWidth', 'nala_left_width_m'],
        ['nalaLeftDepth', 'nala_left_depth_m'],
        ['nalaRightLength', 'nala_right_length_m'],
        ['nalaRightWidth', 'nala_right_width_m'],
        ['nalaRightDepth', 'nala_right_depth_m'],
        ['gateHeight', 'gate_height_m'],
        ['gateCount', 'gate_count'],
        ['shutterCount', 'shutter_count'],
        ['endPiers', 'end_piers'],
        ['gateWidth', 'gate_width_m'],
        ['middlePierLength', 'middle_pier_length_m'],
        ['leftEndPier', 'left_end_pier_m'],
        ['shutterAngles', 'shutter_angles'],
        ['bmBs', 'bm_bs'],
        ['bmRl', 'bm_rl'],
        ['labourPct', 'labour_pct'],
        ['softPct', 'soft_pct'],
        ['hardPct', 'hard_pct'],
        ['murrumPct', 'murrum_pct'],
        ['rockPct', 'rock_pct'],
        ['glPcc136', 'gl_pcc136_pct'],
        ['glPcc124', 'gl_pcc124_pct'],
        ['glRrm14', 'gl_rrm14_pct'],
        ['glRrm15', 'gl_rrm15_pct'],
        ['suPcc136', 'su_pcc136_pct'],
        ['suPcc124', 'su_pcc124_pct'],
        ['suRrm14', 'su_rrm14_pct'],
        ['suRrm15', 'su_rrm15_pct'],
        ['plaster14', 'plaster14_pct'],
        ['plaster15', 'plaster15_pct'],
        ['pointing', 'pointing_pct'],
        ['agg40Km', 'agg40_km'],
        ['agg40Pct', 'agg40_pct'],
        ['agg40TaskId', 'agg40_task_id'],
        ['agg20Km', 'agg20_km'],
        ['agg20Pct', 'agg20_pct'],
        ['agg20TaskId', 'agg20_task_id'],
        ['sandKm', 'sand_km'],
        ['sandPct', 'sand_pct'],
        ['sandTaskId', 'sand_task_id'],
        ['cementKm', 'cement_km'],
        ['cementPct', 'cement_pct'],
        ['cementTaskId', 'cement_task_id'],
        ['excKm', 'exc_km'],
        ['excPct', 'exc_pct'],
        ['excTaskId', 'exc_task_id'],
        ['waterCum', 'water_cum'],
        ['topBundLevel', 'top_bund_level_m'],
        ['freeBoard', 'free_board_m'],
        ['maxFloodLevel', 'max_flood_level_m'],
        ['fullReservoirLevel', 'full_reservoir_level_m'],
      ],
      check(inputs) {
        const sum = (...keys) =>
          keys.reduce((total, key) => total + Number(inputs[key] || 0), 0)

        if (sum('softPct', 'hardPct', 'murrumPct', 'rockPct') > 100) {
          return 'Soft, hard, murrum and disintegrated rock together cannot be more than 100%.'
        }

        if (sum('glPcc136', 'glPcc124', 'glRrm14', 'glRrm15') > 100) {
          return 'Materials up to ground level together cannot be more than 100%.'
        }

        if (sum('suPcc136', 'suPcc124', 'suRrm14', 'suRrm15') > 100) {
          return 'Materials of the super structure together cannot be more than 100%.'
        }

        if (sum('plaster14', 'plaster15', 'pointing') > 100) {
          return 'Plastering and pointing together cannot be more than 100%.'
        }

        return null
      },
    },
    103: {
      name: 'Farm Pond',
      numbers: FARM_POND_NUMBERS,
      hasTransport: true,
      hasSoilTransport: true,
      // Saved in its own table (migration 026). columns: [Input Sheet key,
      // column of the table]. Both transportation tasks (soil and stone)
      // are links to watershed_sor_tasks.
      table: 'estimate_farm_pond',
      columns: [
        ['catchmentHa', 'catchment_ha'],
        ['dickensC', 'dickens_c'],
        ['flowHeight', 'flow_height_m'],
        ['topLength', 'top_length_m'],
        ['topWidth', 'top_width_m'],
        ['depth', 'depth_m'],
        ['sideSlope', 'side_slope'],
        ['deduction', 'deduction_cum'],
        ['labourPct', 'labour_pct'],
        ['softPct', 'soft_pct'],
        ['hardPct', 'hard_pct'],
        ['murrumPct', 'murrum_pct'],
        ['rockPct', 'rock_pct'],
        ['bundLength', 'bund_length_m'],
        ['dressingWidth', 'dressing_width_m'],
        ['dressingThickness', 'dressing_thickness_m'],
        ['soilTransportPct', 'soil_transport_pct'],
        ['soilLeadKm', 'soil_lead_km'],
        ['soilTransportTaskId', 'soil_transport_task_id'],
        ['lift1Pct', 'lift1_pct'],
        ['lift2Pct', 'lift2_pct'],
        ['inletLength', 'inlet_length_m'],
        ['inletWidth', 'inlet_width_m'],
        ['inletDepth', 'inlet_depth_m'],
        ['outletWidth', 'outlet_width_m'],
        ['outletDepth', 'outlet_depth_m'],
        ['pitchLength', 'pitch_length_m'],
        ['pitchHeight', 'pitch_height_m'],
        ['pitchThickness', 'pitch_thickness_m'],
        ['leadKm', 'lead_km'],
        ['transportPct', 'transport_pct'],
        ['transportTaskId', 'transport_task_id'],
        ['submergenceHa', 'submergence_ha'],
        ['storageCum', 'storage_cum'],
        ['wells', 'wells'],
        ['borewells', 'borewells'],
        ['bundTopWidth', 'bund_top_width_m'],
        ['bundHeight', 'bund_height_m'],
        ['bundUsSlope', 'us_slope'],
        ['bundDsSlope', 'ds_slope'],
        ['freeBoard', 'free_board_m'],
        ['maxFloodLevel', 'max_flood_level_m'],
        ['fullReservoirLevel', 'full_reservoir_level_m'],
        ['coreWallWidth', 'core_wall_width_m'],
        ['cutoffDepth', 'cutoff_depth_m'],
      ],
      check(inputs) {
        const soil =
          Number(inputs.softPct || 0) +
          Number(inputs.hardPct || 0) +
          Number(inputs.murrumPct || 0) +
          Number(inputs.rockPct || 0)

        if (soil > 100) {
          return 'Soft, hard, murrum and disintegrated rock together cannot be more than 100%.'
        }

        if (Number(inputs.lift1Pct || 0) + Number(inputs.lift2Pct || 0) > 100) {
          return 'Lift 1.5 to 3 m and Lift 3 to 4.5 m together cannot be more than 100%.'
        }

        return null
      },
    },
    201: {
      name: 'Contour Trench',
      numbers: CONTOUR_TRENCH_NUMBERS,
      hasTransport: false,
      // Saved in its own table (migration 023). columns: [Input Sheet key,
      // column of the table]. Same order as CONTOUR_TRENCH_NUMBERS.
      table: 'estimate_contour_trench',
      columns: [
        ['areaHa', 'area_ha'],
        ['netAreaHa', 'net_area_ha'],
        ['slopePct', 'slope_pct'],
        ['topWidth', 'top_width_m'],
        ['bottomWidth', 'bottom_width_m'],
        ['depth', 'depth_m'],
        ['avgLength', 'avg_length_m'],
        ['trenchesPerHa', 'trenches_per_ha'],
        ['softPct', 'soft_pct'],
        ['hardPct', 'hard_pct'],
        ['murrumPct', 'murrum_pct'],
      ],
      check(inputs) {
        if (
          inputs.topWidth !== '' &&
          inputs.bottomWidth !== '' &&
          Number(inputs.topWidth) < Number(inputs.bottomWidth)
        ) {
          return 'Top width cannot be smaller than the bottom width.'
        }

        if (
          inputs.areaHa !== '' &&
          inputs.netAreaHa !== '' &&
          Number(inputs.netAreaHa) > Number(inputs.areaHa)
        ) {
          return 'Net area cannot be more than the Gross area.'
        }

        return null
      },
    },
    202: {
      name: 'Contour Bund',
      numbers: CONTOUR_BUND_NUMBERS,
      hasTransport: true,
      // Saved in its own table (migration 021). columns: [Input Sheet key,
      // column of the table]. The transportation task is a link to
      // watershed_sor_tasks (its id is saved as the number in the text).
      table: 'estimate_contour_bund',
      columns: [
        ['areaHa', 'area_ha'],
        ['topWidth', 'top_width_m'],
        ['usSlope', 'us_slope'],
        ['dsSlope', 'ds_slope'],
        ['height', 'height_m'],
        ['totalLength', 'total_length_m'],
        ['averageSlopePct', 'average_slope_pct'],
        ['labourPct', 'labour_pct'],
        ['softPct', 'soft_pct'],
        ['hardPct', 'hard_pct'],
        ['murrumPct', 'murrum_pct'],
        ['outletNumber', 'outlet_number'],
        ['outletLength', 'outlet_length_m'],
        ['outletTopWidth', 'outlet_top_width_m'],
        ['outletBottomWidth', 'outlet_bottom_width_m'],
        ['outletHeight', 'outlet_height_m'],
        ['leadKm', 'lead_km'],
        ['transportPct', 'transport_pct'],
        ['transportTaskId', 'transport_task_id'],
      ],
    },
    203: {
      name: 'Farm Bunding',
      numbers: FARM_BUNDING_NUMBERS,
      hasTransport: true,
      // Saved in its own table (migration 022). Same columns as Contour
      // Bund; the transportation task is a link to watershed_sor_tasks.
      table: 'estimate_farm_bunding',
      columns: [
        ['areaHa', 'area_ha'],
        ['topWidth', 'top_width_m'],
        ['usSlope', 'us_slope'],
        ['dsSlope', 'ds_slope'],
        ['height', 'height_m'],
        ['totalLength', 'total_length_m'],
        ['labourPct', 'labour_pct'],
        ['softPct', 'soft_pct'],
        ['hardPct', 'hard_pct'],
        ['murrumPct', 'murrum_pct'],
        ['outletNumber', 'outlet_number'],
        ['outletLength', 'outlet_length_m'],
        ['outletTopWidth', 'outlet_top_width_m'],
        ['outletBottomWidth', 'outlet_bottom_width_m'],
        ['outletHeight', 'outlet_height_m'],
        ['leadKm', 'lead_km'],
        ['transportPct', 'transport_pct'],
        ['transportTaskId', 'transport_task_id'],
      ],
    },
    204: {
      name: 'Boulder Check',
      numbers: BOULDER_CHECK_NUMBERS,
      hasTransport: true,
      hasReadings: true,
      // Saved in its own tables (migration 024): the design in
      // estimate_boulder_check and the Measurement Sheet rows in
      // estimate_boulder_check_readings. columns: [Input Sheet key, column].
      table: 'estimate_boulder_check',
      readingsTable: 'estimate_boulder_check_readings',
      columns: [
        ['areaHa', 'area_ha'],
        ['topWidth', 'top_width_m'],
        ['usSlope', 'us_slope'],
        ['dsSlope', 'ds_slope'],
        ['foundationDepth', 'foundation_depth_m'],
        ['foundationWidth', 'foundation_width_m'],
        ['numberOfChecks', 'number_of_checks'],
        ['softPct', 'soft_pct'],
        ['hardPct', 'hard_pct'],
        ['murrumPct', 'murrum_pct'],
        ['leadKm', 'lead_km'],
        ['transportPct', 'transport_pct'],
        ['transportTaskId', 'transport_task_id'],
      ],
    },
    205: {
      name: 'Gabion',
      numbers: GABION_NUMBERS,
      hasTransport: true,
      // Saved in its own table (migration 025). columns: [Input Sheet key,
      // column of the table]. The transportation task is a link to
      // watershed_sor_tasks.
      table: 'estimate_gabion',
      columns: [
        ['catchmentHa', 'catchment_ha'],
        ['dickensC', 'dickens_c'],
        ['nalaSlopePct', 'nala_slope_pct'],
        ['boxLength', 'box_length_m'],
        ['boxWidth', 'box_width_m'],
        ['boxHeight', 'box_height_m'],
        ['meshWidth', 'mesh_width_m'],
        ['meshGauge', 'mesh_gauge'],
        ['foundationDepth', 'foundation_depth_m'],
        ['headLength', 'head_length_m'],
        ['headSteps', 'head_steps'],
        ['sideLength', 'side_length_m'],
        ['keyLengthLeft', 'key_length_left_m'],
        ['keyLengthRight', 'key_length_right_m'],
        ['keyAcross', 'key_across'],
        ['apronLength', 'apron_length_m'],
        ['apronWidth', 'apron_width_m'],
        ['labourPct', 'labour_pct'],
        ['softPct', 'soft_pct'],
        ['hardPct', 'hard_pct'],
        ['murrumPct', 'murrum_pct'],
        ['rockPct', 'rock_pct'],
        ['leadKm', 'lead_km'],
        ['transportPct', 'transport_pct'],
        ['transportTaskId', 'transport_task_id'],
      ],
      check(inputs) {
        const soil =
          Number(inputs.softPct || 0) +
          Number(inputs.hardPct || 0) +
          Number(inputs.murrumPct || 0) +
          Number(inputs.rockPct || 0)

        if (soil > 100) {
          return 'Soft, hard, murrum and disintegrated rock together cannot be more than 100%.'
        }

        return null
      },
    },
    209: {
      name: 'Naala Training',
      numbers: NAALA_TRAINING_NUMBERS,
      hasTransport: true,
      textKeys: ['googleLink'],
      // Saved in its own table (migration 029). columns: [Input Sheet key,
      // column of the table, 'text' for a text box]. The transportation
      // task is a link to watershed_sor_tasks.
      table: 'estimate_naala_training',
      columns: [
        ['catchmentHa', 'catchment_ha'],
        ['nalaSlopePct', 'nala_slope_pct'],
        ['googleLink', 'google_link', 'text'],
        ['leftLength', 'left_length_m'],
        ['leftWidth', 'left_width_m'],
        ['leftDepth', 'left_depth_m'],
        ['rightLength', 'right_length_m'],
        ['rightWidth', 'right_width_m'],
        ['rightDepth', 'right_depth_m'],
        ['labourPct', 'labour_pct'],
        ['softPct', 'soft_pct'],
        ['hardPct', 'hard_pct'],
        ['murrumPct', 'murrum_pct'],
        ['rockPct', 'rock_pct'],
        ['leadKm', 'lead_km'],
        ['transportPct', 'transport_pct'],
        ['transportTaskId', 'transport_task_id'],
      ],
      check(inputs) {
        const soil =
          Number(inputs.softPct || 0) +
          Number(inputs.hardPct || 0) +
          Number(inputs.murrumPct || 0) +
          Number(inputs.rockPct || 0)

        if (soil > 100) {
          return 'Soft, hard, murrum and disintegrated rock together cannot be more than 100%.'
        }

        return null
      },
    },
    210: {
      name: 'Diversion Drain',
      numbers: DIVERSION_DRAIN_NUMBERS,
      hasTransport: false,
      // Saved in its own table (migration 020). columns: [Input Sheet key,
      // column of the table]. Same order as DIVERSION_DRAIN_NUMBERS.
      table: 'estimate_diversion_drain',
      columns: [
        ['areaHa', 'area_ha'],
        ['depth', 'depth_m'],
        ['topWidth', 'top_width_m'],
        ['bottomWidth', 'bottom_width_m'],
        ['totalLength', 'total_length_m'],
        ['labourPct', 'labour_pct'],
        ['softPct', 'soft_pct'],
        ['hardPct', 'hard_pct'],
        ['murrumPct', 'murrum_pct'],
      ],
      check(inputs) {
        if (
          inputs.topWidth !== '' &&
          inputs.bottomWidth !== '' &&
          Number(inputs.topWidth) < Number(inputs.bottomWidth)
        ) {
          return 'Top width cannot be smaller than the bottom width.'
        }

        return null
      },
    },
    211: {
      name: 'Stone Farm Bunding',
      numbers: STONE_FARM_BUNDING_NUMBERS,
      hasTransport: false,
      // Saved in its own table (migration 019). columns: [Input Sheet key,
      // column of the table]. Same order as STONE_FARM_BUNDING_NUMBERS.
      table: 'estimate_stone_farm_bunding',
      columns: [
        ['areaHa', 'area_ha'],
        ['topWidth', 'top_width_m'],
        ['usSlope', 'us_slope'],
        ['dsSlope', 'ds_slope'],
        ['height', 'height_m'],
        ['totalLength', 'total_length_m'],
      ],
    },
  }

  // ===== Section 4: checking what the Input Sheet sends ===============

  // A draft may be saved with some numbers still empty. Anything that is
  // typed must be a valid number within its limits.
  function validateNumbers(type, body) {
    const inputs = {}

    for (const [key, label, maximum, wholeOnly] of type.numbers) {
      const raw = body?.[key]
      const value =
        raw === undefined || raw === null ? '' : String(raw).trim()

      if (value === '') {
        inputs[key] = ''
        continue
      }

      if (!/^\d+(\.\d+)?$/.test(value)) {
        return { error: `${label} must be a number, zero or more.` }
      }

      const number = Number(value)

      if (!Number.isFinite(number) || number > maximum) {
        return { error: `${label} cannot be more than ${maximum}.` }
      }

      if (wholeOnly && !Number.isInteger(number)) {
        return { error: `${label} must be a whole number.` }
      }

      inputs[key] = value
    }

    const soil =
      Number(inputs.softPct || 0) +
      Number(inputs.hardPct || 0) +
      Number(inputs.murrumPct || 0)

    if (soil > 100) {
      return {
        error:
          'Soft soil, hard soil and murrum together cannot be more than 100%.',
      }
    }

    const extra = type.check ? type.check(inputs) : null

    if (extra) return { error: extra }

    return { inputs }
  }

  function parseCoordinate(raw, label, limit) {
    const value =
      raw === undefined || raw === null ? '' : String(raw).trim()

    if (value === '') return { value: null }

    if (
      !/^-?\d+(\.\d+)?$/.test(value) ||
      Math.abs(Number(value)) > limit
    ) {
      return {
        error: `${label} must be a decimal number between -${limit} and ${limit}.`,
      }
    }

    // Up to 8 digits after the decimal point; trailing zeros are dropped.
    return { value: Number(value).toFixed(8).replace(/\.?0+$/, '') }
  }

  // An optional amount typed in Basic Information (Labour cost, Wage rate):
  // empty means "not entered".
  function parseAmount(raw, label, { allowZero }) {
    const value =
      raw === undefined || raw === null ? '' : String(raw).trim()

    if (value === '') return { value: null }

    const number = Number(value)

    if (
      !/^\d+(\.\d{1,2})?$/.test(value) ||
      !Number.isFinite(number) ||
      number >= 1e13 ||
      (allowZero ? number < 0 : number <= 0)
    ) {
      return {
        error: allowZero
          ? `${label} must be an amount in rupees, up to 2 decimals.`
          : `${label} must be an amount above 0, up to 2 decimals.`,
      }
    }

    return { value: number.toFixed(2) }
  }

  // ---- Participants (Participant List) -------------------------------
  // Each row: Land Record id, member id, type (Direct / Indirect), length,
  // optional latitude and longitude. A draft may keep a row incomplete;
  // whatever is typed must be valid. The same Land Record cannot be used
  // twice.
  const MAX_PARTICIPANTS = 50

  function validateParticipants(raw) {
    if (raw === undefined || raw === null) return { rows: [] }

    if (!Array.isArray(raw)) {
      return { error: 'The Participant List is not valid.' }
    }

    if (raw.length > MAX_PARTICIPANTS) {
      return {
        error: `A Participant List can have at most ${MAX_PARTICIPANTS} rows.`,
      }
    }

    const rows = []
    const usedLand = new Set()

    for (let index = 0; index < raw.length; index += 1) {
      const item = raw[index]
      const number = index + 1

      const landRecordId = optionalId(item?.landRecordId)
      if (landRecordId !== null && !validId(landRecordId)) {
        return { error: `Participant ${number}: choose a valid Land Record.` }
      }

      if (landRecordId !== null) {
        if (usedLand.has(landRecordId)) {
          return {
            error: `Participant ${number}: this Land Record is already used in another row.`,
          }
        }

        usedLand.add(landRecordId)
      }

      const memberId = optionalId(item?.memberId)
      if (memberId !== null && !validId(memberId)) {
        return { error: `Participant ${number}: choose a valid Participant.` }
      }

      // Direct or Indirect participant (empty while the draft is incomplete).
      const type = String(item?.type ?? '').trim()
      if (type !== '' && type !== 'direct' && type !== 'indirect') {
        return {
          error: `Participant ${number}: choose Direct or Indirect.`,
        }
      }

      const lengthRaw =
        item?.length === undefined || item?.length === null
          ? ''
          : String(item.length).trim()

      if (lengthRaw !== '') {
        if (!/^\d+(\.\d+)?$/.test(lengthRaw) || Number(lengthRaw) > 10000000) {
          return {
            error: `Participant ${number}: Length must be a number, zero or more.`,
          }
        }
      }

      const latitude = parseCoordinate(
        item?.latitude,
        `Participant ${number}: Latitude`,
        90
      )
      if (latitude.error) return { error: latitude.error }

      const longitude = parseCoordinate(
        item?.longitude,
        `Participant ${number}: Longitude`,
        180
      )
      if (longitude.error) return { error: longitude.error }

      rows.push({
        landRecordId: landRecordId ?? '',
        memberId: memberId ?? '',
        type,
        length: lengthRaw,
        latitude: latitude.value ?? '',
        longitude: longitude.value ?? '',
      })
    }

    return { rows }
  }

  // ---- Readings (Measurement Sheet of a Boulder Check) ---------------
  // Each row: Chainage (m) and Height (m). A draft may keep a row
  // incomplete; whatever is typed must be a valid number, and the chainage
  // must increase from row to row.
  const MAX_READINGS = 100

  function validateReadings(raw, label = 'Measurement Sheet') {
    if (raw === undefined || raw === null) return { rows: [] }

    if (!Array.isArray(raw)) {
      return { error: `The ${label} is not valid.` }
    }

    if (raw.length > MAX_READINGS) {
      return {
        error: `The ${label} can have at most ${MAX_READINGS} rows.`,
      }
    }

    const rows = []
    let before = null

    for (let index = 0; index < raw.length; index += 1) {
      const item = raw[index]
      const number = index + 1
      const fields = {}

      for (const [key, label] of [
        ['chainage', 'Chainage'],
        ['height', 'Height'],
      ]) {
        const value =
          item?.[key] === undefined || item?.[key] === null
            ? ''
            : String(item[key]).trim()

        if (value !== '') {
          if (!/^\d+(\.\d+)?$/.test(value) || Number(value) > 100000) {
            return {
              error: `${label} row ${number}: ${label} must be a number, zero or more.`,
            }
          }
        }

        fields[key] = value
      }

      if (fields.chainage !== '') {
        const chainage = Number(fields.chainage)

        if (before !== null && chainage <= before) {
          return {
            error: `${label} row ${number}: Chainage must be more than the row above.`,
          }
        }

        before = chainage
      }

      rows.push(fields)
    }

    return { rows }
  }

  // ---- Level book of an Earthen Dam ---------------------------------
  // Rows: chainage, BS, IS, FS. Typed values must be numbers (zero or more);
  // rows may be incomplete in a draft; chainage must increase.
  function validateLevelBook(raw) {
    if (raw === undefined || raw === null) return { rows: [] }

    if (!Array.isArray(raw)) return { error: 'The Level book is not valid.' }

    if (raw.length > MAX_READINGS) {
      return { error: `The Level book can have at most ${MAX_READINGS} rows.` }
    }

    const rows = []
    let before = null

    for (let index = 0; index < raw.length; index += 1) {
      const item = raw[index]
      const fields = {}

      for (const [key, label] of [
        ['chainage', 'Chainage'],
        ['bs', 'BS'],
        ['is', 'IS'],
        ['fs', 'FS'],
      ]) {
        const value =
          item?.[key] === undefined || item?.[key] === null
            ? ''
            : String(item[key]).trim()

        if (value !== '') {
          if (!/^\d+(\.\d+)?$/.test(value) || Number(value) > 100000) {
            return {
              error: `Level book row ${index + 1}: ${label} must be a number, zero or more.`,
            }
          }
        }

        fields[key] = value
      }

      if (fields.chainage !== '') {
        const chainage = Number(fields.chainage)

        if (before !== null && chainage <= before) {
          return {
            error: `Level book row ${index + 1}: Chainage must be more than the row above.`,
          }
        }

        before = chainage
      }

      rows.push(fields)
    }

    return { rows }
  }

  function validate(body, type) {
    const villageId = String(body?.villageId ?? '')
    const sorId = String(body?.sorId ?? '')
    const workName = text(body?.workName)

    if (!workName) return { error: 'Enter Name of work.' }
    if (!validId(villageId)) return { error: 'Select a Village.' }
    if (!validId(sorId)) return { error: 'Select an SOR.' }

    const landRecordId = optionalId(body?.landRecordId)
    if (landRecordId !== null && !validId(landRecordId)) {
      return { error: 'Select a valid Khasra number.' }
    }

    const funderId = optionalId(body?.funderId)
    if (funderId !== null && !validId(funderId)) {
      return { error: 'Select a valid Funding agency.' }
    }

    // The Project (optional: estimates saved before Projects have none).
    const projectId = optionalId(body?.projectId)
    if (projectId !== null && !validId(projectId)) {
      return { error: 'Select a valid Project.' }
    }

    // Only structures with a transportation task (Farm Bunding) save one.
    const transportTaskId = type.hasTransport
      ? optionalId(body?.transportTaskId)
      : null
    if (transportTaskId !== null && !validId(transportTaskId)) {
      return { error: 'Select a valid Transportation task.' }
    }

    // Farm Pond saves a second (soil) transportation task as well.
    const soilTransportTaskId = type.hasSoilTransport
      ? optionalId(body?.soilTransportTaskId)
      : null
    if (soilTransportTaskId !== null && !validId(soilTransportTaskId)) {
      return { error: 'Select a valid Soil transportation task.' }
    }

    // Earthen Dam saves three more task choices.
    const extraTasks = {}
    for (const [key, label] of type.extraTaskIds ?? []) {
      const value = optionalId(body?.[key])
      if (value !== null && !validId(value)) {
        return { error: `Select a valid ${label}.` }
      }
      extraTasks[key] = value
    }

    const latitude = parseCoordinate(body?.latitude, 'Latitude', 90)
    if (latitude.error) return { error: latitude.error }

    const longitude = parseCoordinate(body?.longitude, 'Longitude', 180)
    if (longitude.error) return { error: longitude.error }

    const labourCost = parseAmount(body?.labourCost, 'Labour cost', {
      allowZero: true,
    })
    if (labourCost.error) return { error: labourCost.error }

    const wageRate = parseAmount(body?.wageRate, 'Wage rate', {
      allowZero: false,
    })
    if (wageRate.error) return { error: wageRate.error }

    const skilledLabourCost = parseAmount(
      body?.skilledLabourCost,
      'Skilled labour cost',
      { allowZero: true }
    )
    if (skilledLabourCost.error) return { error: skilledLabourCost.error }

    const skilledWageRate = parseAmount(
      body?.skilledWageRate,
      'Skilled wage rate',
      { allowZero: false }
    )
    if (skilledWageRate.error) return { error: skilledWageRate.error }

    const communityContribution = parseAmount(
      body?.communityContribution,
      'Community contribution',
      { allowZero: true }
    )
    if (communityContribution.error) {
      return { error: communityContribution.error }
    }

    const numbers = validateNumbers(type, body)
    if (numbers.error) return { error: numbers.error }

    const participants = validateParticipants(body?.participants)
    if (participants.error) return { error: participants.error }

    const readings = type.hasReadings
      ? validateReadings(body?.readings)
      : { rows: [] }
    if (readings.error) return { error: readings.error }

    const levelBook = type.hasLevelBook
      ? validateLevelBook(body?.levelRows)
      : { rows: [] }
    if (levelBook.error) return { error: levelBook.error }

    return {
      villageId,
      sorId,
      landRecordId,
      funderId,
      projectId,
      transportTaskId,
      soilTransportTaskId,
      extraTasks,
      projectName: text(body?.projectName),
      workName,
      latitude: latitude.value,
      longitude: longitude.value,
      labourCost: labourCost.value,
      wageRate: wageRate.value,
      skilledLabourCost: skilledLabourCost.value,
      skilledWageRate: skilledWageRate.value,
      communityContribution: communityContribution.value,
      // Everything of the Input Sheet that has no column of its own.
      inputs: {
        ...numbers.inputs,
        ...Object.fromEntries(
          (type.textKeys ?? []).map((key) => [
            key,
            String(body?.[key] ?? '').trim().slice(0, 500),
          ])
        ),
        ...(type.hasTransport ? { transportTaskId: transportTaskId ?? '' } : {}),
        ...(type.hasSoilTransport
          ? { soilTransportTaskId: soilTransportTaskId ?? '' }
          : {}),
        ...Object.fromEntries(
          Object.entries(extraTasks).map(([key, value]) => [key, value ?? ''])
        ),
        ...(type.hasReadings ? { readings: readings.rows } : {}),
        ...(type.hasLevelBook ? { levelRows: levelBook.rows } : {}),
        participants: participants.rows,
      },
    }
  }

  // ===== Section 5: checks against other tables ======================

  // Checks that depend on other tables. Returns { error } or {}.
  async function checkLinks(values, locationId) {
    const village = await pool.query(
      `SELECT p.district_id::text AS "districtId"
       FROM public.villages v
       JOIN public.panchayats p ON p.id = v.panchayat_id
       WHERE v.id = $1 AND v.location_id = $2`,
      [values.villageId, locationId]
    )

    if (village.rows.length === 0) {
      return {
        error: 'The selected Village does not belong to this Location.',
      }
    }

    // A Project: the Location must be in it and the village must be one
    // chosen for it. Funder and project name then come from the Project.
    if (values.projectId !== null) {
      const project = await pool.query(
        `SELECT pr.name, pr.funder_id::text AS "funderId"
         FROM public.watershed_projects pr
         JOIN public.watershed_project_locations pl
           ON pl.project_id = pr.id AND pl.location_id = $2
         WHERE pr.id = $1`,
        [values.projectId, locationId]
      )

      if (project.rows.length === 0) {
        return {
          error: 'The selected Project does not include this Location.',
        }
      }

      const chosen = await pool.query(
        `SELECT 1 FROM public.watershed_project_villages
         WHERE project_id = $1 AND village_id = $2`,
        [values.projectId, values.villageId]
      )

      if (chosen.rows.length === 0) {
        return {
          error:
            'The selected Village is not chosen for this Project. Choose one of the Project villages.',
        }
      }

      values.funderId = project.rows[0].funderId
      values.projectName = project.rows[0].name
    }

    // SORs are per District: it must be the District of the village.
    const sor = await pool.query(
      `SELECT id FROM public.watershed_sor_entries
       WHERE id = $1 AND district_id = $2`,
      [values.sorId, village.rows[0].districtId]
    )

    if (sor.rows.length === 0) {
      return {
        error:
          'The selected SOR is not for the District of the selected Village.',
      }
    }

    if (values.landRecordId !== null) {
      const land = await pool.query(
        `SELECT id FROM public.land_records
         WHERE id = $1 AND village_id = $2 AND location_id = $3`,
        [values.landRecordId, values.villageId, locationId]
      )

      if (land.rows.length === 0) {
        return {
          error:
            'The selected Khasra number does not belong to the selected Village.',
        }
      }
    }

    // Participant rows: Land Records and members must belong to this Location.
    const participants = values.inputs.participants ?? []

    const landIds = participants
      .map((row) => row.landRecordId)
      .filter((id) => id !== '')

    if (landIds.length > 0) {
      const lands = await pool.query(
        `SELECT id FROM public.land_records
         WHERE id = ANY($1::bigint[]) AND location_id = $2`,
        [landIds, locationId]
      )

      if (lands.rows.length !== landIds.length) {
        return {
          error:
            'A Land Record in the Participant List does not belong to this Location.',
        }
      }
    }

    const memberIds = [
      ...new Set(
        participants.map((row) => row.memberId).filter((id) => id !== '')
      ),
    ]

    if (memberIds.length > 0) {
      const found = await pool.query(
        `SELECT id FROM public.members
         WHERE id = ANY($1::bigint[]) AND location_id = $2`,
        [memberIds, locationId]
      )

      if (found.rows.length !== memberIds.length) {
        return {
          error:
            'A Participant in the Participant List does not belong to this Location.',
        }
      }
    }

    if (values.transportTaskId !== null) {
      const task = await pool.query(
        `SELECT id FROM public.watershed_sor_tasks
         WHERE id = $1 AND sor_entry_id = $2`,
        [values.transportTaskId, values.sorId]
      )

      if (task.rows.length === 0) {
        return {
          error:
            'The Transportation task is not in the selected SOR. Choose the task again.',
        }
      }
    }

    if (values.soilTransportTaskId) {
      const task = await pool.query(
        `SELECT id FROM public.watershed_sor_tasks
         WHERE id = $1 AND sor_entry_id = $2`,
        [values.soilTransportTaskId, values.sorId]
      )

      if (task.rows.length === 0) {
        return {
          error:
            'The Soil transportation task is not in the selected SOR. Choose the task again.',
        }
      }
    }

    for (const [key, value] of Object.entries(values.extraTasks ?? {})) {
      if (!value) continue

      const task = await pool.query(
        `SELECT id FROM public.watershed_sor_tasks
         WHERE id = $1 AND sor_entry_id = $2`,
        [value, values.sorId]
      )

      if (task.rows.length === 0) {
        return {
          error: `The ${key.replace('TaskId', '')} task is not in the selected SOR. Choose the task again.`,
        }
      }
    }

    return {}
  }

  // ===== Section 6: saving into the structure's own tables ============
  // Used for structures with type.table. Always called inside a
  // transaction, after the row of watershed_estimates is saved.

  // The filter columns every estimate table carries, read from the saved
  // estimate. (The database keeps them equal to it automatically.)
  async function readFilterColumns(client, estimateId) {
    const result = await client.query(
      `SELECT structure_code,
              location_sps_code,
              village_census_code,
              village_id::text AS village_id
       FROM public.watershed_estimates
       WHERE id = $1`,
      [estimateId]
    )

    return result.rows[0]
  }

  // One row per estimate in estimate_<structure>. A box left empty is
  // saved as NULL, never as 0.
  async function saveTechnical(client, type, estimateId, inputs) {
    const filter = await readFilterColumns(client, estimateId)
    const names = type.columns.map(([, column]) => column)
    const values = type.columns.map(([key]) =>
      inputs[key] === undefined || inputs[key] === '' ? null : inputs[key]
    )

    await client.query(
      `INSERT INTO public.${type.table}
         (estimate_id, location_sps_code, village_census_code, village_id,
          structure_code, ${names.join(', ')})
       VALUES ($1, $2, $3, $4, $5, ${names.map((_, i) => `$${i + 6}`).join(', ')})
       ON CONFLICT (estimate_id) DO UPDATE SET
         ${names.map((name) => `${name} = EXCLUDED.${name}`).join(', ')}`,
      [
        estimateId,
        filter.location_sps_code,
        filter.village_census_code,
        filter.village_id,
        filter.structure_code,
        ...values,
      ]
    )
  }

  // The Participant List of the estimate: the old rows are removed and the
  // rows sent by the screen are saved again, in the same order.
  async function saveParticipants(client, estimateId, rows) {
    const filter = await readFilterColumns(client, estimateId)

    await client.query(
      'DELETE FROM public.estimate_participants WHERE estimate_id = $1',
      [estimateId]
    )

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]
      const empty = (value) => (value === '' ? null : value)

      await client.query(
        `INSERT INTO public.estimate_participants
           (estimate_id, location_sps_code, village_census_code, village_id,
            structure_code, row_no, member_id, participant_type,
            land_record_id, length_m, latitude, longitude)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          estimateId,
          filter.location_sps_code,
          filter.village_census_code,
          filter.village_id,
          filter.structure_code,
          index + 1,
          empty(row.memberId),
          empty(row.type),
          empty(row.landRecordId),
          empty(row.length),
          empty(row.latitude),
          empty(row.longitude),
        ]
      )
    }
  }

  // The Measurement Sheet of a Boulder Check: the old rows are removed and
  // the rows sent by the screen are saved again, in the same order.
  async function saveReadings(client, type, estimateId, rows) {
    const filter = await readFilterColumns(client, estimateId)

    await client.query(
      `DELETE FROM public.${type.readingsTable} WHERE estimate_id = $1`,
      [estimateId]
    )

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]
      const empty = (value) => (value === '' ? null : value)

      await client.query(
        `INSERT INTO public.${type.readingsTable}
           (estimate_id, location_sps_code, village_census_code, village_id,
            structure_code, row_no, chainage_m, height_m)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          estimateId,
          filter.location_sps_code,
          filter.village_census_code,
          filter.village_id,
          filter.structure_code,
          index + 1,
          empty(row.chainage),
          empty(row.height),
        ]
      )
    }
  }

  // The Level Book of the estimate (Earthen Dam, Stop Dam): the old rows
  // are removed and the rows sent by the screen are saved again, in order.
  async function saveLevelRows(client, type, estimateId, rows) {
    const filter = await readFilterColumns(client, estimateId)

    await client.query(
      `DELETE FROM public.${type.levelRowsTable} WHERE estimate_id = $1`,
      [estimateId]
    )

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]
      const empty = (value) =>
        value === undefined || value === null || value === '' ? null : value

      await client.query(
        `INSERT INTO public.${type.levelRowsTable}
           (estimate_id, location_sps_code, village_census_code, village_id,
            structure_code, row_no, chainage_m, bs_m, is_m, fs_m)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          estimateId,
          filter.location_sps_code,
          filter.village_census_code,
          filter.village_id,
          filter.structure_code,
          index + 1,
          empty(row.chainage),
          empty(row.bs),
          empty(row.is),
          empty(row.fs),
        ]
      )
    }
  }

  // Saves everything of a structure that has its own tables.
  async function saveOwnTables(client, type, estimateId, inputs) {
    await saveTechnical(client, type, estimateId, inputs)
    await saveParticipants(client, estimateId, inputs.participants ?? [])

    if (type.readingsTable) {
      await saveReadings(client, type, estimateId, inputs.readings ?? [])
    }
    if (type.levelRowsTable) {
      await saveLevelRows(client, type, estimateId, inputs.levelRows ?? [])
    }
  }

  // Runs the saving steps in one transaction: either everything of an
  // estimate is saved, or nothing.
  async function inTransaction(work) {
    const client = await pool.connect()

    try {
      await client.query('BEGIN')
      const result = await work(client)
      await client.query('COMMIT')
      return result
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {})
      throw error
    } finally {
      client.release()
    }
  }

  function httpError(http, message) {
    const error = new Error(message)
    error.http = http
    return error
  }

  function handleError(error, res) {
    if (error.http) {
      return res.status(error.http).json({ message: error.message })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message:
          'A selected SOR, Village, Khasra number or Funding agency no longer exists.',
      })
    }

    // A value outside the limits kept by the database (see the CHECKs of
    // the estimate tables). The screens normally stop this earlier.
    if (error.code === '23514') {
      return res.status(400).json({
        message: 'A value is outside the allowed range.',
      })
    }

    console.error('Estimate operation failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the Estimate request.',
    })
  }

  // ===== Section 7: loading ===========================================

  const columns = `
    e.id::text AS id,
    public.estimate_display_code(e.id) AS "spsCode",
    e.revision_of::text AS "revisionOf",
    e.revision_no AS "revisionNo",
    (SELECT p.grand_total::text FROM public.watershed_estimates p
      WHERE COALESCE(p.revision_of, p.id) = COALESCE(e.revision_of, e.id)
        AND p.revision_no = e.revision_no - 1) AS "previousTotal",
    EXISTS (SELECT 1 FROM public.watershed_estimates n
      WHERE COALESCE(n.revision_of, n.id) = COALESCE(e.revision_of, e.id)
        AND n.revision_no > e.revision_no
        AND n.status IN ('administratively_sanctioned',
                         'approved_by_competent_authority')) AS "superseded",
    e.status,
    e.structure_code AS "structureCode",
    s.name AS "structureName",
    e.location_id::text AS "locationId",
    e.sor_entry_id::text AS "sorId",
    sor.sps_code AS "sorCode",
    e.village_id::text AS "villageId",
    v.name AS "villageName",
    p.name AS "panchayatName",
    e.land_record_id::text AS "landRecordId",
    lr.khasra_no AS "khasraNo",
    lr.land_owner AS "landOwner",
    e.funder_id::text AS "funderId",
    e.project_id::text AS "projectId",
    e.project_name AS "projectName",
    e.work_name AS "workName",
    trim_scale(e.latitude)::text AS latitude,
    trim_scale(e.longitude)::text AS longitude,
    trim_scale(e.labour_cost)::text AS "labourCost",
    trim_scale(e.community_contribution)::text AS "communityContribution",
    trim_scale(e.wage_rate)::text AS "wageRate",
    trim_scale(e.skilled_labour_cost)::text AS "skilledLabourCost",
    trim_scale(e.skilled_wage_rate)::text AS "skilledWageRate",
    e.inputs,
    e.grand_total::text AS "grandTotal",
    e.remark,
    e.co_project_id::text AS "coProjectId",
    e.co_fund_amount::text AS "coFundAmount",
    (SELECT cp.name FROM public.watershed_projects cp
      WHERE cp.id = e.co_project_id) AS "coProjectName",
    (SELECT cf.name FROM public.watershed_projects cp
      JOIN public.funders cf ON cf.id = cp.funder_id
      WHERE cp.id = e.co_project_id) AS "coFunderName",
    e.sanction_number AS "sanctionNumber",
    e.village_name_at_ts AS "villageNameAtTs",
    e.submitted_at AS "submittedAt",
    e.ts_at AS "technicalSanctionAt",
    e.as_at AS "administrativeSanctionAt",
    e.ca_at AS "competentApprovalAt",
    e.cancel_reason AS "cancelReason",
    e.updated_at AS "updatedAt"
  `

  const fromClause = `
    FROM public.watershed_estimates e
    JOIN public.watershed_structures s ON s.code = e.structure_code
    JOIN public.watershed_sor_entries sor ON sor.id = e.sor_entry_id
    JOIN public.villages v ON v.id = e.village_id
    JOIN public.panchayats p ON p.id = v.panchayat_id
    LEFT JOIN public.land_records lr ON lr.id = e.land_record_id
    LEFT JOIN public.funders f ON f.id = e.funder_id
  `

  // One record in the same shape the Input Sheet screen uses.
  function toRecord(row) {
    const { inputs, ...rest } = row

    return {
      ...rest,
      latitude: rest.latitude ?? '',
      longitude: rest.longitude ?? '',
      labourCost: rest.labourCost ?? '',
      communityContribution: rest.communityContribution ?? '',
      wageRate: rest.wageRate ?? '',
      skilledLabourCost: rest.skilledLabourCost ?? '',
      skilledWageRate: rest.skilledWageRate ?? '',
      landRecordId: rest.landRecordId ?? '',
      funderId: rest.funderId ?? '',
      projectId: rest.projectId ?? '',
      ...inputs,
    }
  }

  // Adds the values saved in the structure's own tables to the records,
  // so that they look exactly like records whose inputs are in JSON.
  // Records of structures without own tables are returned unchanged. An
  // estimate saved before its structure got its own tables has no row
  // there yet: it keeps showing its old JSON values until it is saved
  // again, and then moves to the new tables.
  async function attachOwnTables(records) {
    const own = records.filter(
      (record) => ESTIMATE_TYPES[record.structureCode]?.table
    )

    if (own.length === 0) return records

    const byId = new Map(own.map((record) => [record.id, record]))

    // Records that have a row in their structure's table.
    const moved = new Set()

    // Technical inputs: one query per structure.
    const codes = [...new Set(own.map((record) => record.structureCode))]

    for (const code of codes) {
      const type = ESTIMATE_TYPES[code]
      const ids = own
        .filter((record) => record.structureCode === code)
        .map((record) => record.id)

      const picked = type.columns
        .map(([key, column, kind]) =>
          kind === 'text'
            ? `${column} AS "${key}"`
            : `trim_scale(${column})::text AS "${key}"`
        )
        .join(', ')

      const result = await pool.query(
        `SELECT estimate_id::text AS "estimateId", ${picked}
         FROM public.${type.table}
         WHERE estimate_id = ANY($1::bigint[])`,
        [ids]
      )

      for (const row of result.rows) {
        const record = byId.get(row.estimateId)

        moved.add(row.estimateId)

        for (const [key] of type.columns) {
          record[key] = row[key] ?? ''
        }
      }

      // Not moved yet: boxes missing in the old JSON show empty.
      for (const record of own) {
        if (record.structureCode !== code || moved.has(record.id)) continue

        for (const [key] of type.columns) {
          record[key] = record[key] ?? ''
        }

        record.participants = record.participants ?? []
      }
    }

    // Participants (shared table).
    const participants = await pool.query(
      `SELECT estimate_id::text AS "estimateId",
              land_record_id::text AS "landRecordId",
              member_id::text AS "memberId",
              participant_type AS type,
              trim_scale(length_m)::text AS length,
              trim_scale(latitude)::text AS latitude,
              trim_scale(longitude)::text AS longitude
       FROM public.estimate_participants
       WHERE estimate_id = ANY($1::bigint[])
       ORDER BY estimate_id, row_no`,
      [own.filter((record) => moved.has(record.id)).map((record) => record.id)]
    )

    for (const record of own) {
      if (moved.has(record.id)) record.participants = []
    }

    for (const row of participants.rows) {
      byId.get(row.estimateId).participants.push({
        landRecordId: row.landRecordId ?? '',
        memberId: row.memberId ?? '',
        type: row.type ?? '',
        length: row.length ?? '',
        latitude: row.latitude ?? '',
        longitude: row.longitude ?? '',
      })
    }

    // Measurement Sheet rows (structures with a readings table).
    for (const code of codes) {
      const type = ESTIMATE_TYPES[code]

      if (!type.readingsTable) continue

      const movedIds = own
        .filter(
          (record) => record.structureCode === code && moved.has(record.id)
        )
        .map((record) => record.id)

      for (const id of movedIds) byId.get(id).readings = []

      const readings = await pool.query(
        `SELECT estimate_id::text AS "estimateId",
                trim_scale(chainage_m)::text AS chainage,
                trim_scale(height_m)::text AS height
         FROM public.${type.readingsTable}
         WHERE estimate_id = ANY($1::bigint[])
         ORDER BY estimate_id, row_no`,
        [movedIds]
      )

      for (const row of readings.rows) {
        byId.get(row.estimateId).readings.push({
          chainage: row.chainage ?? '',
          height: row.height ?? '',
        })
      }
    }

    // Level Book rows (structures with a level rows table).
    for (const code of codes) {
      const type = ESTIMATE_TYPES[code]

      if (!type.levelRowsTable) continue

      const movedIds = own
        .filter(
          (record) => record.structureCode === code && moved.has(record.id)
        )
        .map((record) => record.id)

      for (const id of movedIds) byId.get(id).levelRows = []

      const levelRows = await pool.query(
        `SELECT estimate_id::text AS "estimateId",
                trim_scale(chainage_m)::text AS chainage,
                trim_scale(bs_m)::text AS bs,
                trim_scale(is_m)::text AS "is",
                trim_scale(fs_m)::text AS fs
         FROM public.${type.levelRowsTable}
         WHERE estimate_id = ANY($1::bigint[])
         ORDER BY estimate_id, row_no`,
        [movedIds]
      )

      for (const row of levelRows.rows) {
        byId.get(row.estimateId).levelRows.push({
          chainage: row.chainage ?? '',
          bs: row.bs ?? '',
          is: row.is ?? '',
          fs: row.fs ?? '',
        })
      }
    }

    return records
  }

  async function loadOne(id) {
    const result = await pool.query(
      `SELECT ${columns} ${fromClause} WHERE e.id = $1`,
      [id]
    )

    if (!result.rows[0]) return null

    const [record] = await attachOwnTables([toRecord(result.rows[0])])

    return record
  }

  // ===== Section 8: routes ============================================

  // Grand Total sent by the app when saving (worked out from the SOR rates).
  // It is optional: null means it could not be worked out yet.
  function readGrandTotal(body) {
    const raw = body?.grandTotal

    if (raw === undefined || raw === null || raw === '') {
      return { value: null }
    }

    const number = Number(raw)

    if (!Number.isFinite(number) || number < 0 || number >= 1e14) {
      return { error: 'Grand Total is not a valid amount.' }
    }

    return { value: Math.round(number * 100) / 100 }
  }

  // The Wage rate most recently saved at a Location: it is offered as the
  // starting value of a new estimate (the person can change it).
  //   GET /last-wage-rate?locationId=..   ->   { wageRate: "261" | "" }
  router.get('/last-wage-rate', async (req, res) => {
    if (!validId(String(req.query.locationId ?? ''))) {
      return res.status(400).json({ message: 'Invalid Location.' })
    }

    try {
      const result = await pool.query(
        `SELECT trim_scale(wage_rate)::text AS "wageRate"
         FROM public.watershed_estimates
         WHERE location_id = $1 AND wage_rate IS NOT NULL
         ORDER BY updated_at DESC
         LIMIT 1`,
        [String(req.query.locationId)]
      )

      res.json({ wageRate: result.rows[0]?.wageRate ?? '' })
    } catch (error) {
      handleError(error, res)
    }
  })

  // List: ?locationId=..&structureCode=..
  router.get('/', async (req, res) => {
    const filters = []
    const params = []

    if (req.query.locationId !== undefined) {
      if (!validId(String(req.query.locationId))) {
        return res.status(400).json({ message: 'Invalid Location.' })
      }

      params.push(String(req.query.locationId))
      filters.push(`e.location_id = $${params.length}`)
    }

    if (req.query.structureCode !== undefined) {
      params.push(String(req.query.structureCode))
      filters.push(`e.structure_code = $${params.length}`)
    }

    try {
      const result = await pool.query(
        `SELECT ${columns} ${fromClause}
         ${filters.length ? 'WHERE ' + filters.join(' AND ') : ''}
         ORDER BY e.updated_at DESC, e.id DESC`,
        params
      )

      res.json(await attachOwnTables(result.rows.map(toRecord)))
    } catch (error) {
      handleError(error, res)
    }
  })

  router.get('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    try {
      const record = await loadOne(req.params.id)

      if (!record) {
        return res.status(404).json({ message: 'Estimate not found.' })
      }

      res.json(record)
    } catch (error) {
      handleError(error, res)
    }
  })

  // Save a new estimate as a draft.
  router.post('/', async (req, res) => {
    const revisionOf = req.body?.revisionOf ? String(req.body.revisionOf) : ''

    if (revisionOf && !validId(revisionOf)) {
      return res.status(400).json({ message: 'Invalid Estimate to revise.' })
    }

    const structureCode = String(req.body?.structureCode ?? '')
    const locationId = String(req.body?.locationId ?? '')
    const type = ESTIMATE_TYPES[structureCode]

    if (!type) {
      return res.status(400).json({
        message: 'Estimates are not available for this structure yet.',
      })
    }

    if (!validId(locationId)) {
      return res.status(400).json({ message: 'Select a Location.' })
    }

    const values = validate(req.body, type)

    if (values.error) {
      return res.status(400).json({ message: values.error })
    }

    const total = readGrandTotal(req.body)

    if (total.error) {
      return res.status(400).json({ message: total.error })
    }

    if (
      values.labourCost !== null &&
      total.value !== null &&
      Number(values.labourCost) > total.value
    ) {
      return res.status(400).json({
        message: 'Labour cost cannot be more than the Estimated cost.',
      })
    }

    if (
      total.value !== null &&
      Number(values.labourCost ?? 0) + Number(values.skilledLabourCost ?? 0) >
        total.value
    ) {
      return res.status(400).json({
        message:
          'Labour cost and Skilled labour cost together cannot be more than the Estimated cost.',
      })
    }

    if (
      values.communityContribution !== null &&
      total.value !== null &&
      Number(values.communityContribution) >= total.value
    ) {
      return res.status(400).json({
        message: 'Community contribution must be less than the Estimated cost.',
      })
    }

    try {
      const location = await pool.query(
        'SELECT sps_code FROM public.locations WHERE id = $1',
        [locationId]
      )

      if (location.rows.length === 0) {
        return res.status(400).json({ message: 'Location not found.' })
      }

      const links = await checkLinks(values, locationId)

      if (links.error) {
        return res.status(400).json({ message: links.error })
      }

      // Structures with their own tables keep nothing in the JSON column.
      const jsonInputs = type.table ? {} : values.inputs

      const newId = await inTransaction(async (client) => {
        // A revision: checked against the estimate being revised.
        let rootId = null
        let revisionNo = 0

        if (revisionOf) {
          const source = await client.query(
            `SELECT id::text AS id, status, structure_code, location_id::text AS location_id,
                    village_id::text AS village_id, funder_id::text AS funder_id,
                    revision_of::text AS revision_of, revision_no
             FROM public.watershed_estimates WHERE id = $1 FOR UPDATE`,
            [revisionOf]
          )

          const from = source.rows[0]

          if (!from) throw httpError(404, 'The estimate to revise was not found.')

          if (req.user?.roleCode !== 'PROGRAM_OFFICER') {
            throw httpError(403, 'Only the Program Officer can revise an estimate.')
          }

          if (
            req.user.levelCode === 'LOCATION' &&
            String(req.user.locationId) !== from.location_id
          ) {
            throw httpError(403, 'This is not your Location.')
          }

          if (
            from.status !== 'administratively_sanctioned' &&
            from.status !== 'approved_by_competent_authority'
          ) {
            throw httpError(
              409,
              'Only a fully approved estimate can be revised.'
            )
          }

          if (from.structure_code !== structureCode || from.location_id !== locationId) {
            throw httpError(409, 'The structure and Location cannot change in a revision.')
          }

          if (
            String(values.villageId) !== from.village_id ||
            String(values.funderId ?? '') !== (from.funder_id ?? '')
          ) {
            throw httpError(
              409,
              'The Village and the Funding agency cannot change in a revision.'
            )
          }

          rootId = from.revision_of ?? from.id

          const others = await client.query(
            `SELECT revision_no, status FROM public.watershed_estimates
             WHERE COALESCE(revision_of, id) = $1 AND id <> $2
               AND revision_no >= $3`,
            [rootId, from.id, from.revision_no]
          )

          if (others.rows.some((row) => row.revision_no > from.revision_no && row.status !== 'cancelled')) {
            throw httpError(
              409,
              'This is not the latest version, or a revision is already in progress.'
            )
          }

          const top = await client.query(
            `SELECT COALESCE(MAX(revision_no), 0) AS top
             FROM public.watershed_estimates
             WHERE COALESCE(revision_of, id) = $1`,
            [rootId]
          )

          revisionNo = Number(top.rows[0].top) + 1
        }

        const inserted = await client.query(
          `INSERT INTO public.watershed_estimates
             (structure_code, sor_entry_id, location_id,
              location_sps_code, village_id, village_census_code,
              land_record_id, funder_id, project_name, work_name,
              latitude, longitude, inputs, grand_total, project_id,
              created_by, updated_by, labour_cost, wage_rate,
              revision_of, revision_no, community_contribution,
              skilled_labour_cost, skilled_wage_rate)
           VALUES ($1, $2, $3, $4, $5,
                   (SELECT census_code FROM public.villages WHERE id = $5),
                   $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $15,
                   $16, $17, $18, $19, $20, $21, $22)
           RETURNING id::text AS id`,
          [
            structureCode,
            values.sorId,
            locationId,
            location.rows[0].sps_code,
            values.villageId,
            values.landRecordId,
            values.funderId,
            values.projectName,
            values.workName,
            values.latitude,
            values.longitude,
            JSON.stringify(jsonInputs),
            total.value,
            values.projectId,
            req.user?.id ?? null,
            values.labourCost,
            values.wageRate,
            rootId,
            revisionNo,
            values.communityContribution,
            values.skilledLabourCost,
            values.skilledWageRate,
          ]
        )

        const id = inserted.rows[0].id

        if (type.table) await saveOwnTables(client, type, id, values.inputs)

        if (revisionOf) {
          await client.query(
            `INSERT INTO public.estimate_actions
               (estimate_id, estimate_code, action, from_status, to_status,
                actor_id, actor_name, actor_role, remark)
             VALUES ($1, public.estimate_display_code($1::bigint), 'revise',
                     NULL, 'draft', $2, $3, $4,
                     'Copy of ' || public.estimate_display_code($5::bigint))`,
            [
              id,
              req.user?.id ?? null,
              req.user?.fullName ?? '',
              req.user?.roleCode ?? '',
              revisionOf,
            ]
          )
        }

        return id
      })

      res.status(201).json(await loadOne(newId))
    } catch (error) {
      handleError(error, res)
    }
  })

  // Change a saved estimate. Only a draft can be changed.
  router.put('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    try {
      const existing = await pool.query(
        `SELECT structure_code, status, location_id::text AS location_id,
                village_id::text AS village_id, funder_id::text AS funder_id,
                sanction_number, revision_no,
                public.estimate_display_code(id) AS display_code
         FROM public.watershed_estimates
         WHERE id = $1`,
        [req.params.id]
      )

      if (existing.rows.length === 0) {
        return res.status(404).json({ message: 'Estimate not found.' })
      }

      const {
        structure_code: structureCode,
        status,
        location_id: locationId,
      } = existing.rows[0]

      // Draft: change freely. Submitted but not yet approved by the Program
      // level: the Program Officer may still change it; it goes back to
      // Draft and must be sent again.
      if (status !== 'draft' && status !== 'submitted') {
        return res.status(409).json({
          message:
            'This estimate is already approved (or cancelled), so it ' +
            'cannot be changed.',
        })
      }

      // Structure type and Location cannot be changed after saving.
      const values = validate(req.body, ESTIMATE_TYPES[structureCode])

      if (values.error) {
        return res.status(400).json({ message: values.error })
      }

      const total = readGrandTotal(req.body)

      if (total.error) {
        return res.status(400).json({ message: total.error })
      }

      if (
        values.labourCost !== null &&
        total.value !== null &&
        Number(values.labourCost) > total.value
      ) {
        return res.status(400).json({
          message: 'Labour cost cannot be more than the Estimated cost.',
        })
      }

      if (
        total.value !== null &&
        Number(values.labourCost ?? 0) +
          Number(values.skilledLabourCost ?? 0) >
          total.value
      ) {
        return res.status(400).json({
          message:
            'Labour cost and Skilled labour cost together cannot be more than the Estimated cost.',
        })
      }

      if (
        values.communityContribution !== null &&
        total.value !== null &&
        Number(values.communityContribution) >= total.value
      ) {
        return res.status(400).json({
          message: 'Community contribution must be less than the Estimated cost.',
        })
      }

      const links = await checkLinks(values, locationId)

      if (links.error) {
        return res.status(400).json({ message: links.error })
      }

      // After a sanction number is given (and always in a revision),
      // funder and village are fixed.
      if (
        (existing.rows[0].sanction_number || existing.rows[0].revision_no > 0) &&
        (String(values.villageId) !== existing.rows[0].village_id ||
          String(values.funderId ?? '') !== (existing.rows[0].funder_id ?? ''))
      ) {
        return res.status(409).json({
          message:
            'A sanction number was already given, so the Village and the ' +
            'Funding agency cannot be changed.',
        })
      }

      const type = ESTIMATE_TYPES[structureCode]

      // Structures with their own tables keep nothing in the JSON column.
      const jsonInputs = type.table ? {} : values.inputs

      await inTransaction(async (client) => {
        // The village census code follows the village chosen; the filter
        // columns of the estimate's other tables follow it automatically.
        await client.query(
          `UPDATE public.watershed_estimates
           SET sor_entry_id = $1,
               village_id = $2,
               village_census_code =
                 (SELECT census_code FROM public.villages WHERE id = $2),
               land_record_id = $3,
               funder_id = $4,
               project_name = $5,
               work_name = $6,
               latitude = $7,
               longitude = $8,
               inputs = $9,
               grand_total = $10,
               project_id = $11,
               status = 'draft',
               updated_by = $13,
               labour_cost = $14,
               wage_rate = $15,
               community_contribution = $16,
               skilled_labour_cost = $17,
               skilled_wage_rate = $18,
               updated_at = NOW()
           WHERE id = $12 AND status IN ('draft', 'submitted')`,
          [
            values.sorId,
            values.villageId,
            values.landRecordId,
            values.funderId,
            values.projectName,
            values.workName,
            values.latitude,
            values.longitude,
            JSON.stringify(jsonInputs),
            total.value,
            values.projectId,
            req.params.id,
            req.user?.id ?? null,
            values.labourCost,
            values.wageRate,
            values.communityContribution,
            values.skilledLabourCost,
            values.skilledWageRate,
          ]
        )

        if (status === 'submitted') {
          await client.query(
            `INSERT INTO public.estimate_actions
               (estimate_id, estimate_code, action, from_status, to_status,
                actor_id, actor_name, actor_role)
             VALUES ($1, $2, 'edit_after_submit', 'submitted', 'draft',
                     $3, $4, $5)`,
            [
              req.params.id,
              existing.rows[0].display_code,
              req.user?.id ?? null,
              req.user?.fullName ?? '',
              req.user?.roleCode ?? '',
            ]
          )
        }

        if (type.table) {
          await saveOwnTables(client, type, req.params.id, values.inputs)
        }
      })

      res.json(await loadOne(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  // Used by Structure Entry (it shows the Estimated numbers of the
  // sanctioned estimate, worked out by the same calculation).
  router.loadOne = loadOne

  return router
}