import type { EarthenDamQuantities } from './earthenDamCalc'
import { round2, roundRupee } from '../../components/rounding'

// Abstract of the Earthen Dam estimate:
// quantities (from the Quantity Sheet) x rates (from the chosen SOR).
//
// Each row is matched to a task of the chosen SOR by its task number.
// The numbers below are fixed for this structure. If a new SOR uses other
// numbers, change them here (one place). Water and grass seed are paid at
// the actual rate, so they use the task numbers 'Actual_Water' and
// 'Seed_Actual' (add them in SOR Task Master).
export const earthenDamTaskNumbers = {
  jungle: '63.01.02',
  soft: '63.27.02.3',
  hard: '63.27.02.6',
  murrum: '63.27.02.9',
  rock: '63.27.03.1',
  puddle: '63.23.25',
  lift1: '63.03.22.1.1',
  lift2: '63.03.22.1.2',
  lift3: '63.03.22.1.3',
  lift4: '63.03.22.1.4',
  pitching: '63.12.74',
  rockToe: '63.23.10.1',
  water: 'Actual_Water',
  seed: 'Seed_Actual',
} as const

export type SorTask = {
  id: string
  taskNumber: string
  description: string
  unit: string
  rate: string | null
}

export type AbstractRow = {
  key: string
  // 'heading' = group title (a quantity may be shown, no rate), else an item.
  kind: 'heading' | 'item'
  sr: string
  taskNumber: string
  item: string
  unit: string
  quantity: number | null
  rate: number | null
  cost: number | null
  error: string | null
}

export type AbstractTotals = {
  costOfWork: number
  workSiteFacility: number
  subTotal: number
  supervision: number
  exitCost: number
  grandTotal: number
}

export type EarthenDamAbstract = {
  rows: AbstractRow[]
  // Problems that stop the Grand Total (missing task, missing rate).
  errors: string[]
  // Only filled when every row has its rate.
  totals: AbstractTotals | null
}

type Chosen = 'clay' | 'lead' | 'stone'

type Line =
  | { kind: 'heading'; key: string; item: string; unit: string; quantity: number | null }
  | {
      kind: 'item'
      key: string
      // Fixed SOR task number, or null for a transportation row (its task is
      // chosen on the Input Sheet).
      taskNumber: string | null
      chosen?: Chosen
      fallbackItem: string
      unit: string
      quantity: number
    }

export type EarthenDamFlags = {
  core: boolean
  pitch: boolean
  grass: boolean
  rockToe: boolean
}

