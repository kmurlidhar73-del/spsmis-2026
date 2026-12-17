import type { StopDamQuantities } from './stopDamCalc'
import type { StopDamInputs } from './stopDamInputs'
import type { AbstractRow, SorTask } from '../earthen-dam/earthenDamAbstract'
import { round2, roundRupee } from '../../components/rounding'

// Abstract of the Stop Dam estimate: quantities x rates of the chosen SOR.
// Each row is matched to a SOR task by its task number. The numbers below
// are fixed for this structure (change them here, one place). Water is paid
// at the actual rate: task number 'Actual_Water' in SOR Task Master.
export const stopDamTaskNumbers = {
  jungle: '63.01.02',
  soft: '63.27.02.3',
  hard: '63.27.02.6',
  murrum: '63.27.02.9',
  rock: '63.27.03.1',
  hardRock: '63.27.03.3',
  machine: '2.6',
  pcc148: '63.04.13.3',
  pcc136: '63.04.16.2',
  pcc124: '63.04.16.1',
  rrm14: '63.05.06.3',
  rrm15: '63.05.06.4',
  superExtra: '63.06.06',
  shuttering: '63.04.41',
  plaster14: '63.10.05.2',
  plaster15: '63.10.05.3',
  pointing: '63.10.32.3',
  gate: '63.09.32',
  backFill: '63.04.02',
  water: 'Actual_Water',
} as const

export type StopDamAbstract = {
  rows: AbstractRow[]
  errors: string[]
  totals: {
    costOfWork: number
    workSiteFacility: number
    subTotal: number
    supervision: number
    grandTotal: number
  } | null
}

type Chosen = 'agg40' | 'agg20' | 'sand' | 'cement' | 'exc'

type Line =
  | { kind: 'heading'; key: string; item: string }
  | {
      kind: 'item'
      key: string
      taskNumber: string | null
      chosen?: Chosen
      fallbackItem: string
      unit: string
      quantity: number
    }

