import type { ContourTrenchQuantities } from './contourTrenchCalc'
import { round2, roundRupee } from '../../components/rounding'

// Abstract of the Contour Trench estimate:
// quantities (from the Quantity Sheet) x rates (from the chosen SOR).
//
// Each row is matched to a task of the chosen SOR by its task number.
// The numbers below are fixed for this structure. If a new SOR uses other
// numbers, change them here (one place).
export const contourTrenchTaskNumbers = {
  survey: '63.17.09.2',
  soft: '63.27.02.3',
  hard: '63.27.02.6',
  murrum: '63.27.02.9',
  rock: '63.27.03.1',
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

export type ContourTrenchAbstract = {
  rows: AbstractRow[]
  // Problems that stop the Grand Total (missing task, missing rate).
  errors: string[]
  // Only filled when every row has its rate.
  totals: AbstractTotals | null
}

type Line = {
  key: string
  taskNumber: string
  // Shown only if the SOR task cannot be found and the quantity is zero.
  fallbackItem: string
  quantity: number
}

function sameNumber(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export function buildContourTrenchAbstract(
  quantities: ContourTrenchQuantities,
  tasks: SorTask[],
  sorCode: string
): ContourTrenchAbstract {
  const lines: Line[] = [
    {
      key: 'survey',
      taskNumber: contourTrenchTaskNumbers.survey,
      fallbackItem: 'Catchment area survey',
      quantity: quantities.survey,
    },
    {
      key: 'soft',
      taskNumber: contourTrenchTaskNumbers.soft,
      fallbackItem: 'Loose or soft soil for Tank Work',
      quantity: quantities.softSoil,
    },
    {
      key: 'hard',
      taskNumber: contourTrenchTaskNumbers.hard,
      fallbackItem: 'Dense or hard soil for Tank Work',
      quantity: quantities.hardSoil,
    },
    {
      key: 'murrum',
      taskNumber: contourTrenchTaskNumbers.murrum,
      fallbackItem: 'Hard moorum for Tank Work',
      quantity: quantities.murrum,
    },
    {
      key: 'rock',
      taskNumber: contourTrenchTaskNumbers.rock,
      fallbackItem: 'Disintegrated or soft rock for Tank Work',
      quantity: quantities.disintegratedRock,
    },
  ]

  const errors: string[] = []

  const rows: AbstractRow[] = lines.map((line, index) => {
    const sr = String(index + 1)

    const task = tasks.find((item) => sameNumber(item.taskNumber, line.taskNumber))

    let error: string | null = null

    if (!task) {
      error = `Task ${line.taskNumber} is not in ${sorCode}. Add it in SOR Task Master first.`
    } else if (task.rate === null || task.rate === '') {
      error = `Task ${task.taskNumber} has no rate in ${sorCode}. Fill the rate in SOR Task Master.`
    }

    const rate = task && error === null ? Number(task.rate) : null

    // A row with no quantity does not need a rate, so an unused task
    // (for example rock at 0%) never blocks the estimate.
    if (error !== null && line.quantity === 0) {
      error = null
    }

    if (error !== null) errors.push(error)

    return {
      key: line.key,
      sr,
      taskNumber: task?.taskNumber ?? line.taskNumber,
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
