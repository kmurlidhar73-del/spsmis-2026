import type { FarmPondQuantities } from './farmPondCalc'
import { round2, roundRupee } from '../../components/rounding'

// Abstract of the FarmPond estimate:
// quantities (from the Quantity Sheet) x rates (from the chosen SOR).
//
// Each row is matched to a task of the chosen SOR by its task number.
// The numbers below are fixed for this structure. If a new SOR uses other
// numbers, change them here (one place).
export const farmPondTaskNumbers = {
  survey: '63.17.09.2',
  jungle: '63.01.02',
  soft: '63.27.02.3',
  hard: '63.27.02.6',
  murrum: '63.27.02.9',
  rock: '63.27.03.1',
  blasting: '63.27.03.3',
  machine: '2.6',
  dressing: '63.27.30.2',
  lift1: '63.03.22.1.1',
  lift2: '63.03.22.1.2',
  collection: '63.27.15',
  stacking: '63.18.18.3',
  pitching: '63.12.74',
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
  sr: string
  taskNumber: string
  item: string
  unit: string
  quantity: number
  rate: number | null
  cost: number | null
  error: string | null
}

export type AbstractTotals = {
  costOfWork: number
  workSiteFacility: number
  subTotal: number
  supervision: number
  grandTotal: number
}

export type FarmPondAbstract = {
  rows: AbstractRow[]
  // Problems that stop the Grand Total (missing task, missing rate).
  errors: string[]
  // Only filled when every row has its rate.
  totals: AbstractTotals | null
}

type Line = {
  key: string
  // Fixed SOR task number, or null for a transportation row (its task is
  // chosen on the Input Sheet: 'soil' or 'stone').
  taskNumber: string | null
  transport?: 'soil' | 'stone'
  // Shown only if the SOR task cannot be found and the quantity is zero.
  fallbackItem: string
  quantity: number
}

function sameNumber(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export function buildFarmPondAbstract(
  quantities: FarmPondQuantities,
  tasks: SorTask[],
  stoneTaskId: string,
  soilTaskId: string,
  sorCode: string
): FarmPondAbstract {
  const t = farmPondTaskNumbers

  const lines: Line[] = [
    { key: 'survey', taskNumber: t.survey, fallbackItem: 'Catchment area survey', quantity: quantities.survey },
    { key: 'jungle', taskNumber: t.jungle, fallbackItem: 'Jungle clearance', quantity: quantities.jungle },
    { key: 'soft', taskNumber: t.soft, fallbackItem: 'Loose or soft soil for Tank Work', quantity: quantities.softSoil },
    { key: 'hard', taskNumber: t.hard, fallbackItem: 'Dense or hard soil for Tank Work', quantity: quantities.hardSoil },
    { key: 'murrum', taskNumber: t.murrum, fallbackItem: 'Hard moorum for Tank Work', quantity: quantities.murrum },
    { key: 'rock', taskNumber: t.rock, fallbackItem: 'Disintegrated or soft rock for Tank Work', quantity: quantities.disintegratedRock },
    { key: 'blasting', taskNumber: t.blasting, fallbackItem: 'Hard rock requiring blasting for Tank Work', quantity: quantities.blastingRock },
    { key: 'machine', taskNumber: t.machine, fallbackItem: 'Earth work in excavation by mechanical means', quantity: quantities.machineExcavation },
    { key: 'dressing', taskNumber: t.dressing, fallbackItem: 'Spreading dressing of soil', quantity: quantities.dressing },
    { key: 'soil-transport', taskNumber: null, transport: 'soil', fallbackItem: 'Transportation of soil', quantity: quantities.soilTransportation },
    { key: 'lift1', taskNumber: t.lift1, fallbackItem: 'Lift from 1.5 to 3 m', quantity: quantities.lift1 },
    { key: 'lift2', taskNumber: t.lift2, fallbackItem: 'Lift from 3 to 4.5 m', quantity: quantities.lift2 },
    { key: 'collection', taskNumber: t.collection, fallbackItem: 'Collection of boulders at source', quantity: quantities.stone },
    { key: 'stacking', taskNumber: t.stacking, fallbackItem: 'Stacking of stones', quantity: quantities.stone },
    { key: 'pitching', taskNumber: t.pitching, fallbackItem: 'Stone pitching at bund', quantity: quantities.pitching },
    { key: 'stone-transport', taskNumber: null, transport: 'stone', fallbackItem: 'Transportation of stone', quantity: quantities.stoneTransportation },
  ]

  const errors: string[] = []

  const rows: AbstractRow[] = lines.map((line, index) => {
    const sr = String(index + 1)

    const chosenId = line.transport === 'soil' ? soilTaskId : stoneTaskId
    const task =
      line.taskNumber === null
        ? tasks.find((item) => item.id === chosenId)
        : tasks.find((item) => sameNumber(item.taskNumber, line.taskNumber!))

    let error: string | null = null

    if (!task) {
      error =
        line.taskNumber === null
          ? chosenId
            ? `The transportation task is not in ${sorCode}. Choose it again in the Input Sheet.`
            : `Choose the ${line.transport === 'soil' ? 'Soil' : 'Stone'} transportation task in the Input Sheet.`
          : `Task ${line.taskNumber} is not in ${sorCode}. Add it in SOR Task Master first.`
    } else if (task.rate === null || task.rate === '') {
      error = `Task ${task.taskNumber} has no rate in ${sorCode}. Fill the rate in SOR Task Master.`
    }

    const rate = task && error === null ? Number(task.rate) : null

    // A row with no quantity does not need a rate, so an unused task
    // (for example machine excavation at 0%) never blocks the estimate.
    if (error !== null && line.quantity === 0) {
      error = null
    }

    if (error !== null) errors.push(error)

    return {
      key: line.key,
      sr,
      taskNumber: task?.taskNumber ?? line.taskNumber ?? '',
      item: task?.description ?? line.fallbackItem,
      unit: task?.unit ?? '',
      quantity: line.quantity,
      rate,
      cost:
        rate === null ? (error === null ? 0 : null) : round2(rate * line.quantity),
      error,
    }
  })

  if (errors.length > 0 || rows.some((row) => row.cost === null)) {
    return { rows, errors, totals: null }
  }

  // Every amount is rounded to 2 decimals; the Grand Total to a whole rupee.
  const costOfWork = round2(rows.reduce((sum, row) => sum + (row.cost ?? 0), 0))
  const workSiteFacility = round2(costOfWork * 0.03)
  const subTotal = round2(costOfWork + workSiteFacility)
  const supervision = round2(subTotal * 0.02)

  return {
    rows,
    errors,
    totals: {
      costOfWork,
      workSiteFacility,
      subTotal,
      supervision,
      grandTotal: roundRupee(subTotal + supervision),
    },
  }
}
