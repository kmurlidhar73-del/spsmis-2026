import type { FarmPondInputs } from './farmPondInputs'
import { round2 } from '../../components/rounding'

// Calculations of the Farm Pond estimate, from the Input Sheet.
// The Quantity Sheet shows these rows. The Abstract multiplies the same
// quantities by the SOR rates, so both always agree.
//
// All percentages are typed as 0-100 on the Input Sheet and used here as
// fractions (80 means 0.80).
//
// Every calculated number is rounded to 2 decimals at once, and the next
// step uses the rounded number (see components/rounding.ts).

// Weir coefficient of a rectangular weir (Francis): Q = 1.84 x L x h^(3/2),
// Q in cumec, L (length of weir) and h (height of flow over weir) in meter.
export const WEIR_COEFFICIENT = 1.84

// Extra stone of the inlet and the outlet on both sides (15% of their stone).
export const EXTENSION = 0.15

// A warning is shown when the catchment area is more than this (ha).
export const CATCHMENT_WARNING_HA = 20

export type QuantityRow = {
  key: string
  sr: string
  item: string
  // 'heading' = group title, 'total' = highlighted result, else a line.
  kind: 'line' | 'heading' | 'total'
  nos?: string
  unit?: string
  length?: number
  width?: number
  height?: number
  quantity?: number
}

export type FarmPondQuantities = {
  survey: number
  jungle: number
  grossExcavation: number
  netExcavation: number
  labourExcavation: number
  softSoil: number
  hardSoil: number
  murrum: number
  disintegratedRock: number
  blastingRock: number
  machineExcavation: number
  dressing: number
  soilTransportation: number
  lift1: number
  lift2: number
  // Inlet + outlet + 15% extension (collected and stacked).
  stone: number
  pitching: number
  // Stone carried: (stone + pitching) x transportation %.
  stoneTransportation: number
}

// Design of the weir (shown in Basic Detail).
export type Hydraulic = {
  catchmentKm2: number
  // Dicken's formula, Q = C x A^(3/4), A in km2, Q in cumec.
  peakDischarge: number
  // Length of weir from Q = 1.84 x L x h^(3/2), meter.
  weirLength: number
  // The weir length rounded UP to the next 0.50 m: used as the outlet length.
  outletLength: number
}

export type FarmPondResult = {
  quantities: FarmPondQuantities
  rows: QuantityRow[]
  hydraulic: Hydraulic
  // Bottom of the pond.
  sideOffset: number
  bottomLength: number
  bottomWidth: number
  // Names of Input Sheet values that are still empty.
  missing: string[]
}

function num(value: string): number {
  const number = Number(value)

  return Number.isFinite(number) ? number : 0
}

function percent(value: number): string {
  return `${Number(value.toFixed(2))} %`
}

// 6.78 -> 7, 7.2 -> 7.5, 7.9 -> 8, 7 -> 7.
export function roundUpHalf(value: number): number {
  return Math.ceil(round2(value * 2)) / 2
}

// Input Sheet values the quantities cannot be worked out without.
const requiredInputs: [keyof FarmPondInputs, string][] = [
  ['catchmentHa', 'Catchment area'],
  ['dickensC', "Dicken's coefficient"],
  ['flowHeight', 'Height of flow over weir'],
  ['topLength', 'Top length of pond'],
  ['topWidth', 'Top width of pond'],
  ['depth', 'Depth of pond'],
  ['sideSlope', 'Side slope'],
  ['deduction', 'Deduction quantity due to undulation'],
  ['labourPct', 'Excavation by labour'],
  ['bundLength', 'Length of bund'],
  ['dressingWidth', 'Bund dressing width'],
  ['dressingThickness', 'Dressing thickness'],
  ['soilTransportPct', 'Soil transportation required'],
  ['soilLeadKm', 'Soil transportation lead'],
  ['lift1Pct', 'Lift 1.5 to 3 m'],
  ['lift2Pct', 'Lift 3 to 4.5 m'],
  ['inletLength', 'Length of inlet'],
  ['inletWidth', 'Width of inlet'],
  ['inletDepth', 'Depth of inlet'],
  ['outletWidth', 'Width of outlet'],
  ['outletDepth', 'Depth of outlet'],
  ['pitchLength', 'Length of stone pitching'],
  ['pitchHeight', 'Height of stone pitching'],
  ['pitchThickness', 'Thickness of stone pitching'],
  ['transportPct', 'Stone transportation required'],
  ['leadKm', 'Stone transportation lead'],
]

