import type { NaalaTrainingInputs } from './naalaTrainingInputs'
import { round2 } from '../../components/rounding'

// Calculations of the Naala Training estimate, from the Input Sheet.
// The Quantity Sheet shows these rows. The Abstract multiplies the same
// quantities by the SOR rates, so both always agree.
//
// All percentages are typed as 0-100 on the Input Sheet and used here as
// fractions (80 means 0.80).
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

export type NaalaTrainingQuantities = {
  siteClearance: number
  totalExcavation: number
  labourExcavation: number
  softSoil: number
  hardSoil: number
  murrum: number
  disintegratedRock: number
  blastingRock: number
  machineExcavation: number
  transportation: number
}

export type NaalaTrainingResult = {
  quantities: NaalaTrainingQuantities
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
const requiredInputs: [keyof NaalaTrainingInputs, string][] = [
  ['leftLength', 'Length of treatment, left side'],
  ['leftWidth', 'Width of treatment, left side'],
  ['leftDepth', 'Average depth of treatment, left side'],
  ['rightLength', 'Length of treatment, right side'],
  ['rightWidth', 'Width of treatment, right side'],
  ['rightDepth', 'Average depth of treatment, right side'],
  ['labourPct', 'Excavation by labour'],
  ['transportPct', 'Transportation required'],
  ['leadKm', 'Lead'],
]

export function calculateNaalaTraining(
  inputs: NaalaTrainingInputs
): NaalaTrainingResult {
  const missing = requiredInputs
    .filter(([key]) => inputs[key].trim() === '')
    .map(([, label]) => label)

  const leftLength = num(inputs.leftLength)
  const leftWidth = num(inputs.leftWidth)
  const leftDepth = num(inputs.leftDepth)
  const rightLength = num(inputs.rightLength)
  const rightWidth = num(inputs.rightWidth)
  const rightDepth = num(inputs.rightDepth)

  const labourFraction = num(inputs.labourPct) / 100
  const machineFraction = 1 - labourFraction

  const softFraction = num(inputs.softPct) / 100
  const hardFraction = num(inputs.hardPct) / 100
  const murrumFraction = num(inputs.murrumPct) / 100
  const rockFraction = num(inputs.rockPct) / 100
  const blastingFraction = Math.max(
    0,
    1 - (softFraction + hardFraction + murrumFraction + rockFraction)
  )

  // Site clearance: each side is cleared over its own length and width.
  const clearLeft = round2(leftLength * leftWidth)
  const clearRight = round2(rightLength * rightWidth)
  const siteClearance = round2(clearLeft + clearRight)

  const excavationLeft = round2(leftLength * leftWidth * leftDepth)
  const excavationRight = round2(rightLength * rightWidth * rightDepth)
  const totalExcavation = round2(excavationLeft + excavationRight)

  const labourExcavation = round2(totalExcavation * labourFraction)
  const softSoil = round2(labourExcavation * softFraction)
  const hardSoil = round2(labourExcavation * hardFraction)
  const murrum = round2(labourExcavation * murrumFraction)
  const disintegratedRock = round2(labourExcavation * rockFraction)
  const blastingRock = round2(labourExcavation * blastingFraction)
  const machineExcavation = round2(totalExcavation * machineFraction)

  const transportFraction = num(inputs.transportPct) / 100
  const transportation = round2(totalExcavation * transportFraction)

  const rows: QuantityRow[] = [
    {
      key: 'clearance-heading',
      sr: '1',
      item: 'Site Clearance',
      kind: 'heading',
    },
    {
      key: 'clearance-left',
      sr: '1.1',
      item: 'Jungle clearance including uprooting of rank vegetation, grass, brush wood, saplings and tree not exceeding 30cm girth and removing not exceeding 50 meters outside the periphery of the area cleared. (Left side)',
      kind: 'line',
      nos: '1',
      unit: 'Square meter',
      length: leftLength,
      width: leftWidth,
      quantity: clearLeft,
    },
    {
      key: 'clearance-right',
      sr: '1.2',
      item: 'Jungle clearance including uprooting of rank vegetation, grass, brush wood, saplings and tree not exceeding 30cm girth and removing not exceeding 50 meters outside the periphery of the area cleared. (Right side)',
      kind: 'line',
      nos: '1',
      unit: 'Square meter',
      length: rightLength,
      width: rightWidth,
      quantity: clearRight,
    },
    {
      key: 'clearance-total',
      sr: '',
      item: 'Total Site Clearance',
      kind: 'total',
      unit: 'Square meter',
      quantity: siteClearance,
    },
    {
      key: 'excavation-heading',
      sr: '2',
      item: 'Earth work in bulk excavation (exceeding 30cm in depth, 1.5m in width as well as 10sqm on plan) including disposal of excavated soil lead upto 20m and lift upto 1.5m, disposed soil to be levelled and neatly dressed.',
      kind: 'heading',
    },
    {
      key: 'excavation-left',
      sr: '2.1',
      item: 'Nala Treatment / deepening / desilting - Left side',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: leftLength,
      width: leftWidth,
      height: leftDepth,
      quantity: excavationLeft,
    },
    {
      key: 'excavation-right',
      sr: '2.2',
      item: 'Nala Treatment / deepening / desilting - Right side',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: rightLength,
      width: rightWidth,
      height: rightDepth,
      quantity: excavationRight,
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
      key: 'blasting',
      sr: '3.5',
      item: 'Hard rock requiring blasting for Tank Work',
      kind: 'line',
      nos: percent(blastingFraction * 100),
      unit: 'Cubic meter',
      quantity: blastingRock,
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
      item: 'Earth work in excavation by mechanical means (Hydraulic excavator) / manual means over areas (exceeding 30cm in depth. 1.5m in width as well as 10 sqm on plan) including dressing of sides and ramming of bottom disposal of excavated earth, lead up to 50m and lift up to 1.5m, disposed earth to be levelled and neatly dressed. (No extra lift is payable if work is done by mechanical means)',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: machineExcavation,
    },
    {
      key: 'transport',
      sr: '5',
      item: 'Transportation of excavated material',
      kind: 'line',
      nos: percent(transportFraction * 100),
      unit: 'Cubic meter',
      quantity: transportation,
    },
    {
      key: 'lead',
      sr: '5.1',
      item: 'Lead in Km',
      kind: 'line',
      nos: `${Number(num(inputs.leadKm).toFixed(2))} km`,
      unit: 'Cubic meter',
      quantity: transportation,
    },
  ]

  return {
    quantities: {
      siteClearance,
      totalExcavation,
      labourExcavation,
      softSoil,
      hardSoil,
      murrum,
      disintegratedRock,
      blastingRock,
      machineExcavation,
      transportation,
    },
    rows,
    missing,
  }
}
