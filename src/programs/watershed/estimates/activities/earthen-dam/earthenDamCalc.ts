import type { EarthenDamInputs } from './earthenDamInputs'
import { round2 } from '../../components/rounding'

// Calculations of the Earthen Dam estimate, from the Input Sheet.
// The Quantity Sheet shows these rows and tables. The Abstract multiplies the
// same quantities by the SOR rates, so both always agree.
//
// Heights are always the DESIGN height (TBL minus the ground level), never
// the height after the settlement allowance (the manual, chapter 15).
// A height that comes out below zero is taken as 0.
// Every calculated number is rounded to 2 decimals at once, and the next
// step uses the rounded number (see components/rounding.ts).

// Weir coefficient of a rectangular weir (Francis), the same in every sheet.
export const WEIR_COEFFICIENT = 1.84

// Designed values (shown on the Input Sheet; an Adopted box may replace them).
export const TRENCH_DEPTH_PCT = 25 // % of the dam height (manual, chapter 12)
export const WATER_FACTOR = 0.5 // cum of water per cum of embankment

// Top width designed by the manual: 0.4 x H + 1.
export function designedTopWidth(maxHeight: number): number {
  return round2(0.4 * maxHeight + 1)
}

export type QuantityRow = {
  key: string
  sr: string
  item: string
  kind: 'line' | 'heading' | 'total'
  nos?: string
  unit?: string
  length?: number
  width?: number
  height?: number
  quantity?: number
}

// One table of the Quantity Sheet: a row for every chainage of the Level book.
export type StationTable = {
  key: string
  title: string
  // Formula written in brackets under the title.
  note: string
  columns: string[]
  rows: (number | null)[][]
  totalLabel: string
  total: number
  unit: string
  // Extra lines below the table, e.g. volume = area x depth.
  extra: { label: string; value: number; unit: string }[]
}

export type Station = {
  point: string
  // Station of the instrument (1, 2, ...); changes after a change point.
  station: number
  chainage: number
  // Typed readings of this row (empty text when not typed).
  bs: string
  is: string
  fs: string
  // Height of instrument after this row (used by the rows below).
  hi: number
  rl: number
  // Design height of the dam: TBL - ground level, never below 0.
  height: number
  // Length of the section ending at this chainage (0 for the first).
  length: number
}

export type EarthenDamQuantities = {
  jungle: number
  stripping: number
  trench: number
  trenchSoft: number
  trenchHard: number
  trenchMurrum: number
  trenchRock: number
  puddleFilling: number
  puddleClay: number
  puddleWater: number
  coreWall: number
  coreClay: number
  coreWaterQty: number
  embankment: number
  netEmbankment: number
  embSoft: number
  embHard: number
  embMurrum: number
  embRock: number
  extraLead: number
  embWater: number
  lift1: number
  lift2: number
  lift3: number
  lift4: number
  pitching: number
  stoneTransportation: number
  grassArea: number
  seedKg: number
  rockToe: number
  exitExcavation: number
  exitSoft: number
  exitHard: number
  exitMurrum: number
  exitRock: number
  exitCost: number
}

export type Hydraulic = {
  catchmentKm2: number
  // Dicken's formula, Q = C x A^(3/4), A in km2, Q in cumec.
  peakDischarge: number
  // Width (length) of the exit weir from Q = 1.84 x L x h^(3/2), meter.
  weirWidthDesigned: number
  weirWidth: number
}

export type Levels = {
  tbl: number
  freeboard: number
  mfl: number
  flowDepth: number
  frl: number
  settlementPct: number
  // TBL + settlement allowance x maximum height (information only).
  settlementLevel: number
}

export type Design = {
  maxHeight: number
  damLength: number
  topWidthDesigned: number
  topWidth: number
  maxBaseWidth: number
  usSlope: number
  dsSlope: number
  trenchDepthPct: number
  waterFactor: number
  coreLevel: number
  coreLevelName: string
  pitchLevel: number
  pitchLevelName: string
}

export type EarthenDamResult = {
  quantities: EarthenDamQuantities
  rows: QuantityRow[]
  tables: StationTable[]
  stations: Station[]
  // One entry per Level book row typed (same order), for the Input Sheet.
  book: BookRow[]
  hydraulic: Hydraulic
  levels: Levels
  design: Design
  // Names of Input Sheet values that are still empty.
  missing: string[]
}

function num(value: string): number {
  const number = Number(value)

  return Number.isFinite(number) ? number : 0
}

