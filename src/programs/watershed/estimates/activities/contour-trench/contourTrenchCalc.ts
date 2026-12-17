import type { ContourTrenchInputs } from './contourTrenchInputs'
import { round2 } from '../../components/rounding'

// Calculations of the Contour Trench estimate, from the Input Sheet.
// The Quantity Sheet shows these rows. The Abstract multiplies the same
// quantities by the SOR rates, so both always agree.
//
// All percentages are typed as 0-100 on the Input Sheet and used here as
// fractions (70 means 0.70).
//
// Every calculated number is rounded to 2 decimals at once, and the next
// step uses the rounded number (see components/rounding.ts).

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

export type ContourTrenchQuantities = {
  survey: number
  totalExcavation: number
  softSoil: number
  hardSoil: number
  murrum: number
  disintegratedRock: number
}

export type ContourTrenchResult = {
  quantities: ContourTrenchQuantities
  rows: QuantityRow[]
  // Total length of all trenches = trenches per ha x net area x average length.
  totalLength: number
  totalTrenches: number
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

// Input Sheet values the quantities cannot be worked out without.
const requiredInputs: [keyof ContourTrenchInputs, string][] = [
  ['netAreaHa', 'Net treatable area'],
  ['trenchesPerHa', 'Number of trenches per ha'],
  ['avgLength', 'Average length of trench'],
  ['topWidth', 'Top width of contour trench'],
  ['bottomWidth', 'Bottom width of contour trench'],
  ['depth', 'Depth of contour trench'],
]

// Total length of the trenches (meter), rounded to 2 decimals.
export function contourTrenchTotalLength(inputs: ContourTrenchInputs): number {
  return round2(
    num(inputs.trenchesPerHa) * num(inputs.netAreaHa) * num(inputs.avgLength)
  )
}

export function calculateContourTrench(inputs: ContourTrenchInputs): ContourTrenchResult {
  const missing = requiredInputs
    .filter(([key]) => inputs[key].trim() === '')
    .map(([, label]) => label)

  const length = contourTrenchTotalLength(inputs)
  const totalTrenches = round2(
    num(inputs.trenchesPerHa) * num(inputs.netAreaHa)
  )
  const depth = num(inputs.depth)

  // Average width of the trench section (top and bottom width).
  const averageWidth = round2(
    (num(inputs.topWidth) + num(inputs.bottomWidth)) / 2
  )

  const softFraction = num(inputs.softPct) / 100
  const hardFraction = num(inputs.hardPct) / 100
  const murrumFraction = num(inputs.murrumPct) / 100
  const rockFraction = 1 - (softFraction + hardFraction + murrumFraction)

  const survey = length
  const totalExcavation = round2(length * averageWidth * depth)
  const softSoil = round2(totalExcavation * softFraction)
  const hardSoil = round2(totalExcavation * hardFraction)
  const murrum = round2(totalExcavation * murrumFraction)
  const disintegratedRock = round2(totalExcavation * rockFraction)

  const rows: QuantityRow[] = [
    {
      key: 'survey',
      sr: '1',
      item: 'Catchment area survey\nLevelling along ridge line and cross sections',
      kind: 'line',
      nos: '1',
      unit: 'Running Meter',
      length,
      quantity: survey,
    },
    {
      key: 'bulk-excavation',
      sr: '2',
      item: 'Earth work in bulk excavation (exceeding 30cm in depth, 1.5m in width as well as 10sqm on plan) including disposal of excavated soil lead upto 20m and lift upto 1.5m, disposed soil to be levelled and neatly dressed.',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length,
      width: averageWidth,
      height: depth,
      quantity: totalExcavation,
    },
    {
      key: 'soft',
      sr: '2.1',
      item: 'Loose or soft soil for Tank Work',
      kind: 'line',
      nos: percent(softFraction * 100),
      unit: 'Cubic meter',
      quantity: softSoil,
    },
    {
      key: 'hard',
      sr: '2.2',
      item: 'Dense or hard soil for Tank Work',
      kind: 'line',
      nos: percent(hardFraction * 100),
      unit: 'Cubic meter',
      quantity: hardSoil,
    },
    {
      key: 'murrum',
      sr: '2.3',
      item: 'Hard moorum for Tank Work',
      kind: 'line',
      nos: percent(murrumFraction * 100),
      unit: 'Cubic meter',
      quantity: murrum,
    },
    {
      key: 'rock',
      sr: '2.4',
      item: 'Disintegrated or soft rock (not requiring blasting) for Tank Work',
      kind: 'line',
      nos: percent(rockFraction * 100),
      unit: 'Cubic meter',
      quantity: disintegratedRock,
    },
  ]

  return {
    quantities: {
      survey,
      totalExcavation,
      softSoil,
      hardSoil,
      murrum,
      disintegratedRock,
    },
    rows,
    totalLength: length,
    totalTrenches,
    missing,
  }
}
