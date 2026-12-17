import { buildWorkbook } from './xlsxWriter'
import { RUPEE, buildDrawingSheet, buildParticipantSheet } from './excelCommon'
import type { ExportData } from './excelCommon'
import {
  basicDetailEnd,
  basicDetailStart,
  buildAbstractSheet,
  buildBasicDetailSheet,
  buildInputSheet,
  buildQuantitySheet,
  num,
  pctStyle,
  typed,
  workDetailLines,
} from './excelParts'
import type { AbstractLine, QtyFormula } from './excelParts'
import { calculateDiversionDrain } from '../activities/diversion-drain/diversionDrainCalc'
import { buildDiversionDrainAbstract } from '../activities/diversion-drain/diversionDrainAbstract'
import type { DiversionDrainInputs } from '../activities/diversion-drain/diversionDrainInputs'

// Excel download of the Diversion Drain estimate (see earthenExcel.ts).

export async function buildDiversionDrainExcel(
  inputs: DiversionDrainInputs,
  data: ExportData
): Promise<Uint8Array> {
  const labour = num(inputs.labourPct)
  const soft = num(inputs.softPct)
  const hard = num(inputs.hardPct)
  const murrum = num(inputs.murrumPct)

  // ---- Input Sheet ----
  const { sheet: inputSheet, ref } = buildInputSheet(
    [
      workDetailLines(inputs, data),
      {
        title: 'B. Area and diversion drain',
        lines: [
          { key: 'area', label: 'Total Area for treatment', unit: 'ha', kind: 'number', value: typed(inputs.areaHa) },
          { key: 'depth', label: 'Depth of Diversion Drain', unit: 'm', kind: 'number', value: typed(inputs.depth) },
          { key: 'top', label: 'Top Width of Diversion Drain', unit: 'm', kind: 'number', value: typed(inputs.topWidth) },
          { key: 'bottom', label: 'Bottom Width of Diversion Drain', unit: 'm', kind: 'number', value: typed(inputs.bottomWidth) },
          { key: 'length', label: 'Total Length of Diversion Drain', unit: 'm', kind: 'number', value: typed(inputs.totalLength) },
        ],
      },
      {
        title: 'C. Excavation',
        lines: [
          { key: 'labour', label: 'Excavation by Labour', unit: '%', kind: 'number', value: typed(inputs.labourPct) },
          {
            key: 'machine',
            label: 'Excavation by Machine (100 - Labour)',
            unit: '%',
            kind: 'formula',
            formula: (cell) => `100-${cell('labour')}`,
            value: 100 - labour,
          },
          { key: 'soft', label: 'Labour: loose or soft soil', unit: '%', kind: 'number', value: typed(inputs.softPct) },
          { key: 'hard', label: 'Labour: dense or hard soil', unit: '%', kind: 'number', value: typed(inputs.hardPct) },
          { key: 'murrum', label: 'Labour: hard moorum', unit: '%', kind: 'number', value: typed(inputs.murrumPct) },
          {
            key: 'rock',
            label: 'Labour: disintegrated or soft rock (rest)',
            unit: '%',
            kind: 'formula',
            formula: (cell) =>
              `100-(${cell('soft')}+${cell('hard')}+${cell('murrum')})`,
            value: 100 - (soft + hard + murrum),
          },
        ],
      },
      {
        title: 'D. Rates',
        lines: [
          {
            key: 'sor',
            label: 'SOR applied',
            unit: '',
            kind: 'text',
            value: data.sorCode ? `${data.sorCode} (applied ${data.sorAppliedDate})` : '',
          },
        ],
      },
    ],
    data
  )

  // ---- Quantity Sheet ----
  const result = calculateDiversionDrain(inputs)
  const percentOf = (key: string, value: number): QtyFormula => ({
    c: ref[key],
    cv: value,
    cStyle: pctStyle,
  })

  const { sheet: quantity, rowOf } = buildQuantitySheet(
    result.rows,
    (r) => ({
      survey: { cConst: 1, e: ref.length, h: `ROUND(E${r('survey')}*C${r('survey')},2)` },
      'bulk-excavation': {
        e: ref.length,
        f: `ROUND(AVERAGE(${ref.top},${ref.bottom}),2)`,
        g: ref.depth,
        h: `ROUND(E${r('bulk-excavation')}*F${r('bulk-excavation')}*G${r('bulk-excavation')},2)`,
      },
      'total-excavation': { h: `H${r('bulk-excavation')}` },
      labour: { ...percentOf('labour', labour), h: `ROUND(H${r('total-excavation')}*C${r('labour')}/100,2)` },
      soft: { ...percentOf('soft', soft), h: `ROUND(H${r('labour')}*C${r('soft')}/100,2)` },
      hard: { ...percentOf('hard', hard), h: `ROUND(H${r('labour')}*C${r('hard')}/100,2)` },
      murrum: { ...percentOf('murrum', murrum), h: `ROUND(H${r('labour')}*C${r('murrum')}/100,2)` },
      rock: { ...percentOf('rock', 100 - (soft + hard + murrum)), h: `ROUND(H${r('labour')}*C${r('rock')}/100,2)` },
      machine: { ...percentOf('machine', 100 - labour), h: `ROUND(H${r('total-excavation')}*C${r('machine')}/100,2)` },
      'machine-work': { h: `H${r('machine')}` },
    }),
    data
  )

  // ---- Abstract ----
  const abstract = buildDiversionDrainAbstract(
    result.quantities,
    data.tasks,
    data.sorCode
  )
  const source: Record<string, string> = {
    survey: 'survey',
    soft: 'soft',
    hard: 'hard',
    murrum: 'murrum',
    rock: 'rock',
    machine: 'machine-work',
  }
  const lines: AbstractLine[] = abstract.rows.map((item) => ({
    sr: item.sr,
    taskNumber: item.taskNumber,
    item: item.item,
    unit: item.unit,
    quantity: item.quantity,
    rate: item.rate,
    cost: item.cost,
    quantityFormula: `'Quantity Sheet'!H${rowOf[source[item.key]]}`,
  }))
  const { sheet: abstractSheet, grandCell, grand } = buildAbstractSheet(
    lines,
    'Cost of Diversion Drain',
    data
  )

  // ---- Basic Detail ----
  const show = (key: string, value: number | string) => ({
    formula: `IF(${ref[key]}="","",${ref[key]})`,
    value,
  })
  const basic = buildBasicDetailSheet(
    [
      ...basicDetailStart(data, ref, { cell: grandCell, value: grand }, RUPEE),
      { label: 'Total Length of Diversion Drain in (meter)', ...show('length', typed(inputs.totalLength)) },
      { label: 'Depth of Diversion Drain in (meter)', ...show('depth', typed(inputs.depth)) },
      { label: 'Top Width of Diversion Drain in (meter)', ...show('top', typed(inputs.topWidth)) },
      { label: 'Bottom Width of Diversion Drain in (meter)', ...show('bottom', typed(inputs.bottomWidth)) },
      { label: 'Total Area for treatment in ha', ...show('area', typed(inputs.areaHa)) },
      ...basicDetailEnd(inputs, ref),
    ],
    data
  )

  return buildWorkbook([
    inputSheet,
    basic,
    quantity,
    abstractSheet,
    buildDrawingSheet(data),
    buildParticipantSheet(data),
  ])
}
