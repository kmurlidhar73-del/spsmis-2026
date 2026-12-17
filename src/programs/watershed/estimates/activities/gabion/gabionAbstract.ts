import type { GabionQuantities } from './gabionCalc'
import { round2, roundRupee } from '../../components/rounding'

// Abstract of the Gabion estimate:
// quantities (from the Quantity Sheet) x rates (from the chosen SOR).
//
// Each row is matched to a task of the chosen SOR by its task number.
// The numbers below are fixed for this structure. If a new SOR uses other
// numbers, change them here (one place).
export const gabionTaskNumbers = {
  jungle: '63.01.02',
  soft: '63.27.02.3',
  hard: '63.27.02.6',
  murrum: '63.27.02.9',
  rock: '63.27.03.1',
  blasting: '63.27.03.3',
  machine: '2.6',
  stacking: '63.18.18.3',
  collection: '63.18.13.2',
  // The wire mesh is an SOR task too (add it in SOR Task Master with this
  // task number: Square Meter, actual market rate including transport).
  wireMesh: 'GI-Actual',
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

export type GabionAbstract = {
  rows: AbstractRow[]
  // Problems that stop the Grand Total (missing task, missing rate).
  errors: string[]
  // Only filled when every row has its rate.
  totals: AbstractTotals | null
}

type Line = {
  key: string
  // Fixed SOR task number, or null for the transportation row.
  taskNumber: string | null
  // Shown only if the SOR task cannot be found and the quantity is zero.
  fallbackItem: string
  quantity: number
}

function sameNumber(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export function buildGabionAbstract(
  quantities: GabionQuantities,
  tasks: SorTask[],
  transportTaskId: string,
  sorCode: string
): GabionAbstract {
  const lines: Line[] = [
    {
      key: 'jungle',
      taskNumber: gabionTaskNumbers.jungle,
      fallbackItem: 'Jungle clearance',
      quantity: quantities.jungle,
    },
    {
      key: 'soft',
      taskNumber: gabionTaskNumbers.soft,
      fallbackItem: 'Loose or soft soil for Tank Work',
      quantity: quantities.softSoil,
    },
    {
      key: 'hard',
      taskNumber: gabionTaskNumbers.hard,
      fallbackItem: 'Dense or hard soil for Tank Work',
      quantity: quantities.hardSoil,
    },
    {
      key: 'murrum',
      taskNumber: gabionTaskNumbers.murrum,
      fallbackItem: 'Hard moorum for Tank Work',
      quantity: quantities.murrum,
    },
    {
      key: 'rock',
      taskNumber: gabionTaskNumbers.rock,
      fallbackItem: 'Disintegrated or soft rock for Tank Work',
      quantity: quantities.disintegratedRock,
    },
    {
      key: 'blasting',
      taskNumber: gabionTaskNumbers.blasting,
      fallbackItem: 'Hard rock requiring blasting for Tank Work',
      quantity: quantities.blastingRock,
    },
    {
      key: 'machine',
      taskNumber: gabionTaskNumbers.machine,
      fallbackItem: 'Earth work in excavation by mechanical means',
      quantity: quantities.machineExcavation,
    },
    {
      key: 'stacking',
      taskNumber: gabionTaskNumbers.stacking,
      fallbackItem: 'Stacking of stones',
      quantity: quantities.stone,
    },
    {
      key: 'collection',
      taskNumber: gabionTaskNumbers.collection,
      fallbackItem: 'Collection of pitching stones',
      quantity: quantities.stone,
    },
    {
      key: 'transport',
      taskNumber: null,
      fallbackItem: 'Transportation of stone',
      quantity: quantities.transportation,
    },
    {
      key: 'mesh',
      taskNumber: gabionTaskNumbers.wireMesh,
      fallbackItem: 'GI wire mesh',
      quantity: quantities.wireMesh,
    },
  ]

  const errors: string[] = []

  const rows: AbstractRow[] = lines.map((line, index) => {
    const sr = String(index + 1)

    const task =
      line.taskNumber === null
        ? tasks.find((item) => item.id === transportTaskId)
        : tasks.find((item) => sameNumber(item.taskNumber, line.taskNumber!))

    let error: string | null = null

    if (!task) {
      error =
        line.taskNumber === null
          ? transportTaskId
            ? `The transportation task is not in ${sorCode}. Choose it again in the Input Sheet.`
            : 'Choose the Transportation task in the Input Sheet.'
          : `Task ${line.taskNumber} is not in ${sorCode}. Add it in SOR Task Master first.`
    } else if (task.rate === null || task.rate === '') {
      error = `Task ${task.taskNumber} has no rate in ${sorCode}. Fill the rate in SOR Task Master.`
    }

    const rate = task && error === null ? Number(task.rate) : null

    // A row with no quantity does not need a rate, so an unused task
    // (for example machine excavation at 0%) never blocks the estimate.
    if (error !== null && line.quantity === 0 && line.taskNumber !== null) {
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