function sameNumber(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

function share(value: string): number {
  const number = Number(value)

  return Number.isFinite(number) ? number / 100 : 0
}

export function buildStopDamAbstract(
  q: StopDamQuantities,
  inputs: StopDamInputs,
  tasks: SorTask[],
  sorCode: string
): StopDamAbstract {
  const t = stopDamTaskNumbers
  const chosenIds: Record<Chosen, string> = {
    agg40: inputs.agg40TaskId,
    agg20: inputs.agg20TaskId,
    sand: inputs.sandTaskId,
    cement: inputs.cementTaskId,
    exc: inputs.excTaskId,
  }
  const item = (
    key: string,
    taskNumber: string | null,
    fallbackItem: string,
    unit: string,
    quantity: number,
    chosen?: Chosen
  ): Line => ({ kind: 'item', key, taskNumber, chosen, fallbackItem, unit, quantity })
  const heading = (key: string, text: string): Line => ({ kind: 'heading', key, item: text })

  // Excavation shares: labour % of the total, the rest by machine. Inside the
  // labour part the four soils are typed; hard rock is what is left.
  const labourPct = share(inputs.labourPct)
  const labour = round2(q.totalExcavation * labourPct)
  const machine = round2(q.totalExcavation - labour)
  const soft = round2(labour * share(inputs.softPct))
  const hard = round2(labour * share(inputs.hardPct))
  const murrum = round2(labour * share(inputs.murrumPct))
  const rock = round2(labour * share(inputs.rockPct))
  const hardRock = round2(labour - soft - hard - murrum - rock)
  const part = (quantity: number, value: string) => round2(quantity * share(value))

  const lines: Line[] = [
    heading('h-site', 'Site clearance'),
    item('jungle', t.jungle, 'Jungle clearance', 'Square meter', q.jungle),

    heading('h-exc', 'Excavation for foundation by labour'),
    item('exc-soft', t.soft, 'Loose or soft soil', 'Cubic meter', soft),
    item('exc-hard', t.hard, 'Dense or hard soil', 'Cubic meter', hard),
    item('exc-murrum', t.murrum, 'Hard moorum', 'Cubic meter', murrum),
    item('exc-rock', t.rock, 'Disintegrated or soft rock', 'Cubic meter', rock),
    item('exc-hardrock', t.hardRock, 'Hard rock', 'Cubic meter', hardRock),

    heading('h-machine', 'Excavation by machine'),
    item('exc-machine', t.machine, 'Earth work in excavation by machine, ordinary soil', 'Cubic meter', machine),

    heading('h-material', 'Providing and laying material for foundation'),
    item('pcc148', t.pcc148, 'C.C. 1:4:8 under the foundations', 'Cubic meter', q.pcc148),
    item('gl-136', t.pcc136, 'C.C. 1:3:6 up to ground level', 'Cubic meter', part(q.glConcrete, inputs.glPcc136)),
    item('gl-124', t.pcc124, 'C.C. 1:2:4 up to ground level', 'Cubic meter', part(q.glConcrete, inputs.glPcc124)),
    item('gl-rrm14', t.rrm14, 'R.R.M. in cement mortar 1:4 up to ground level', 'Cubic meter', part(q.glConcrete, inputs.glRrm14)),
    item('gl-rrm15', t.rrm15, 'R.R.M. in cement mortar 1:5 up to ground level', 'Cubic meter', part(q.glConcrete, inputs.glRrm15)),

    heading('h-super', 'Super structure'),
    item('su-136', t.pcc136, 'C.C. 1:3:6 for super structure', 'Cubic meter', part(q.superConcrete, inputs.suPcc136)),
    item('su-136x', t.superExtra, 'Extra for work above ground level (C.C. 1:3:6)', 'Cubic meter', part(q.superConcrete, inputs.suPcc136)),
    item('su-124', t.pcc124, 'C.C. 1:2:4 for super structure', 'Cubic meter', part(q.superConcrete, inputs.suPcc124)),
    item('su-124x', t.superExtra, 'Extra for work above ground level (C.C. 1:2:4)', 'Cubic meter', part(q.superConcrete, inputs.suPcc124)),
    item('su-rrm14', t.rrm14, 'R.R.M. in cement mortar 1:4 for super structure', 'Cubic meter', part(q.superConcrete, inputs.suRrm14)),
    item('su-rrm15', t.rrm15, 'R.R.M. in cement mortar 1:5 for super structure', 'Cubic meter', part(q.superConcrete, inputs.suRrm15)),

    heading('h-shutter', 'Centering and shuttering'),
    item('shuttering', t.shuttering, 'Centering and shuttering', 'Square meter', q.shuttering),

    heading('h-plaster', 'Plastering and pointing'),
    item('plaster14', t.plaster14, 'Cement plaster 1:4', 'Square meter', part(q.plastering, inputs.plaster14)),
    item('plaster15', t.plaster15, 'Cement plaster 1:5', 'Square meter', part(q.plastering, inputs.plaster15)),
    item('pointing', t.pointing, 'Raised and cut pointing', 'Square meter', part(q.plastering, inputs.pointing)),

    heading('h-gate', 'Fabrication of gates, frames and shutters'),
    item('gate', t.gate, 'Kari shutters, frames and gates', 'Kg', q.gateSteel),

    heading('h-transport', 'Transportation of construction materials'),
    item('t-agg40', null, 'Transportation of 40 mm aggregate', 'Cubic meter', q.agg40, 'agg40'),
    item('t-agg20', null, 'Transportation of 20 mm aggregate', 'Cubic meter', q.agg20, 'agg20'),
    item('t-sand', null, 'Transportation of coarse sand', 'Cubic meter', q.sand, 'sand'),
    item('t-cement', null, 'Transportation of cement', 'Cubic meter', q.cement, 'cement'),
    item('t-exc', null, 'Transportation of excavated material', 'Cubic meter', q.excavatedMaterial, 'exc'),
    item('t-water', t.water, 'Transportation of water', 'Cubic meter', q.water),

    heading('h-backfill', 'Backfilling with moorum'),
    item('backfill', t.backFill, 'Back filling of foundation', 'Cubic meter', q.backFilling),
  ]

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
        unit: '',
        quantity: null,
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

    // A row with no quantity does not need a task or a rate.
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
      cost: rate === null ? (error === null ? 0 : null) : round2(rate * line.quantity),
      error,
    }
  })

  const unique = [...new Set(errors)]

  if (unique.length > 0 || rows.some((row) => row.kind === 'item' && row.cost === null)) {
    return { rows, errors: unique, totals: null }
  }

  // Total, +3% work site facility, Sub Total, +2% supervision, Grand Total.
  const costOfWork = round2(rows.reduce((sum, row) => sum + (row.cost ?? 0), 0))
  const workSiteFacility = round2(costOfWork * 0.03)
  const subTotal = round2(costOfWork + workSiteFacility)
  const supervision = round2(subTotal * 0.02)

  return {
    rows,
    errors: unique,
    totals: {
      costOfWork,
      workSiteFacility,
      subTotal,
      supervision,
      grandTotal: roundRupee(subTotal + supervision),
    },
  }
}