export function calculateFarmPond(inputs: FarmPondInputs): FarmPondResult {
  const missing = requiredInputs
    .filter(([key]) => inputs[key].trim() === '')
    .map(([, label]) => label)

  const topLength = num(inputs.topLength)
  const topWidth = num(inputs.topWidth)
  const depth = num(inputs.depth)
  const slope = num(inputs.sideSlope)

  // ---- Weir design: Dicken's formula ----
  const catchmentKm2 = round2(num(inputs.catchmentHa) / 100)
  const peakDischarge = round2(num(inputs.dickensC) * catchmentKm2 ** 0.75)
  const flowHeight = num(inputs.flowHeight)
  const weirLength =
    flowHeight > 0
      ? round2(peakDischarge / (WEIR_COEFFICIENT * flowHeight ** 1.5))
      : 0
  const outletLength = roundUpHalf(weirLength)

  // ---- Shape of the pond ----
  const sideOffset = round2(depth * slope)
  const bottomLength = round2(topLength - 2 * sideOffset)
  const bottomWidth = round2(topWidth - 2 * sideOffset)
  const midLength = round2((topLength + bottomLength) / 2)
  const midWidth = round2((topWidth + bottomWidth) / 2)

  // ---- Survey and jungle clearance ----
  const surveyHalf = round2(topLength + topWidth)
  const survey = round2(2 * surveyHalf)
  const jungle = round2(topLength * topWidth)

  // ---- Excavation: prismoidal formula V = D / 6 x (A1 + 4 Am + A2) ----
  const topArea = round2(topLength * topWidth)
  const midArea = round2(midLength * midWidth)
  const bottomArea = round2(bottomLength * bottomWidth)
  const areaSum = round2(topArea + round2(4 * midArea) + bottomArea)
  const grossExcavation = round2((depth * areaSum) / 6)
  const deduction = num(inputs.deduction)
  const netExcavation = round2(grossExcavation - deduction)

  const labourFraction = num(inputs.labourPct) / 100
  const machineFraction = 1 - labourFraction

  const softFraction = num(inputs.softPct) / 100
  const hardFraction = num(inputs.hardPct) / 100
  const murrumFraction = num(inputs.murrumPct) / 100
  const rockFraction = num(inputs.rockPct) / 100
  const blastingFraction =
    1 - (softFraction + hardFraction + murrumFraction + rockFraction)

  const labourExcavation = round2(netExcavation * labourFraction)
  const softSoil = round2(labourExcavation * softFraction)
  const hardSoil = round2(labourExcavation * hardFraction)
  const murrum = round2(labourExcavation * murrumFraction)
  const disintegratedRock = round2(labourExcavation * rockFraction)
  const blastingRock = round2(labourExcavation * blastingFraction)
  const machineExcavation = round2(netExcavation * machineFraction)

  // ---- Dressing of bund ----
  const bundLength = num(inputs.bundLength)
  const dressingWidth = num(inputs.dressingWidth)
  const dressingThickness = num(inputs.dressingThickness)
  const dressing = round2(bundLength * dressingWidth * dressingThickness)

  // ---- Soil transportation and extra lift ----
  const soilTransportFraction = num(inputs.soilTransportPct) / 100
  const soilTransportation = round2(netExcavation * soilTransportFraction)
  const lift1Fraction = num(inputs.lift1Pct) / 100
  const lift2Fraction = num(inputs.lift2Pct) / 100
  const lift1 = round2(netExcavation * lift1Fraction)
  const lift2 = round2(netExcavation * lift2Fraction)

  // ---- Inlet and outlet stone ----
  const inletLength = num(inputs.inletLength)
  const inletWidth = num(inputs.inletWidth)
  const inletDepth = num(inputs.inletDepth)
  const outletWidth = num(inputs.outletWidth)
  const outletDepth = num(inputs.outletDepth)
  const inletStone = round2(inletLength * inletWidth * inletDepth)
  const outletStone = round2(outletLength * outletWidth * outletDepth)
  const extension = round2(round2(inletStone + outletStone) * EXTENSION)
  const stone = round2(inletStone + outletStone + extension)

  // ---- Stone pitching at bund ----
  const pitchLength = num(inputs.pitchLength)
  const pitchHeight = num(inputs.pitchHeight)
  const pitchThickness = num(inputs.pitchThickness)
  const pitchArea = round2(pitchLength * pitchHeight)
  const pitching = round2(pitchArea * pitchThickness)

  const transportFraction = num(inputs.transportPct) / 100
  const stoneTransportation = round2(
    round2(stone + pitching) * transportFraction
  )

  const rows: QuantityRow[] = [
    {
      key: 'survey',
      sr: '1',
      item: 'Catchment area survey, levelling along ridge line and cross sections',
      kind: 'line',
      nos: '2',
      unit: 'Running meter',
      length: surveyHalf,
      quantity: survey,
    },
    {
      key: 'jungle',
      sr: '2',
      item: 'Jungle clearance including uprooting of rank vegetation, grass, brush wood, saplings and tree not exceeding 30cm girth and removing not exceeding 50meters outside the periphery of the area cleared.',
      kind: 'line',
      nos: '1',
      unit: 'Square meter',
      length: topLength,
      width: topWidth,
      quantity: jungle,
    },
    {
      key: 'excavation-heading',
      sr: '3',
      item: 'Excavation for Farm Pond (Prismoidal formula: Volume = Depth / 6 x (Top area + 4 x Area at mid depth + Bottom area))',
      kind: 'heading',
    },
    {
      key: 'top-area',
      sr: '3.1',
      item: 'Top area of pond (A1)',
      kind: 'line',
      nos: '1',
      unit: 'Square meter',
      length: topLength,
      width: topWidth,
      quantity: topArea,
    },
    {
      key: 'mid-area',
      sr: '3.2',
      item: 'Area of pond at mid depth (Am) (average length x average width)',
      kind: 'line',
      nos: '1',
      unit: 'Square meter',
      length: midLength,
      width: midWidth,
      quantity: midArea,
    },
    {
      key: 'bottom-area',
      sr: '3.3',
      item: 'Bottom area of pond (A2) (each side is pulled in by depth x slope)',
      kind: 'line',
      nos: '1',
      unit: 'Square meter',
      length: bottomLength,
      width: bottomWidth,
      quantity: bottomArea,
    },
    {
      key: 'gross-excavation',
      sr: '3.4',
      item: 'Excavation of Farm Pond (Depth / 6 x (A1 + 4 x Am + A2))',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      height: depth,
      quantity: grossExcavation,
    },
    {
      key: 'deduction',
      sr: '3.5',
      item: 'Deduction quantity due to undulation / other excavation',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: deduction,
    },
    {
      key: 'net-excavation',
      sr: '',
      item: 'Net Quantity for Excavation',
      kind: 'total',
      unit: 'Cubic meter',
      quantity: netExcavation,
    },
    {
      key: 'labour',
      sr: '4',
      item: 'Excavation with Labour',
      kind: 'line',
      nos: percent(labourFraction * 100),
      unit: 'Cubic meter',
      quantity: labourExcavation,
    },
    {
      key: 'soft',
      sr: '4.1',
      item: 'Loose or soft soil for Tank Work',
      kind: 'line',
      nos: percent(softFraction * 100),
      unit: 'Cubic meter',
      quantity: softSoil,
    },
    {
      key: 'hard',
      sr: '4.2',
      item: 'Dense or hard soil for Tank Work',
      kind: 'line',
      nos: percent(hardFraction * 100),
      unit: 'Cubic meter',
      quantity: hardSoil,
    },
    {
      key: 'murrum',
      sr: '4.3',
      item: 'Hard moorum for Tank Work',
      kind: 'line',
      nos: percent(murrumFraction * 100),
      unit: 'Cubic meter',
      quantity: murrum,
    },
    {
      key: 'rock',
      sr: '4.4',
      item: 'Disintegrated or soft rock (not requiring blasting) for Tank Work',
      kind: 'line',
      nos: percent(rockFraction * 100),
      unit: 'Cubic meter',
      quantity: disintegratedRock,
    },
    {
      key: 'blasting',
      sr: '4.5',
      item: 'Hard rock requiring blasting for Tank Work',
      kind: 'line',
      nos: percent(blastingFraction * 100),
      unit: 'Cubic meter',
      quantity: blastingRock,
    },
    {
      key: 'machine',
      sr: '5',
      item: 'Excavation with Machine',
      kind: 'line',
      nos: percent(machineFraction * 100),
      unit: 'Cubic meter',
      quantity: machineExcavation,
    },
    {
      key: 'machine-work',
      sr: '5.1',
      item: 'Earth work in excavation by mechanical means (Hydraulic excavator) / manual means over areas (exceeding 30cm in depth. 1.5m in width as well as 10 sqm on plan) including dressing of sides and ramming of bottom disposal of excavated earth, lead up to 50m and lift up to 1.5m, disposed earth to be levelled and neatly dressed. (No extra lift is payable if work is done by mechanical means). Ordinary Soil',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: machineExcavation,
    },
    {
      key: 'dressing',
      sr: '6',
      item: 'Spreading dressing, breaking of clods of ploughed earth upto 20m lead and lift upto 1.5m disposed soil to be leveled and neatly dressed. (Dressing of bund)',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: bundLength,
      width: dressingWidth,
      height: dressingThickness,
      quantity: dressing,
    },
    {
      key: 'soil-transport',
      sr: '7',
      item: 'Soil Transportation',
      kind: 'line',
      nos: percent(soilTransportFraction * 100),
      unit: 'Cubic meter',
      quantity: soilTransportation,
    },
    {
      key: 'soil-lead',
      sr: '7.1',
      item: 'Lead in Km',
      kind: 'line',
      nos: String(num(inputs.soilLeadKm)),
      unit: 'Km',
      quantity: soilTransportation,
    },
    {
      key: 'lift-heading',
      sr: '8',
      item: 'Extra for every additional lift for filling of soil (hearting/casing etc.)',
      kind: 'heading',
    },
    {
      key: 'lift1',
      sr: '8.1',
      item: 'Lift from 1.5 to 3 m',
      kind: 'line',
      nos: percent(lift1Fraction * 100),
      unit: 'Cubic meter',
      quantity: lift1,
    },
    {
      key: 'lift2',
      sr: '8.2',
      item: 'Lift from 3 to 4.5 m',
      kind: 'line',
      nos: percent(lift2Fraction * 100),
      unit: 'Cubic meter',
      quantity: lift2,
    },
    {
      key: 'inout-heading',
      sr: '9',
      item: 'Construction of Inlet and Outlet',
      kind: 'heading',
    },
    {
      key: 'inlet',
      sr: '9.1',
      item: 'Inlet',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: inletLength,
      width: inletWidth,
      height: inletDepth,
      quantity: inletStone,
    },
    {
      key: 'outlet',
      sr: '9.2',
      item: "Outlet (length from Dicken's formula, rounded up to 0.50 m)",
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: outletLength,
      width: outletWidth,
      height: outletDepth,
      quantity: outletStone,
    },
    {
      key: 'extension',
      sr: '9.3',
      item: 'Both side extension of inlet and outlet (15% of total quantity of inlet and outlet)',
      kind: 'line',
      nos: '15 %',
      unit: 'Cubic meter',
      quantity: extension,
    },
    {
      key: 'stone-total',
      sr: '',
      item: 'Total Qty',
      kind: 'total',
      unit: 'Cubic meter',
      quantity: stone,
    },
    {
      key: 'collection',
      sr: '10',
      item: 'Collection of boulders at source (maximum size 0.014cum) without quarrying i.e. picked up boulders',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: stone,
    },
    {
      key: 'stacking',
      sr: '11',
      item: 'Stacking without boxing, Masonry stones, pitching stones or boulders',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: stone,
    },
    {
      key: 'pitching',
      sr: '12',
      item: 'Stone pitching at Bund (dry stone picked up boulder pitching) (length x height x thickness)',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: pitchLength,
      width: pitchHeight,
      height: pitchThickness,
      quantity: pitching,
    },
    {
      key: 'stone-transport',
      sr: '13',
      item: 'Transportation of stone (inlet, outlet and pitching stone)',
      kind: 'line',
      nos: percent(transportFraction * 100),
      unit: 'Cubic meter',
      quantity: stoneTransportation,
    },
    {
      key: 'stone-lead',
      sr: '13.1',
      item: 'Lead in Km',
      kind: 'line',
      nos: String(num(inputs.leadKm)),
      unit: 'Km',
      quantity: stoneTransportation,
    },
  ]

  return {
    quantities: {
      survey,
      jungle,
      grossExcavation,
      netExcavation,
      labourExcavation,
      softSoil,
      hardSoil,
      murrum,
      disintegratedRock,
      blastingRock,
      machineExcavation,
      dressing,
      soilTransportation,
      lift1,
      lift2,
      stone,
      pitching,
      stoneTransportation,
    },
    rows,
    hydraulic: { catchmentKm2, peakDischarge, weirLength, outletLength },
    sideOffset,
    bottomLength,
    bottomWidth,
    missing,
  }
}
