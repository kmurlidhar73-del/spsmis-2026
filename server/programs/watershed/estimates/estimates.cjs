const express = require('express')

// Saved Watershed Estimates.
// Supported structures: 201 = Contour Trench, 202 = Contour Bund,
// 203 = Farm Bunding, 204 = Boulder Check, 205 = Gabion, 210 = Diversion Drain,
// 211 = Stone Farm Bunding.
//
// Staff fill in the Input Sheet only. This route saves those values as a
// DRAFT and loads them again. Only a draft can be changed. Basic Detail,
// Quantity Sheet, Abstract and Drawing are generated from the saved inputs.
module.exports = function createEstimateRouter(pool) {
  const router = express.Router()
  const maxId = 9223372036854775807n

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

  // ---- Input Sheet numbers of a Farm Bunding -------------------------
  // [key, label, maximum, whole number only?]  (minimum is always 0)
  const FARM_BUNDING_NUMBERS = [
    ['areaHa', 'Area for treatment (ha)', 1000000],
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

  // ---- Input Sheet numbers of a Diversion Drain ----------------------
  const DIVERSION_DRAIN_NUMBERS = [
    ['areaHa', 'Area for treatment (ha)', 1000000],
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
    ['areaHa', 'Area for treatment (ha)', 1000000],
    ['topWidth', 'Top width of bund (m)', 100],
    ['usSlope', 'Upstream slope', 100],
    ['dsSlope', 'Downstream slope', 100],
    ['height', 'Height of bund (m)', 100],
    ['totalLength', 'Total length of bund (m)', 10000000],
  ]

  // ---- Input Sheet numbers of a Contour Trench -----------------------
  const CONTOUR_TRENCH_NUMBERS = [
    ['areaHa', 'Total area for treatment (ha)', 1000000],
    ['netAreaHa', 'Net treatable area (ha)', 1000000],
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
    ['areaHa', 'Area for treatment (ha)', 1000000],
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

  // ---- Input Sheet numbers of a Farm Pond -----------------------------
  const FARM_POND_NUMBERS = [
    ['catchmentHa', 'Catchment area (ha)', 1000000],
    ['dickensC', "Dicken's coefficient (C)", 1000],
    ['flowHeight', 'Height of flow over weir (m)', 100],
    ['topLength', 'Top length of pond (m)', 10000],
    ['topWidth', 'Top width of pond (m)', 10000],
    ['depth', 'Depth of pond (m)', 100],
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
    ['dsApronWidthAdopted', 'Stop Dam: ds apron width adopted', 1000000],
    ['baffleHeight', 'Stop Dam: baffle height', 1000000],
    ['baffleThickness', 'Stop Dam: baffle thickness', 1000000],
    ['baffleLengthAdopted', 'Stop Dam: baffle length adopted', 1000000],
    ['baffleDepth', 'Stop Dam: baffle depth', 1000000],
    ['wingAngle', 'Stop Dam: wing angle', 80],
    ['wingExtension', 'Stop Dam: wing extension', 1000000],
    ['wingDsLengthAdopted', 'Stop Dam: wing ds length adopted', 1000000],
    ['wingUsLengthAdopted', 'Stop Dam: wing us length adopted', 1000000],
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
    ['middlePiersAdopted', 'Stop Dam: middle piers adopted', 1000, true],
    ['endPiers', 'Stop Dam: end piers', 1000, true],
    ['gateWidth', 'Stop Dam: gate width', 1000000],
    ['middlePierLength', 'Stop Dam: middle pier length', 1000000],
    ['leftEndPier', 'Stop Dam: left end pier', 1000000],
    ['rightEndPierAdopted', 'Stop Dam: right end pier adopted', 1000000],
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
  ]

  // hasTransport: the Input Sheet has a Transportation task to save.
  // hasSoilTransport: it also has a second (soil) Transportation task.
  // hasReadings: the Input Sheet has a Measurement Sheet (Boulder Check).
  // check: extra rules on the typed numbers. Returns an error text or null.
  const ESTIMATE_TYPES = {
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
    201: {
      name: 'Contour Trench',
      numbers: CONTOUR_TRENCH_NUMBERS,
      hasTransport: false,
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
          return 'Net treatable area cannot be more than the total area for treatment.'
        }

        return null
      },
    },
    202: {
      name: 'Contour Bund',
      numbers: FARM_BUNDING_NUMBERS,
      hasTransport: true,
    },
    203: {
      name: 'Farm Bunding',
      numbers: FARM_BUNDING_NUMBERS,
      hasTransport: true,
    },
    204: {
      name: 'Boulder Check',
      numbers: BOULDER_CHECK_NUMBERS,
      hasTransport: true,
      hasReadings: true,
    },
    205: {
      name: 'Gabion',
      numbers: GABION_NUMBERS,
      hasTransport: true,
    },
    210: {
      name: 'Diversion Drain',
      numbers: DIVERSION_DRAIN_NUMBERS,
      hasTransport: false,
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
    },
  }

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

    return { value: Number(value).toFixed(6) }
  }

  // ---- Participants (Participant List) -------------------------------
  // Each row: Land Record id, member id, length, optional latitude and
  // longitude. A draft may keep a row incomplete; whatever is typed must be
  // valid. The same Land Record cannot be used twice.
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
      transportTaskId,
      soilTransportTaskId,
      extraTasks,
      projectName: text(body?.projectName),
      workName,
      latitude: latitude.value,
      longitude: longitude.value,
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

  function handleError(error, res) {
    if (error.code === '23503') {
      return res.status(400).json({
        message:
          'A selected SOR, Village, Khasra number or Funding agency no longer exists.',
      })
    }

    console.error('Estimate operation failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the Estimate request.',
    })
  }

  const columns = `
    e.id::text AS id,
    e.sps_code AS "spsCode",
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
    e.project_name AS "projectName",
    e.work_name AS "workName",
    e.latitude::text AS latitude,
    e.longitude::text AS longitude,
    e.inputs,
    e.grand_total::text AS "grandTotal",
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
      landRecordId: rest.landRecordId ?? '',
      funderId: rest.funderId ?? '',
      ...inputs,
    }
  }

  async function loadOne(id) {
    const result = await pool.query(
      `SELECT ${columns} ${fromClause} WHERE e.id = $1`,
      [id]
    )

    return result.rows[0] ? toRecord(result.rows[0]) : null
  }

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

      res.json(result.rows.map(toRecord))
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

      const inserted = await pool.query(
        `INSERT INTO public.watershed_estimates
           (structure_code, sor_entry_id, location_id,
            location_sps_code, village_id, land_record_id,
            funder_id, project_name, work_name, latitude,
            longitude, inputs, grand_total)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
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
          JSON.stringify(values.inputs),
          total.value,
        ]
      )

      res.status(201).json(await loadOne(inserted.rows[0].id))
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
        `SELECT structure_code, status, location_id::text AS location_id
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

      if (status !== 'draft') {
        return res.status(409).json({
          message:
            'This estimate is no longer a draft, so it cannot be changed.',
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

      const links = await checkLinks(values, locationId)

      if (links.error) {
        return res.status(400).json({ message: links.error })
      }

      await pool.query(
        `UPDATE public.watershed_estimates
         SET sor_entry_id = $1,
             village_id = $2,
             land_record_id = $3,
             funder_id = $4,
             project_name = $5,
             work_name = $6,
             latitude = $7,
             longitude = $8,
             inputs = $9,
             grand_total = $10,
             updated_at = NOW()
         WHERE id = $11 AND status = 'draft'`,
        [
          values.sorId,
          values.villageId,
          values.landRecordId,
          values.funderId,
          values.projectName,
          values.workName,
          values.latitude,
          values.longitude,
          JSON.stringify(values.inputs),
          total.value,
          req.params.id,
        ]
      )

      res.json(await loadOne(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  return router
}