import type { FarmBundingInputs } from './farmBundingInputs'
import { round2 } from '../../components/rounding'

// Calculations of the Earthen Farm Bunding estimate, from the Input Sheet.
// The Quantity Sheet shows these rows. The Abstract (later) multiplies the
// same quantities by the SOR rates, so both always agree.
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

export type FarmBundingQuantities = {
  survey: number
  totalExcavation: number
  labourExcavation: number
  softSoil: number
  hardSoil: number
  murrum: number
  disintegratedRock: number
  machineExcavation: number
  outletStone: number
  extraStone: number
  transportation: number
}

export type FarmBundingResult = {
  quantities: FarmBundingQuantities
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
const requiredInputs: [keyof FarmBundingInputs, string][] = [
  ['totalLength', 'Total length of bund'],
  ['topWidth', 'Top width of bund'],
  ['usSlope', 'Upstream slope'],
  ['dsSlope', 'Downstream slope'],
  ['height', 'Height of bund'],
  ['labourPct', 'Excavation by labour'],
  ['outletNumber', 'Number of outlets'],
  ['outletLength', 'Outlet length'],
  ['outletTopWidth', 'Outlet top width'],
  ['outletBottomWidth', 'Outlet bottom width'],
  ['outletHeight', 'Outlet height'],
  ['transportPct', 'Transportation required'],
  ['leadKm', 'Lead'],
]

export function calculateFarmBunding(
  inputs: FarmBundingInputs
): FarmBundingResult {
  const missing = requiredInputs
    .filter(([key]) => inputs[key].trim() === '')
    .map(([, label]) => label)

  const length = num(inputs.totalLength)
  const topWidth = num(inputs.topWidth)
  const usSlope = num(inputs.usSlope)
  const dsSlope = num(inputs.dsSlope)
  const height = num(inputs.height)

  // Average width of the bund section.
  const averageWidth = round2((height * (usSlope + dsSlope) + 2 * topWidth) / 2)

  const labourFraction = num(inputs.labourPct) / 100
  const machineFraction = 1 - labourFraction

  const softFraction = num(inputs.softPct) / 100
  const hardFraction = num(inputs.hardPct) / 100
  const murrumFraction = num(inputs.murrumPct) / 100
  const rockFraction = 1 - (softFraction + hardFraction + murrumFraction)

  const survey = length
  const totalExcavation = round2(length * averageWidth * height)
  const labourExcavation = round2(totalExcavation * labourFraction)
  const softSoil = round2(labourExcavation * softFraction)
  const hardSoil = round2(labourExcavation * hardFraction)
  const murrum = round2(labourExcavation * murrumFraction)
  const disintegratedRock = round2(labourExcavation * rockFraction)
  const machineExcavation = round2(totalExcavation * machineFraction)

  const outletNumber = num(inputs.outletNumber)
  const outletLength = num(inputs.outletLength)
  const outletWidth = round2(
    (num(inputs.outletTopWidth) + num(inputs.outletBottomWidth)) / 2
  )
  const outletHeight = num(inputs.outletHeight)

  const outletStone = round2(
    outletHeight * outletWidth * outletLength * outletNumber
  )

  // 15% extra stone is added for keying and surplus weir. It is carried
  // (transported) but not stacked or collected again.
  const extraStone = round2(outletStone * 0.15)

  const transportFraction = num(inputs.transportPct) / 100
  const transportation = round2((extraStone + outletStone) * transportFraction)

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
      key: 'bund-heading',
      sr: '2',
      item: 'Construction of Earthen farm bund',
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
      height,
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
      item: 'Earth work in excavation by mechanical means (Hydraulic excavator) / manual means over areas (exceeding 30cm in depth. 1.5m in width as well as 10 sqm on plan) including dressing of sides and ramming of bottom disposal of excavated earth, lead up to 50m and lift up to 1.5m, disposed earth to be levelled and neatly dressed. (No extra lift is payable if work is done by mechanical means)',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: machineExcavation,
    },
    {
      key: 'outlet',
      sr: '5',
      item: 'Construction of Stone Outlet',
      kind: 'line',
      nos: String(Number(outletNumber.toFixed(2))),
      unit: 'Cubic meter',
      length: outletLength,
      width: outletWidth,
      height: outletHeight,
      quantity: outletStone,
    },
    {
      key: 'stacking',
      sr: '5.1',
      item: 'Stacking without boxing,\nMasonry stones, pitching stones or boulders',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: outletStone,
    },
    {
      key: 'collection',
      sr: '5.2',
      item: 'Collection of pitching stones size 20 to 25cm and not less then 0.021cum (without dressing)\nBlack trap Basalt or granite',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: outletStone,
    },
    {
      key: 'extra-stone',
      sr: '5.3',
      item: 'Add 15% extra stone of superstructure stone for Keying and surplus weir construction.',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: extraStone,
    },
    {
      key: 'transport',
      sr: '6',
      item: 'Transportation rates for different construction materials. Boulders, Laterite, rubble pitching stones and excavated hard rock.',
      kind: 'line',
      nos: percent(transportFraction * 100),
      unit: 'Cubic meter',
      quantity: transportation,
    },
    {
      key: 'lead',
      sr: '6.1',
      item: 'Lead in Km',
      kind: 'line',
      nos: `${Number(num(inputs.leadKm).toFixed(2))} km`,
      unit: 'Cubic meter',
      quantity: transportation,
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
      outletStone,
      extraStone,
      transportation,
    },
    rows,
    missing,
  }
}