function filled(value: string): boolean {
  return value.trim() !== '' && Number.isFinite(Number(value))
}

function percent(value: number): string {
  return `${Number(value.toFixed(2))} %`
}

// 6.78 -> 7, 7.2 -> 7.5, 7.9 -> 8, 7 -> 7 (used as a hint for the exit weir).
export function roundUpHalf(value: number): number {
  return Math.ceil(round2(value * 2)) / 2
}

// Average of the cross section areas of two stations x the section length.
function sections(areas: number[], lengths: number[]) {
  const average: (number | null)[] = []
  const quantity: (number | null)[] = []
  let total = 0

  areas.forEach((area, index) => {
    if (index === 0) {
      average.push(null)
      quantity.push(null)
      return
    }

    const avg = round2((areas[index - 1] + area) / 2)
    const part = round2(avg * lengths[index])

    average.push(avg)
    quantity.push(part)
    total = round2(total + part)
  })

  return { average, quantity, total }
}

// A, B, ... Z, AA, AB ...
export function pointName(index: number): string {
  let name = ''
  let rest = index + 1

  while (rest > 0) {
    const remainder = (rest - 1) % 26

    name = String.fromCharCode(65 + remainder) + name
    rest = Math.floor((rest - 1) / 26)
  }

  return name
}

// Level book of one input row: what the app works out from the typed values.
export type BookRow = {
  point: string
  station: number
  // Height of instrument used for the reading of this row.
  hi: number | null
  rl: number | null
}

// Reduced levels, rise and fall style (height of instrument method):
// HI = RL + BS (at the bench mark and at every change point);
// RL = HI - IS (or FS). A row with an FS and a BS is a change point.
export function levelBook(inputs: EarthenDamInputs): {
  rows: BookRow[]
  points: Station[]
  tbl: number
} {
  let hi: number | null =
    filled(inputs.bmBs) && filled(inputs.bmRl)
      ? round2(num(inputs.bmRl) + num(inputs.bmBs))
      : null
  let station = 1
  const rows: BookRow[] = []
  const points: Station[] = []

  inputs.levelRows.forEach((row, index) => {
    const point = index === 0 ? 'TBL' : pointName(index - 1)
    const reading = filled(row.fs) ? row.fs : filled(row.is) ? row.is : ''
    const usable = hi !== null && filled(row.chainage) && reading !== ''
    const rl = usable && hi !== null ? round2(hi - num(reading)) : null

    rows.push({ point, station, hi, rl })

    if (rl === null) return

    const nextHi = filled(row.bs) ? round2(rl + num(row.bs)) : hi
    const previous = points[points.length - 1]

    points.push({
      point,
      station,
      chainage: num(row.chainage),
      bs: row.bs,
      is: row.is,
      fs: row.fs,
      hi: nextHi ?? 0,
      rl,
      height: 0,
      length: previous ? round2(num(row.chainage) - previous.chainage) : 0,
    })

    if (filled(row.bs)) {
      hi = nextHi
      station += 1
    }
  })

  // TBL = RL of the first point (the TBL point). Heights = TBL - RL.
  const tbl =
    inputs.levelRows.length > 0 && rows[0]?.rl !== null && rows[0]?.rl !== undefined
      ? rows[0].rl
      : 0

  points.forEach((point) => {
    point.height = Math.max(round2(tbl - point.rl), 0)
  })

  return { rows, points, tbl }
}

export function readingPoints(inputs: EarthenDamInputs): Station[] {
  return levelBook(inputs).points
}

