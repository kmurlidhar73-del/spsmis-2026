import type { BoulderCheckInputs } from './boulderCheckInputs'
import { round2 } from '../../components/rounding'

// Calculations of the Boulder Check estimate, from the Input Sheet.
// The Quantity Sheet shows these rows. The Abstract multiplies the same
// quantities by the SOR rates, so both always agree.
//
// All percentages are typed as 0-100 on the Input Sheet and used here as
// fractions (80 means 0.80).
//
// Every calculated number is rounded to 2 decimals at once, and the next
// step uses the rounded number (see components/rounding.ts).
//
// All quantities are for ONE Boulder Check. The Abstract multiplies the
// cost of one Boulder Check by the number of Boulder Checks.

// Jungle clearance goes this far beyond the base width of the Boulder Check
// (meter, in total).
export const CLEARANCE_EXTRA = 0.5

// Foundation trenches: one at the upstream side and one at the downstream
// side, to anchor the boulders against flood. Fixed.
export const FOUNDATION_TRENCHES = 2

// Extra stone for keying and surplus weir construction (15%).
export const EXTRA_STONE_FRACTION = 0.15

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

// One row of the volume table (from the Measurement Sheet readings).
export type VolumeRow = {
  key: string
  sr: string
  chainage: number
  height: number
  baseWidth: number
  crossSection: number
  // The first reading has no section before it, so these stay empty.
  averageCrossSection: number | null
  length: number | null
  volume: number | null
}

export type BoulderCheckQuantities = {
  jungle: number
  excavation: number
  softSoil: number
  hardSoil: number
  murrum: number
  disintegratedRock: number
  stone: number
  extraStone: number
  transportation: number
}

export type BoulderCheckResult = {
  quantities: BoulderCheckQuantities
  rows: QuantityRow[]
  volumeRows: VolumeRow[]
  totalVolume: number
  // Taken from the Measurement Sheet.
  length: number
  maxHeight: number
  baseWidth: number
  clearanceWidth: number
  // Names of Input Sheet values that are still empty or not right.
  missing: string[]
}

function num(value: string): number {
  const number = Number(value)

  return Number.isFinite(number) ? number : 0
}

function percent(value: number): string {
  return `${Number(value.toFixed(2))} %`
}

export type Point = { chainage: number; height: number }

// The readings that can be used. A row left completely empty is ignored.
// Returns the points and a problem text (or null when the readings are fine).
export function readingPoints(inputs: BoulderCheckInputs): {
  points: Point[]
  problem: string | null
} {
  const points: Point[] = []
  let problem: string | null = null

  for (const row of inputs.readings) {
    const chainage = row.chainage.trim()
    const height = row.height.trim()

    if (chainage === '' && height === '') continue

    if (chainage === '' || height === '') {
      problem = 'Fill both Chainage and Height in every Measurement Sheet row.'
      continue
    }

    const chainageNumber = Number(chainage)
    const heightNumber = Number(height)

    if (!Number.isFinite(chainageNumber) || !Number.isFinite(heightNumber)) {
      problem = 'Chainage and Height must be numbers.'
      continue
    }

    points.push({ chainage: chainageNumber, height: heightNumber })
  }

  if (problem === null) {
    for (let index = 1; index < points.length; index += 1) {
      if (points[index].chainage <= points[index - 1].chainage) {
        problem = 'Chainage must be more than the chainage of the row above.'
        break
      }
    }
  }

  return { points, problem }
}

// Input Sheet values the quantities cannot be worked out without.
const requiredInputs: [keyof BoulderCheckInputs, string][] = [
  ['topWidth', 'Top width of Boulder Check'],
  ['usSlope', 'Upstream slope'],
  ['dsSlope', 'Downstream slope'],
  ['foundationDepth', 'Depth of foundation trench'],
  ['foundationWidth', 'Width of foundation trench'],
  ['numberOfChecks', 'Number of Boulder Checks'],
  ['transportPct', 'Transportation required'],
  ['leadKm', 'Lead'],
]

