import type { DiversionDrainInputs } from './diversionDrainInputs'
import { round2 } from '../../components/rounding'

// Calculations of the Diversion Drain estimate, from the Input Sheet.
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

export type DiversionDrainQuantities = {
  survey: number
  totalExcavation: number
  labourExcavation: number
  softSoil: number
  hardSoil: number
  murrum: number
  disintegratedRock: number
  machineExcavation: number
}

export type DiversionDrainResult = {
  quantities: DiversionDrainQuantities
  rows: QuantityRow[]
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
const requiredInputs: [keyof DiversionDrainInputs, string][] = [
  ['totalLength', 'Total length of diversion drain'],
  ['topWidth', 'Top width of diversion drain'],
  ['bottomWidth', 'Bottom width of diversion drain'],
  ['depth', 'Depth of diversion drain'],
  ['labourPct', 'Excavation by labour'],
]

export function calculateDiversionDrain(
  inputs: DiversionDrainInputs
): DiversionDrainResult {
  const missing = requiredInputs
    .filter(([key]) => inputs[key].trim() === '')
    .map(([, label]) => label)

  const length = num(inputs.totalLength)
  const depth = num(inputs.depth)

  // Average width of the drain section (top and bottom width).
  const averageWidth = round2(
    (num(inputs.topWidth) + num(inputs.bottomWidth)) / 2
  )

  const labourFraction = num(inputs.labourPct) / 100
  const machineFraction = 1 - labourFraction

  const softFraction = num(inputs.softPct) / 100
  const hardFraction = num(inputs.hardPct) / 100
  const murrumFraction = num(inputs.murrumPct) / 100
  const rockFraction = 1 - (softFraction + hardFraction + murrumFraction)

  const survey = length
  const totalExcavation = round2(length * averageWidth * depth)
  const labourExcavation = round2(totalExcavation * labourFraction)
  const softSoil = round2(labourExcavation * softFraction)
  const hardSoil = round2(labourExcavation * hardFraction)
  const murrum = round2(labourExcavation * murrumFraction)
  const disintegratedRock = round2(labourExcavation * rockFraction)
  const machineExcavation = round2(totalExcavation * machineFraction)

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
      key: 'drain-heading',
      sr: '2',
      item: 'Construction of Diversion Drain',
      kind: 'heading',
    },
    {
      key: 'bulk-excavation',
      sr: '2.1',
      item: 'Earth work in bulk excavation (exceeding 30cm in depth, 1.5m in width as well as 10sqm on plan) including disposal of excavated soil lead upto 20m and lift upto 1.5m, disposed soil to be levelled and neatly dressed.',
      kind: 'line',
      unit: 'Cubic meter',
      length,
      width: averageWidth,
      height: depth,
      quantity: totalExcavation,
    },
    {
      key: 'total-excavation',
      sr: '',
      item: 'Total Excavation',
      kind: 'total',
      unit: 'Cubic meter',
      quantity: totalExcavation,
    },
    {
      key: 'labour',
      sr: '3',
      item: 'Excavation with Labour',
      kind: 'line',
      nos: percent(labourFraction * 100),
      unit: 'Cubic meter',
      quantity: labourExcavation,
    },
    {
      key: 'soft',
      sr: '3.1',
      item: 'Loose or soft soil for Tank Work',
      kind: 'line',
      nos: percent(softFraction * 100),
      unit: 'Cubic meter',
      quantity: softSoil,
    },
    {
      key: 'hard',
      sr: '3.2',
      item: 'Dense or hard soil for Tank Work',
      kind: 'line',
      nos: percent(hardFraction * 100),
      unit: 'Cubic meter',
      quantity: hardSoil,
    },
    {
      key: 'murrum',
      sr: '3.3',
      item: 'Hard moorum for Tank Work',
      kind: 'line',
      nos: percent(murrumFraction * 100),
      unit: 'Cubic meter',
      quantity: murrum,
    },
    {
      key: 'rock',
      sr: '3.4',
      item: 'Disintegrated or soft rock (not requiring blasting) for Tank Work',
      kind: 'line',
      nos: percent(rockFraction * 100),
      unit: 'Cubic meter',
      quantity: disintegratedRock,
    },
    {
      key: 'machine',
      sr: '4',
      item: 'Excavation with Machine',
      kind: 'line',
      nos: percent(machineFraction * 100),
      unit: 'Cubic meter',
      quantity: machineExcavation,
    },
    {
      key: 'machine-work',
      sr: '4.1',
      item: 'Earth work in excavation by mechanical means (Hydraulic excavator) / manual means over areas (exceeding 30cm in depth. 1.5m in width as well as 10 sqm on plan) including dressing of sides and ramming of bottom disposal of excavated earth, lead up to 50m and lift up to 1.5m, disposed earth to be levelled and neatly dressed. (No extra lift is payable if work is done by mechanical means) All kinds of soil',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: machineExcavation,
    },
  ]

  return {
    quantities: {
      survey,
      totalExcavation,
      labourExcavation,
      softSoil,
      hardSoil,
      murrum,
      disintegratedRock,
      machineExcavation,
    },
    rows,
    missing,
  }
}
