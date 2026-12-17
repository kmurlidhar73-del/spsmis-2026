import type { StoneFarmBundingInputs } from './stoneFarmBundingInputs'
import type { QuantityRow } from '../earthen-farm-bunding/farmBundingCalc'
import { round2 } from '../../components/rounding'

// Calculations of the Stone Farm Bunding estimate, from the Input Sheet.
// The Quantity Sheet shows these rows. The Abstract (later) multiplies the
// same quantities by the SOR rates, so both always agree.
//
// Stone farm bund: survey along the bund, then the stone work itself
// (length x average width x height), which is stacked and collected.
// There is no excavation, no outlet and no transportation in this estimate.

export type { QuantityRow }

export type StoneFarmBundingQuantities = {
  survey: number
  // Stone in the bund, in cubic metres. Stacking and collection use the same.
  stone: number
}

export type StoneFarmBundingResult = {
  quantities: StoneFarmBundingQuantities
  rows: QuantityRow[]
  // Section figures the Drawing and Basic Detail can also show.
  averageWidth: number
  bottomWidth: number
  // Names of Input Sheet values that are still empty.
  missing: string[]
}

function num(value: string): number {
  const number = Number(value)

  return Number.isFinite(number) ? number : 0
}

// Input Sheet values the quantities cannot be worked out without.
const requiredInputs: [keyof StoneFarmBundingInputs, string][] = [
  ['totalLength', 'Total length of bund'],
  ['topWidth', 'Top width of bund'],
  ['usSlope', 'Upstream slope'],
  ['dsSlope', 'Downstream slope'],
  ['height', 'Height of bund'],
]

export function calculateStoneFarmBunding(
  inputs: StoneFarmBundingInputs
): StoneFarmBundingResult {
  const missing = requiredInputs
    .filter(([key]) => inputs[key].trim() === '')
    .map(([, label]) => label)

  const length = num(inputs.totalLength)
  const topWidth = num(inputs.topWidth)
  const usSlope = num(inputs.usSlope)
  const dsSlope = num(inputs.dsSlope)
  const height = num(inputs.height)

  // Bottom width and average width of the bund section.
  // Every calculated number is rounded to 2 decimals at once, and the next
  // step uses the rounded number (see components/rounding.ts).
  const bottomWidth = round2(topWidth + (usSlope + dsSlope) * height)
  const averageWidth = round2((topWidth + bottomWidth) / 2)

  const survey = length
  const stone = round2(length * averageWidth * height)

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
      key: 'bund',
      sr: '2',
      item: 'Construction of Stone Farm Bund',
      kind: 'line',
      unit: 'Cubic meter',
      length,
      width: averageWidth,
      height,
      quantity: stone,
    },
    {
      key: 'stacking',
      sr: '2.1',
      item: 'Stacking without boxing,\nMasonry stones, pitching stones or boulders',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: stone,
    },
    {
      key: 'collection',
      sr: '2.2',
      // Wording follows SOR task 63.18.13.2. To be confirmed by MITAN.
      item: 'Collection of pitching stones size 20 to 25cm and not less then 0.021cum (without dressing)\nBlack trap Basalt or granite',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: stone,
    },
  ]

  return {
    quantities: { survey, stone },
    rows,
    averageWidth,
    bottomWidth,
    missing,
  }
}