export function calculateBoulderCheck(
  inputs: BoulderCheckInputs
): BoulderCheckResult {
  const missing = requiredInputs
    .filter(([key]) => String(inputs[key]).trim() === '')
    .map(([, label]) => label)

  const { points, problem } = readingPoints(inputs)

  if (problem !== null) {
    missing.push(`Measurement Sheet (${problem.replace(/\.$/, '')})`)
  } else if (points.length < 2) {
    missing.push('Measurement Sheet (at least two readings)')
  }

  const top = num(inputs.topWidth)
  const us = num(inputs.usSlope)
  const ds = num(inputs.dsSlope)
  const foundationDepth = num(inputs.foundationDepth)
  const foundationWidth = num(inputs.foundationWidth)

  // ---- Volume of the Boulder Check, reading by reading ----
  const volumeRows: VolumeRow[] = []

  points.forEach((point, index) => {
    const baseWidth = round2(top + point.height * (us + ds))
    const crossSection = round2(((baseWidth + top) / 2) * point.height)
    const before = volumeRows[index - 1]

    if (!before) {
      volumeRows.push({
        key: `reading-${index}`,
        sr: String(index + 1),
        chainage: point.chainage,
        height: point.height,
        baseWidth,
        crossSection,
        averageCrossSection: null,
        length: null,
        volume: null,
      })

      return
    }

    const averageCrossSection = round2((before.crossSection + crossSection) / 2)
    const length = round2(point.chainage - before.chainage)

    volumeRows.push({
      key: `reading-${index}`,
      sr: String(index + 1),
      chainage: point.chainage,
      height: point.height,
      baseWidth,
      crossSection,
      averageCrossSection,
      length,
      volume: round2(averageCrossSection * length),
    })
  })

  const totalVolume = round2(
    volumeRows.reduce((sum, row) => sum + (row.volume ?? 0), 0)
  )

  // ---- Size of the Boulder Check (from the Measurement Sheet) ----
  const length =
    points.length >= 2
      ? round2(points[points.length - 1].chainage - points[0].chainage)
      : 0
  const maxHeight = points.reduce((most, point) => Math.max(most, point.height), 0)
  const baseWidth = round2(top + maxHeight * (us + ds))
  const clearanceWidth = round2(baseWidth + CLEARANCE_EXTRA)

  // ---- Jungle clearance ----
  const jungle = round2(length * clearanceWidth)

  // ---- Foundation excavation and its soil types ----
  const excavation = round2(
    length * foundationWidth * foundationDepth * FOUNDATION_TRENCHES
  )

  const softFraction = num(inputs.softPct) / 100
  const hardFraction = num(inputs.hardPct) / 100
  const murrumFraction = num(inputs.murrumPct) / 100
  const rockFraction = 1 - (softFraction + hardFraction + murrumFraction)

  const softSoil = round2(excavation * softFraction)
  const hardSoil = round2(excavation * hardFraction)
  const murrum = round2(excavation * murrumFraction)
  const disintegratedRock = round2(excavation * rockFraction)

  // ---- Stone ----
  // 15% extra stone is added for keying and surplus weir. It is carried
  // (transported) but not stacked or collected again.
  const stone = totalVolume
  const extraStone = round2(stone * EXTRA_STONE_FRACTION)

  const transportFraction = num(inputs.transportPct) / 100
  const transportation = round2((extraStone + stone) * transportFraction)

  const rows: QuantityRow[] = [
    {
      key: 'jungle',
      sr: '1',
      item: 'Jungle clearance including uprooting of rank vegetation, grass, brush wood, saplings and tree not exceeding 30cm girth and removing not exceeding 50 meters outside the periphery of the area cleared.',
      kind: 'line',
      nos: '1',
      unit: 'Square meter',
      length,
      width: clearanceWidth,
      quantity: jungle,
    },
    {
      key: 'excavation',
      sr: '2',
      item: 'Earth work in bulk excavation (exceeding 30cm in depth, 1.5m in width as well as 10sqm on plan) including disposal of excavated soil lead upto 20m and lift upto 1.5m, disposed soil to be levelled and neatly dressed.',
      kind: 'line',
      nos: String(FOUNDATION_TRENCHES),
      unit: 'Cubic meter',
      length,
      width: foundationWidth,
      height: foundationDepth,
      quantity: excavation,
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
    {
      key: 'check-heading',
      sr: '3',
      item: 'Construction of Boulder Check',
      kind: 'heading',
    },
    {
      key: 'stacking',
      sr: '3.1',
      item: 'Stacking without boxing,\nMasonry stones, pitching stones or boulders',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: stone,
    },
    {
      key: 'collection',
      sr: '3.2',
      item: 'Collection of pitching stones size 20 to 25cm and not less then 0.021cum (without dressing)\nBlack trap Basalt or granite',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: stone,
    },
    {
      key: 'extra-stone',
      sr: '3.3',
      item: 'Add 15% extra stone of superstructure stone for Keying and surplus weir construction.',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: extraStone,
    },
    {
      key: 'transport',
      sr: '4',
      item: 'Transportation rates for different construction materials. Boulders, Laterite, rubble pitching stones and excavated hard rock.',
      kind: 'line',
      nos: percent(transportFraction * 100),
      unit: 'Cubic meter',
      quantity: transportation,
    },
    {
      key: 'lead',
      sr: '4.1',
      item: 'Lead in Km',
      kind: 'line',
      nos: `${Number(num(inputs.leadKm).toFixed(2))} km`,
      unit: 'Cubic meter',
      quantity: transportation,
    },
  ]

  return {
    quantities: {
      jungle,
      excavation,
      softSoil,
      hardSoil,
      murrum,
      disintegratedRock,
      stone,
      extraStone,
      transportation,
    },
    rows,
    volumeRows,
    totalVolume,
    length,
    maxHeight,
    baseWidth,
    clearanceWidth,
    missing,
  }
}
