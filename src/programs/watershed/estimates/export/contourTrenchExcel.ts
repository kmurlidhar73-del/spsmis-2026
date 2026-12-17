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
import { calculateContourTrench } from '../activities/contour-trench/contourTrenchCalc'
import { buildContourTrenchAbstract } from '../activities/contour-trench/contourTrenchAbstract'
import type { ContourTrenchInputs } from '../activities/contour-trench/contourTrenchInputs'

// Excel download of the Contour Trench estimate (see earthenExcel.ts).

export async function buildContourTrenchExcel(
  inputs: ContourTrenchInputs,
  data: ExportData
): Promise<Uint8Array> {
  const soft = num(inputs.softPct)
  const hard = num(inputs.hardPct)
  const murrum = num(inputs.murrumPct)

  const result = calculateContourTrench(inputs)

  // ---- Input Sheet ----
  const { sheet: inputSheet, ref } = buildInputSheet(
    [
      workDetailLines(inputs, data),
      {
        title: 'B. Area',
        lines: [
          { key: 'area', label: 'Total Area for treatment', unit: 'ha', kind: 'number', value: typed(inputs.areaHa) },
          { key: 'netArea', label: 'Net Treatable Area (excluding area where trench is not possible)', unit: 'ha', kind: 'number', value: typed(inputs.netAreaHa) },
          { key: 'slope', label: 'Average Slope of the treatable area', unit: '%', kind: 'number', value: typed(inputs.slopePct) },
        ],
      },
      {
        title: 'C. Contour trench',
        lines: [
          { key: 'top', label: 'Top Width of Contour Trench', unit: 'm', kind: 'number', value: typed(inputs.topWidth) },
          { key: 'bottom', label: 'Bottom Width of Contour Trench', unit: 'm', kind: 'number', value: typed(inputs.bottomWidth) },
          { key: 'depth', label: 'Depth of Contour Trench', unit: 'm', kind: 'number', value: typed(inputs.depth) },
          { key: 'avgLength', label: 'Average Length of one Trench', unit: 'm', kind: 'number', value: typed(inputs.avgLength) },
          { key: 'perHa', label: 'Number of Trench per ha', unit: 'nos', kind: 'number', value: typed(inputs.trenchesPerHa) },
          {
            key: 'length',
            label: 'Total Length of Contour Trench (calculated)',
            unit: 'm',
            kind: 'formula',
            formula: (cell) =>
              `ROUND(${cell('perHa')}*${cell('netArea')}*${cell('avgLength')},2)`,
            value: result.totalLength,
          },
        ],
      },
      {
        title: 'D. Soil type of the excavation',
        lines: [
          { key: 'soft', label: 'Loose or soft soil', unit: '%', kind: 'number', value: typed(inputs.softPct) },
          { key: 'hard', label: 'Dense or hard soil', unit: '%', kind: 'number', value: typed(inputs.hardPct) },
          { key: 'murrum', label: 'Hard moorum', unit: '%', kind: 'number', value: typed(inputs.murrumPct) },
          {
            key: 'rock',
            label: 'Disintegrated or soft rock (rest)',
            unit: '%',
            kind: 'formula',
            formula: (cell) =>
              `100-(${cell('soft')}+${cell('hard')}+${cell('murrum')})`,
            value: 100 - (soft + hard + murrum),
          },
        ],
      },
      {
        title: 'E. Rates',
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
        cConst: 1,
        e: ref.length,
        f: `ROUND(AVERAGE(${ref.top},${ref.bottom}),2)`,
        g: ref.depth,
        h: `ROUND(E${r('bulk-excavation')}*F${r('bulk-excavation')}*G${r('bulk-excavation')},2)`,
      },
      soft: { ...percentOf('soft', soft), h: `ROUND(H${r('bulk-excavation')}*C${r('soft')}/100,2)` },
      hard: { ...percentOf('hard', hard), h: `ROUND(H${r('bulk-excavation')}*C${r('hard')}/100,2)` },
      murrum: { ...percentOf('murrum', murrum), h: `ROUND(H${r('bulk-excavation')}*C${r('murrum')}/100,2)` },
      rock: { ...percentOf('rock', 100 - (soft + hard + murrum)), h: `ROUND(H${r('bulk-excavation')}*C${r('rock')}/100,2)` },
    }),
    data
  )

  // ---- Abstract ----
  const abstract = buildContourTrenchAbstract(result.quantities, data.tasks, data.sorCode)
  const source: Record<string, string> = {
    survey: 'survey',
    soft: 'soft',
    hard: 'hard',
    murrum: 'murrum',
    rock: 'rock',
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
    'Cost of Contour Trench',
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
      { label: 'Total Length of Contour Trench in (meter)', formula: ref.length, value: result.totalLength },
      { label: 'Top Width of Contour Trench in (meter)', ...show('top', typed(inputs.topWidth)) },
      { label: 'Bottom Width of Contour Trench in (meter)', ...show('bottom', typed(inputs.bottomWidth)) },
      { label: 'Depth of Contour Trench in (meter)', ...show('depth', typed(inputs.depth)) },
      { label: 'Average Length of one Trench in (meter)', ...show('avgLength', typed(inputs.avgLength)) },
      { label: 'Number of Trench per ha', ...show('perHa', typed(inputs.trenchesPerHa)) },
      { label: 'Total Area for treatment in ha', ...show('area', typed(inputs.areaHa)) },
      { label: 'Net Treatable Area in ha', ...show('netArea', typed(inputs.netAreaHa)) },
      { label: 'Average Slope of the treatable area (in %)', ...show('slope', typed(inputs.slopePct)) },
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