function sameNumber(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export function buildEarthenDamAbstract(
  q: EarthenDamQuantities,
  flags: EarthenDamFlags,
  tasks: SorTask[],
  chosenIds: { clay: string; lead: string; stone: string },
  sorCode: string
): EarthenDamAbstract {
  const t = earthenDamTaskNumbers
  const item = (
    key: string,
    taskNumber: string | null,
    fallbackItem: string,
    unit: string,
    quantity: number,
    chosen?: Chosen
  ): Line => ({ kind: 'item', key, taskNumber, chosen, fallbackItem, unit, quantity })
  const heading = (
    key: string,
    text: string,
    unit: string,
    quantity: number | null = null
  ): Line => ({ kind: 'heading', key, item: text, unit, quantity })

  const soils = (prefix: string, soft: number, hard: number, murrum: number, rock: number): Line[] => [
    item(`${prefix}-soft`, t.soft, 'Loose or soft soil for Tank Work', 'Cubic meter', soft),
    item(`${prefix}-hard`, t.hard, 'Dense or hard soil for Tank Work', 'Cubic meter', hard),
    item(`${prefix}-murrum`, t.murrum, 'Hard moorum for Tank Work', 'Cubic meter', murrum),
    item(`${prefix}-rock`, t.rock, 'Disintegrated or soft rock for Tank Work', 'Cubic meter', rock),
  ]

  const lines: Line[] = [
    heading('h-site', 'Site clearance', ''),
    item('jungle', t.jungle, 'Jungle clearance', 'Square meter', q.jungle),
    item('stripping', t.hard, 'Stripping of the dam base: dense or hard soil for Tank Work', 'Cubic meter', q.stripping),

    heading('h-trench', 'Excavation of puddle trench', 'Cubic meter', q.trench),
    ...soils('trench', q.trenchSoft, q.trenchHard, q.trenchMurrum, q.trenchRock),

    heading('h-puddle', 'Puddle filling with clay', 'Cubic meter', q.puddleFilling),
    item('puddle', t.puddle, 'Puddle filling of good clay', 'Cubic meter', q.puddleFilling),
    item('puddle-clay', null, 'Transportation of clay soil', 'Cubic meter', q.puddleClay, 'clay'),
    item('puddle-water', t.water, 'Transportation of water', 'Cubic meter', q.puddleWater),
  ]

  if (flags.core) {
    lines.push(
      heading('h-core', 'Construction of core wall', 'Cubic meter', q.coreWall),
      item('core', t.puddle, 'Puddle filling of good clay (core wall)', 'Cubic meter', q.coreWall),
      item('core-clay', null, 'Transportation of clay soil', 'Cubic meter', q.coreClay, 'clay'),
      item('core-water', t.water, 'Transportation of water', 'Cubic meter', q.coreWaterQty)
    )
  }

  lines.push(
    heading('h-emb', 'Construction of earthen embankment including compaction and watering. Net quantity of bund', 'Cubic meter', q.netEmbankment),
    ...soils('emb', q.embSoft, q.embHard, q.embMurrum, q.embRock),
    item('emb-lead', null, 'Extra lead of material for bund construction', 'Cubic meter', q.extraLead, 'lead'),
    item('emb-water', t.water, 'Transportation of water for compaction', 'Cubic meter', q.embWater),

    heading('h-lift', 'Embankment: extra for every additional lift for filling of soil (hearting / casing etc.) of 1.5 m or part thereof', ''),
    item('lift1', t.lift1, 'Lift from 1.50 to 3.00 m', 'Cubic meter', q.lift1),
    item('lift2', t.lift2, 'Lift from 3 m to 4.50 m', 'Cubic meter', q.lift2),
    item('lift3', t.lift3, 'Lift from 4.50 m to 6.00 m', 'Cubic meter', q.lift3),
    item('lift4', t.lift4, 'Lift from 6 m to 7.50 m', 'Cubic meter', q.lift4)
  )

  if (flags.pitch) {
    lines.push(
      heading('h-pitch', 'Stone pitching', 'Cubic meter', q.pitching),
      item('pitching', t.pitching, 'Stone pitching', 'Cubic meter', q.pitching),
      item('stone-transport', null, 'Transportation of stone', 'Cubic meter', q.stoneTransportation, 'stone')
    )
  }

  if (flags.grass) {
    lines.push(
      heading('h-grass', 'Grass turfing on the downstream side of the bund and top of the dam body', 'Square meter', q.grassArea),
      item('seed', t.seed, 'Grass seed', 'Kg', q.seedKg)
    )
  }

  lines.push(
    heading('h-exit', 'Waste weir (exit): excavation', 'Cubic meter', q.exitExcavation),
    ...soils('exit', q.exitSoft, q.exitHard, q.exitMurrum, q.exitRock)
  )

  if (flags.rockToe) {
    lines.push(
      heading('h-toe', 'Construction of rock toe', 'Cubic meter', q.rockToe),
      item('rocktoe', t.rockToe, 'Construction of rock toe', 'Cubic meter', q.rockToe)
    )
  }

  const errors: string[] = []
  let headingNo = 0
  let itemNo = 0

  const rows: AbstractRow[] = lines.map((line) => {
    if (line.kind === 'heading') {
      headingNo += 1
      itemNo = 0

      return {
        key: line.key,
        kind: 'heading',
        sr: String(headingNo),
        taskNumber: '',
        item: line.item,
        unit: line.unit,
        quantity: line.quantity,
        rate: null,
        cost: null,
        error: null,
      }
    }

    itemNo += 1

    const chosenId = line.chosen ? chosenIds[line.chosen] : ''
    const task =
      line.taskNumber === null
        ? tasks.find((entry) => entry.id === chosenId)
        : tasks.find((entry) => sameNumber(entry.taskNumber, line.taskNumber!))

    let error: string | null = null

    if (!task) {
      error =
        line.taskNumber === null
          ? chosenId
            ? `The ${line.fallbackItem} task is not in ${sorCode}. Choose it again in the Input Sheet.`
            : `Choose the task for "${line.fallbackItem}" in the Input Sheet.`
          : `Task ${line.taskNumber} is not in ${sorCode}. Add it in SOR Task Master first.`
    } else if (task.rate === null || task.rate === '') {
      error = `Task ${task.taskNumber} has no rate in ${sorCode}. Fill the rate in SOR Task Master.`
    }

    const rate = task && error === null ? Number(task.rate) : null

    // A row with no quantity does not need a rate.
    if (error !== null && line.quantity === 0) error = null

    if (error !== null) errors.push(error)

    return {
      key: line.key,
      kind: 'item',
      sr: `${headingNo}.${itemNo}`,
      taskNumber: task?.taskNumber ?? line.taskNumber ?? '',
      item: task?.description ?? line.fallbackItem,
      unit: task?.unit ?? line.unit,
      quantity: line.quantity,
      rate,
      cost:
        rate === null ? (error === null ? 0 : null) : round2(rate * line.quantity),
      error,
    }
  })

  const unique = [...new Set(errors)]

  if (unique.length > 0 || rows.some((row) => row.kind === 'item' && row.cost === null)) {
    return { rows, errors: unique, totals: null }
  }

  // Every amount is rounded to 2 decimals; the Grand Total to a whole rupee.
  const costOfWork = round2(rows.reduce((sum, row) => sum + (row.cost ?? 0), 0))
  const workSiteFacility = round2(costOfWork * 0.03)
  const subTotal = round2(costOfWork + workSiteFacility)
  const supervision = round2(subTotal * 0.02)
  const exitCost = round2(q.exitCost)

  return {
    rows,
    errors: unique,
    totals: {
      costOfWork,
      workSiteFacility,
      subTotal,
      supervision,
      exitCost,
      grandTotal: roundRupee(subTotal + supervision + exitCost),
    },
  }
}