export function calculateEarthenDam(
  inputs: EarthenDamInputs
): EarthenDamResult {
  const core = inputs.coreYes !== '0'
  const pitch = inputs.pitchYes !== '0'
  const grass = inputs.grassYes !== '0'
  const rockToeOn = inputs.rockToeYes === '1'

  // ---- Input Sheet values the quantities cannot be worked out without ----
  const required: [keyof EarthenDamInputs, string, boolean][] = [
    ['catchmentHa', 'Catchment area', true],
    ['dickensC', "Dicken's coefficient", true],
    ['bmBs', 'Bench mark: back sight (BS)', true],
    ['bmRl', 'Bench mark: RL', true],
    ['freeboard', 'Freeboard', true],
    ['flowDepth', 'Depth of flow over weir', true],
    ['usSlope', 'Upstream slope', true],
    ['dsSlope', 'Downstream slope', true],
    ['strippingDepth', 'Depth of stripping', true],
    ['trenchBottomWidth', 'Bottom width of puddle trench', true],
    ['trenchTopWidth', 'Top width of puddle trench', true],
    ['trenchSoftPct', 'Puddle trench: soft soil', true],
    ['trenchHardPct', 'Puddle trench: hard soil', true],
    ['trenchMurrumPct', 'Puddle trench: murrum', true],
    ['clayPct', 'Clay transportation required', true],
    ['clayKm', 'Clay transportation lead', true],
    ['puddleWater', 'Water for puddle filling', true],
    ['embSoftPct', 'Embankment: soft soil', true],
    ['embHardPct', 'Embankment: hard soil', true],
    ['embMurrumPct', 'Embankment: murrum', true],
    ['leadPct', 'Extra lead required', true],
    ['leadKm', 'Extra lead distance', true],
    ['lift1Pct', 'Lift 1.5 to 3 m', true],
    ['lift2Pct', 'Lift 3 to 4.5 m', true],
    ['lift3Pct', 'Lift 4.5 to 6 m', true],
    ['lift4Pct', 'Lift 6 to 7.5 m', true],
    ['exitLength', 'Length of exit weir', true],
    ['exitDepth', 'Average depth of exit weir', true],
    ['exitSoftPct', 'Exit weir: soft soil', true],
    ['exitHardPct', 'Exit weir: hard soil', true],
    ['exitMurrumPct', 'Exit weir: murrum', true],
    ['coreTopWidth', 'Core wall top width', core],
    ['coreUsSlope', 'Core wall upstream slope', core],
    ['coreDsSlope', 'Core wall downstream slope', core],
    ['pitchThickness', 'Thickness of stone pitching', pitch],
    ['stoneKm', 'Stone transportation lead', pitch],
    ['stonePct', 'Stone transportation required', pitch],
    ['seedKg', 'Quantity of grass seed', grass],
  ]

  const missing = required
    .filter(([key, , needed]) => needed && String(inputs[key]).trim() === '')
    .map(([, label]) => label)

  const book = levelBook(inputs)
  const stations = book.points

  if (book.rows.length === 0 || book.rows[0].rl === null) {
    missing.push('Level book: first point (TBL) with its chainage and reading')
  }

  if (stations.length < 2) missing.push('Level book (at least two points)')

  // ---- Levels ----
  const tbl = book.tbl
  const freeboard = num(inputs.freeboard)
  const mfl = round2(tbl - freeboard)
  const flowDepth = num(inputs.flowDepth)
  const frl = round2(mfl - flowDepth)
  const settlementPct = num(inputs.settlementPct)

  const heights = stations.map((s) => s.height)
  const lengths = stations.map((s) => s.length)
  const maxHeight = heights.length > 0 ? Math.max(...heights) : 0
  const damLength =
    stations.length >= 2
      ? round2(stations[stations.length - 1].chainage - stations[0].chainage)
      : 0

  const levels: Levels = {
    tbl,
    freeboard,
    mfl,
    flowDepth,
    frl,
    settlementPct,
    settlementLevel: round2(tbl + (maxHeight * settlementPct) / 100),
  }

  // ---- Dam body ----
  const us = num(inputs.usSlope)
  const ds = num(inputs.dsSlope)
  const topWidthDesigned = designedTopWidth(maxHeight)
  const topWidth = filled(inputs.topWidthAdopted) && num(inputs.topWidthAdopted) > 0
    ? num(inputs.topWidthAdopted)
    : topWidthDesigned
  const baseWidths = heights.map((h) => round2(topWidth + h * (us + ds)))
  const maxBaseWidth = baseWidths.length > 0 ? Math.max(...baseWidths) : 0

  const trenchDepthPct = filled(inputs.trenchDepthPctAdopted)
    ? num(inputs.trenchDepthPctAdopted)
    : TRENCH_DEPTH_PCT
  const waterFactor = filled(inputs.waterAdopted)
    ? num(inputs.waterAdopted)
    : WATER_FACTOR

  const coreLevel = inputs.coreTop === '1' ? mfl : frl
  const pitchLevel = inputs.pitchTop === '1' ? mfl : frl

  const tables: StationTable[] = []
  const chainageCol = stations.map((s) => s.chainage)

  function addTable(
    key: string,
    title: string,
    note: string,
    heightLabel: string,
    heightValues: number[],
    columns: string[],
    cells: (number | null)[][],
    totalLabel: string,
    total: number,
    unit: string,
    extra: StationTable['extra'] = []
  ) {
    tables.push({
      key,
      title,
      note,
      columns: ['Chainage (m)', heightLabel, ...columns],
      rows: chainageCol.map((c, i) => [c, heightValues[i], ...cells[i]]),
      totalLabel,
      total,
      unit,
      extra,
    })
  }

  const transpose = (...columns: (number | null)[][]) =>
    (columns[0] ?? []).map((_, i) => columns.map((column) => column[i]))

  // ---- Stripping ----
  const strippingDepth = num(inputs.strippingDepth)
  const stripAvgWidth: (number | null)[] = baseWidths.map((w, i) =>
    i === 0 ? null : round2((baseWidths[i - 1] + w) / 2)
  )
  const stripArea: (number | null)[] = stripAvgWidth.map((w, i) =>
    w === null ? null : round2(w * lengths[i])
  )
  const stripTotalArea = round2(
    stripArea.reduce<number>((sum, value) => sum + (value ?? 0), 0)
  )
  const stripping = round2(stripTotalArea * strippingDepth)

  if (stations.length >= 2) {
    addTable(
      'stripping',
      'Stripping of the dam base',
      'Area = average width of stripping (base width of the dam) x length of the section. Volume = total area x depth of stripping.',
      'Height of dam (m)',
      heights,
      ['Width of stripping (m)', 'Av. width (m)', 'Length (m)', 'Area (sq m)'],
      transpose(baseWidths, stripAvgWidth, lengths, stripArea),
      'Total area of stripping',
      stripTotalArea,
      'Square meter',
      [{ label: `Stripping volume (area x depth ${strippingDepth} m)`, value: stripping, unit: 'Cubic meter' }]
    )
  }

  // ---- Jungle clearance ----
  const jungleLength = round2(damLength + 10)
  const jungleWidth = round2(maxBaseWidth + 10)
  const jungle = round2(jungleLength * jungleWidth)

  // ---- Puddle trench ----
  const bottomW = num(inputs.trenchBottomWidth)
  const topW = num(inputs.trenchTopWidth)
  const trenchDepth = heights.map((h) => round2((h * trenchDepthPct) / 100))
  const trenchArea = trenchDepth.map((d) => round2(((bottomW + topW) / 2) * d))
  const trenchSection = sections(trenchArea, lengths)
  const trench = trenchSection.total

  if (stations.length >= 2) {
    addTable(
      'trench',
      'Cut-off / puddle trench',
      `Depth = ${percent(trenchDepthPct)} of the height of dam. X-section area = (bottom width + top width) / 2 x depth. Quantity = average area x length.`,
      'Height of dam (m)',
      heights,
      ['Depth of trench (m)', 'X-section area (sq m)', 'Av. area (sq m)', 'Length (m)', 'Quantity (cum)'],
      transpose(trenchDepth, trenchArea, trenchSection.average, lengths, trenchSection.quantity),
      'Total quantity of puddle trench',
      trench,
      'Cubic meter'
    )
  }

  // ---- Core wall ----
  const coreTopWidth = num(inputs.coreTopWidth)
  const coreSlopes = num(inputs.coreUsSlope) + num(inputs.coreDsSlope)
  const coreHeights = stations.map((s) => Math.max(round2(coreLevel - s.rl), 0))
  const coreBase = coreHeights.map((h) => round2(coreTopWidth + h * coreSlopes))
  const coreArea = coreHeights.map((h, i) => round2(h * ((coreBase[i] + coreTopWidth) / 2)))
  const coreSection = sections(coreArea, lengths)
  const coreWall = core ? coreSection.total : 0

  if (core && stations.length >= 2) {
    addTable(
      'core',
      `Core wall / hearting (up to ${inputs.coreTop === '1' ? 'MFL' : 'FRL'})`,
      `Height of core wall = ${inputs.coreTop === '1' ? 'MFL' : 'FRL'} - ground level (0 where negative). Base width = top width + height x (US slope + DS slope). X-section area = height x (base width + top width) / 2.`,
      'Height of core wall (m)',
      coreHeights,
      ['Base width (m)', 'X-section area (sq m)', 'Av. area (sq m)', 'Length (m)', 'Quantity (cum)'],
      transpose(coreBase, coreArea, coreSection.average, lengths, coreSection.quantity),
      'Total quantity of core wall',
      coreWall,
      'Cubic meter'
    )
  }

  // ---- Embankment ----
  const embArea = heights.map((h, i) => round2(((topWidth + baseWidths[i]) / 2) * h))
  const embSection = sections(embArea, lengths)
  const embankment = embSection.total

  if (stations.length >= 2) {
    addTable(
      'embankment',
      'Embankment (total, before deducting core wall and rock toe)',
      'Base width = top width + height x (US slope + DS slope). X-section area = (top width + base width) / 2 x height. Quantity = average area x length.',
      'Height of dam (m)',
      heights,
      ['Base width (m)', 'X-section area (sq m)', 'Av. area (sq m)', 'Length (m)', 'Quantity (cum)'],
      transpose(baseWidths, embArea, embSection.average, lengths, embSection.quantity),
      'Total quantity of embankment',
      embankment,
      'Cubic meter'
    )
  }

  // ---- Rock toe: area = (1 + S^2) / S x H^2 / 32 (manual, Example 10) ----
  const toeArea = heights.map((h) =>
    ds > 0 ? round2(((h * h) / 32) * ((1 + ds * ds) / ds)) : 0
  )
  const toeSection = sections(toeArea, lengths)
  const rockToe = rockToeOn ? toeSection.total : 0

  if (rockToeOn && stations.length >= 2) {
    addTable(
      'rocktoe',
      'Rock toe',
      'X-section area = (1 + S^2) / S x H^2 / 32, S = downstream slope, H = height of dam. Quantity = average area x length.',
      'Height of dam (m)',
      heights,
      ['X-section area (sq m)', 'Av. area (sq m)', 'Length (m)', 'Quantity (cum)'],
      transpose(toeArea, toeSection.average, lengths, toeSection.quantity),
      'Total quantity of rock toe',
      rockToe,
      'Cubic meter'
    )
  }

  const netEmbankment = round2(embankment - coreWall - rockToe)

  // ---- Stone pitching ----
  const pitchThickness = num(inputs.pitchThickness)
  const pitchHeights = stations.map((s) => Math.max(round2(pitchLevel - s.rl), 0))
  const pitchSlant = pitchHeights.map((h) => round2(Math.sqrt(h * h + (h * us) ** 2)))
  const pitchAvg: (number | null)[] = pitchSlant.map((v, i) =>
    i === 0 ? null : round2((pitchSlant[i - 1] + v) / 2)
  )
  const pitchAreaRows: (number | null)[] = pitchAvg.map((v, i) =>
    v === null ? null : round2(v * lengths[i])
  )
  const pitchTotalArea = round2(
    pitchAreaRows.reduce<number>((sum, value) => sum + (value ?? 0), 0)
  )
  const pitching = pitch ? round2(pitchTotalArea * pitchThickness) : 0

  if (pitch && stations.length >= 2) {
    const name = inputs.pitchTop === '1' ? 'MFL' : 'FRL'

    addTable(
      'pitching',
      `Stone pitching on the upstream face (up to ${name})`,
      `Height = ${name} - ground level (0 where negative). Slanting height = square root of (height^2 + (height x US slope)^2). Area = average slanting height x length. Quantity = total area x thickness.`,
      `Height up to ${name} (m)`,
      pitchHeights,
      ['Slanting height (m)', 'Av. slanting height (m)', 'Length (m)', 'Area (sq m)'],
      transpose(pitchSlant, pitchAvg, lengths, pitchAreaRows),
      'Total area of stone pitching',
      pitchTotalArea,
      'Square meter',
      [{ label: `Stone pitching (area x thickness ${pitchThickness} m)`, value: pitching, unit: 'Cubic meter' }]
    )
  }

  // ---- Grass turfing: downstream face up to TBL, and the top of the dam ----
  const grassSlant = heights.map((h) => round2(Math.sqrt(h * h + (h * ds) ** 2)))
  const grassAvg: (number | null)[] = grassSlant.map((v, i) =>
    i === 0 ? null : round2((grassSlant[i - 1] + v) / 2)
  )
  const grassAreaRows: (number | null)[] = grassAvg.map((v, i) =>
    v === null ? null : round2(v * lengths[i])
  )
  const grassSlopeArea = round2(
    grassAreaRows.reduce<number>((sum, value) => sum + (value ?? 0), 0)
  )
  const grassTopArea = round2(topWidth * damLength)
  const grassArea = grass ? round2(grassSlopeArea + grassTopArea) : 0

  if (grass && stations.length >= 2) {
    addTable(
      'grass',
      'Grass turfing (downstream face up to TBL, and top of the dam)',
      'Slanting height = square root of (height^2 + (height x DS slope)^2). Area = average slanting height x length. Top of the dam = top width x length of dam.',
      'Height of dam (m)',
      heights,
      ['Slanting height (m)', 'Av. slanting height (m)', 'Length (m)', 'Area (sq m)'],
      transpose(grassSlant, grassAvg, lengths, grassAreaRows),
      'Area of the downstream face',
      grassSlopeArea,
      'Square meter',
      [
        { label: `Top of the dam (top width ${topWidth} m x length ${damLength} m)`, value: grassTopArea, unit: 'Square meter' },
        { label: 'Total area of grass turfing', value: grassArea, unit: 'Square meter' },
      ]
    )
  }

  // ---- Exit weir: Dicken's formula (the depth of flow is typed) ----
  const catchmentKm2 = round2(num(inputs.catchmentHa) / 100)
  const peakDischarge = round2(num(inputs.dickensC) * catchmentKm2 ** 0.75)
  const weirWidthDesigned =
    flowDepth > 0
      ? round2(peakDischarge / (WEIR_COEFFICIENT * flowDepth ** 1.5))
      : 0
  const weirWidth =
    filled(inputs.exitWidthAdopted) && num(inputs.exitWidthAdopted) > 0
      ? num(inputs.exitWidthAdopted)
      : weirWidthDesigned
  const exitLength = num(inputs.exitLength)
  const exitDepth = num(inputs.exitDepth)
  const exitArea = round2(exitLength * weirWidth)
  const exitExcavation = round2(exitArea * exitDepth)

  // ---- Soil types ----
  function split(total: number, soft: string, hard: string, murrum: string) {
    const s = num(soft) / 100
    const h = num(hard) / 100
    const m = num(murrum) / 100
    const rest = 1 - (s + h + m)

    return {
      soft: round2(total * s),
      hard: round2(total * h),
      murrum: round2(total * m),
      rock: round2(total * rest),
      restPct: round2(rest * 100),
    }
  }

  const trenchSoil = split(trench, inputs.trenchSoftPct, inputs.trenchHardPct, inputs.trenchMurrumPct)
  const embSoil = split(netEmbankment, inputs.embSoftPct, inputs.embHardPct, inputs.embMurrumPct)
  const exitSoil = split(exitExcavation, inputs.exitSoftPct, inputs.exitHardPct, inputs.exitMurrumPct)

  // ---- Puddle filling, clay and water ----
  const clayFraction = num(inputs.clayPct) / 100
  const puddleClay = round2(trench * clayFraction)
  const puddleWater = round2(trench * num(inputs.puddleWater))
  const coreClay = round2(coreWall * clayFraction)
  const coreWaterQty = round2(coreWall * num(inputs.puddleWater))

  // ---- Extra lead, water and extra lifts of the net embankment ----
  const extraLead = round2((netEmbankment * num(inputs.leadPct)) / 100)
  const embWater = round2(netEmbankment * waterFactor)
  const lift = (value: string) => round2((netEmbankment * num(value)) / 100)

  const stoneTransportation = pitch
    ? round2((pitching * num(inputs.stonePct)) / 100)
    : 0

  // ---- Quantity Sheet summary ----
  const rows: QuantityRow[] = []
  let group = 0
  const next = () => String(++group)
  const line = (
    key: string,
    sr: string,
    item: string,
    unit: string,
    quantity: number,
    extra: Partial<QuantityRow> = {}
  ) => rows.push({ key, sr, item, kind: 'line', unit, quantity, ...extra })
  const heading = (key: string, sr: string, item: string) =>
    rows.push({ key, sr, item, kind: 'heading' })
  const soilRows = (
    prefix: string,
    sr: string,
    soil: ReturnType<typeof split>,
    pcts: [string, string, string]
  ) => {
    line(`${prefix}-soft`, `${sr}.1`, 'Loose or soft soil for Tank Work', 'Cubic meter', soil.soft, { nos: percent(num(pcts[0])) })
    line(`${prefix}-hard`, `${sr}.2`, 'Dense or hard soil for Tank Work', 'Cubic meter', soil.hard, { nos: percent(num(pcts[1])) })
    line(`${prefix}-murrum`, `${sr}.3`, 'Hard moorum for Tank Work', 'Cubic meter', soil.murrum, { nos: percent(num(pcts[2])) })
    line(`${prefix}-rock`, `${sr}.4`, 'Disintegrated or soft rock (not requiring blasting) for Tank Work', 'Cubic meter', soil.rock, { nos: percent(soil.restPct) })
  }

  let sr = next()
  heading('site', sr, 'Site clearance and stripping')
  line('jungle', `${sr}.1`, 'Jungle clearance including uprooting of rank vegetation, grass, brush wood, saplings and tree not exceeding 30cm girth and removing not exceeding 50meters outside the periphery of the area cleared. (length of dam + 10 m) x (maximum base width + 10 m)', 'Square meter', jungle, { nos: '1', length: jungleLength, width: jungleWidth })
  line('stripping', `${sr}.2`, 'Stripping of the dam base: Dense or hard soil for Tank Work (total area of stripping x depth, see the table)', 'Cubic meter', stripping, { nos: '1', length: stripTotalArea, height: strippingDepth })

  sr = next()
  heading('trench-heading', sr, 'Excavation of puddle trench (see the table)')
  line('trench', `${sr}.0`, 'Excavation of puddle trench', 'Cubic meter', trench)
  soilRows('trench', sr, trenchSoil, [inputs.trenchSoftPct, inputs.trenchHardPct, inputs.trenchMurrumPct])

  sr = next()
  heading('puddle-heading', sr, 'Puddle filling with clay')
  line('puddle', `${sr}.1`, 'For earthen dam - puddle filling of good clay including lead upto 20 meter including mixing, watering & kneading', 'Cubic meter', trench)
  line('puddle-clay', `${sr}.2`, 'Transportation of clay soil', 'Cubic meter', puddleClay, { nos: percent(clayFraction * 100) })
  line('puddle-clay-lead', `${sr}.3`, 'Lead in Km', 'Km', puddleClay, { length: num(inputs.clayKm) })
  line('puddle-water', `${sr}.4`, 'Transportation of water', 'Cubic meter', puddleWater, { nos: String(num(inputs.puddleWater)) })

  if (core) {
    sr = next()
    heading('core-heading', sr, `Construction of core wall (up to ${inputs.coreTop === '1' ? 'MFL' : 'FRL'}, see the table)`)
    line('core', `${sr}.1`, 'For earthen dam - puddle filling of good clay including lead upto 20 meter including mixing, watering & kneading', 'Cubic meter', coreWall)
    line('core-clay', `${sr}.2`, 'Transportation of clay soil', 'Cubic meter', coreClay, { nos: percent(clayFraction * 100) })
    line('core-clay-lead', `${sr}.3`, 'Lead in Km', 'Km', coreClay, { length: num(inputs.clayKm) })
    line('core-water', `${sr}.4`, 'Transportation of water', 'Cubic meter', coreWaterQty, { nos: String(num(inputs.puddleWater)) })
  }

  sr = next()
  heading('emb-heading', sr, 'Construction of earthen embankment including compaction and watering')
  line('emb-total', `${sr}.1`, 'Total quantity of bund (see the table)', 'Cubic meter', embankment)
  if (core || rockToeOn) {
    line('emb-less', `${sr}.2`, `Deduction of ${[core ? 'core wall' : '', rockToeOn ? 'rock toe' : ''].filter(Boolean).join(' and ')}`, 'Cubic meter', round2(coreWall + rockToe))
  }
  rows.push({ key: 'emb-net', sr: '', item: 'Net quantity of bund', kind: 'total', unit: 'Cubic meter', quantity: netEmbankment })
  soilRows('emb', sr, embSoil, [inputs.embSoftPct, inputs.embHardPct, inputs.embMurrumPct])
  line('emb-lead', `${sr}.5`, 'Extra lead of material for bund construction', 'Cubic meter', extraLead, { nos: percent(num(inputs.leadPct)) })
  line('emb-lead-km', `${sr}.6`, 'Lead in Km', 'Km', extraLead, { length: num(inputs.leadKm) })
  line('emb-water', `${sr}.7`, 'Transportation of water for compaction', 'Cubic meter', embWater, { nos: String(waterFactor) })

  sr = next()
  heading('lift-heading', sr, 'Embankment: extra for every additional lift for filling of soil (hearting / casing etc.) of 1.5 m or part thereof')
  line('lift1', `${sr}.1`, 'Lift from 1.50 to 3.00 m', 'Cubic meter', lift(inputs.lift1Pct), { nos: percent(num(inputs.lift1Pct)) })
  line('lift2', `${sr}.2`, 'Lift from 3 m to 4.50 m', 'Cubic meter', lift(inputs.lift2Pct), { nos: percent(num(inputs.lift2Pct)) })
  line('lift3', `${sr}.3`, 'Lift from 4.50 m to 6.00 m', 'Cubic meter', lift(inputs.lift3Pct), { nos: percent(num(inputs.lift3Pct)) })
  line('lift4', `${sr}.4`, 'Lift from 6 m to 7.50 m', 'Cubic meter', lift(inputs.lift4Pct), { nos: percent(num(inputs.lift4Pct)) })

  if (pitch) {
    sr = next()
    heading('pitch-heading', sr, `Stone pitching (up to ${inputs.pitchTop === '1' ? 'MFL' : 'FRL'}, see the table)`)
    line('pitching', `${sr}.1`, 'Stone pitching: picked up boulder pitching laying, hand picking, dressing, wedging and finishing over surface', 'Cubic meter', pitching, { nos: '1', length: pitchTotalArea, height: pitchThickness })
    line('stone-transport', `${sr}.2`, 'Transportation rates for different construction materials: boulders, laterite, rubble pitching stones', 'Cubic meter', stoneTransportation, { nos: percent(num(inputs.stonePct)) })
    line('stone-lead', `${sr}.3`, 'Lead in Km', 'Km', stoneTransportation, { length: num(inputs.stoneKm) })
  }

  if (grass) {
    sr = next()
    heading('grass-heading', sr, 'Grass turfing (see the table)')
    line('grass', `${sr}.1`, 'Grass turfing on the downstream side of the bund and top of the dam body', 'Square meter', grassArea)
    line('seed', `${sr}.2`, 'Grass seed', 'Kg', num(inputs.seedKg))
  }

  sr = next()
  heading('exit-heading', sr, `Waste weir (exit): excavation, width from Dicken's formula Q = C x A^3/4 = ${peakDischarge} cumec`)
  line('exit', `${sr}.0`, 'Excavation of waste weir (length x width x average depth)', 'Cubic meter', exitExcavation, { nos: '1', length: exitLength, width: weirWidth, height: exitDepth })
  soilRows('exit', sr, exitSoil, [inputs.exitSoftPct, inputs.exitHardPct, inputs.exitMurrumPct])

  if (rockToeOn) {
    sr = next()
    heading('toe-heading', sr, 'Construction of rock toe (see the table)')
    line('rocktoe', `${sr}.1`, 'Construction of rock toe', 'Cubic meter', rockToe)
  }

  return {
    quantities: {
      jungle,
      stripping,
      trench,
      trenchSoft: trenchSoil.soft,
      trenchHard: trenchSoil.hard,
      trenchMurrum: trenchSoil.murrum,
      trenchRock: trenchSoil.rock,
      puddleFilling: trench,
      puddleClay,
      puddleWater,
      coreWall,
      coreClay,
      coreWaterQty,
      embankment,
      netEmbankment,
      embSoft: embSoil.soft,
      embHard: embSoil.hard,
      embMurrum: embSoil.murrum,
      embRock: embSoil.rock,
      extraLead,
      embWater,
      lift1: lift(inputs.lift1Pct),
      lift2: lift(inputs.lift2Pct),
      lift3: lift(inputs.lift3Pct),
      lift4: lift(inputs.lift4Pct),
      pitching,
      stoneTransportation,
      grassArea,
      seedKg: grass ? num(inputs.seedKg) : 0,
      rockToe,
      exitExcavation,
      exitSoft: exitSoil.soft,
      exitHard: exitSoil.hard,
      exitMurrum: exitSoil.murrum,
      exitRock: exitSoil.rock,
      exitCost: num(inputs.exitCost),
    },
    rows,
    tables,
    stations,
    book: book.rows,
    hydraulic: { catchmentKm2, peakDischarge, weirWidthDesigned, weirWidth },
    levels,
    design: {
      maxHeight,
      damLength,
      topWidthDesigned,
      topWidth,
      maxBaseWidth,
      usSlope: us,
      dsSlope: ds,
      trenchDepthPct,
      waterFactor,
      coreLevel,
      coreLevelName: inputs.coreTop === '1' ? 'MFL' : 'FRL',
      pitchLevel,
      pitchLevelName: inputs.pitchTop === '1' ? 'MFL' : 'FRL',
    },
    missing,
  }
}
