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
  typed,
  workDetailLines,
} from './excelParts'
import type { AbstractLine } from './excelParts'
import { calculateStoneFarmBunding } from '../activities/stone-farm-bunding/stoneFarmBundingCalc'
import { buildStoneFarmBundingAbstract } from '../activities/stone-farm-bunding/stoneFarmBundingAbstract'
import type { StoneFarmBundingInputs } from '../activities/stone-farm-bunding/stoneFarmBundingInputs'
import { round2 } from '../components/rounding'

// Excel download of the Stone Farm Bunding estimate (see earthenExcel.ts).

export async function buildStoneFarmBundingExcel(
  inputs: StoneFarmBundingInputs,
  data: ExportData
): Promise<Uint8Array> {
  const bottomValue = round2(
    num(inputs.topWidth) +
      (num(inputs.usSlope) + num(inputs.dsSlope)) * num(inputs.height)
  )

  // ---- Input Sheet ----
  const { sheet: inputSheet, ref } = buildInputSheet(
    [
      workDetailLines(inputs, data),
      {
        title: 'B. Area and stone farm bund',
        lines: [
          { key: 'area', label: 'Total Area for treatment', unit: 'ha', kind: 'number', value: typed(inputs.areaHa) },
          { key: 'top', label: 'Top Width of Stone farm bund', unit: 'm', kind: 'number', value: typed(inputs.topWidth) },
          { key: 'us', label: 'Upstream side slope of Stone farm bund (V:H), 1 :', unit: '', kind: 'number', value: typed(inputs.usSlope) },
          { key: 'ds', label: 'Downstream side slope of Stone farm bund (V:H), 1 :', unit: '', kind: 'number', value: typed(inputs.dsSlope) },
          { key: 'height', label: 'Height of Stone farm bund', unit: 'm', kind: 'number', value: typed(inputs.height) },
          { key: 'length', label: 'Total Length of Stone farm bund', unit: 'm', kind: 'number', value: typed(inputs.totalLength) },
          {
            key: 'bottom',
            label: 'Bottom Width of Stone farm bund (calculated)',
            unit: 'm',
            kind: 'formula',
            formula: (cell) =>
              `ROUND(${cell('top')}+(${cell('us')}+${cell('ds')})*${cell('height')},2)`,
            value: bottomValue,
          },
        ],
      },
      {
        title: 'C. Rates',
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
  const result = calculateStoneFarmBunding(inputs)

  const { sheet: quantity, rowOf } = buildQuantitySheet(
    result.rows,
    (r) => ({
      survey: { cConst: 1, e: ref.length, h: `ROUND(E${r('survey')}*C${r('survey')},2)` },
      bund: {
        e: ref.length,
        f: `ROUND(AVERAGE(${ref.top},${ref.bottom}),2)`,
        g: ref.height,
        h: `ROUND(E${r('bund')}*F${r('bund')}*G${r('bund')},2)`,
      },
      stacking: { h: `H${r('bund')}` },
      collection: { h: `H${r('bund')}` },
    }),
    data
  )

  // ---- Abstract ----
  const abstract = buildStoneFarmBundingAbstract(
    result.quantities,
    data.tasks,
    data.sorCode
  )
  const source: Record<string, string> = {
    survey: 'survey',
    stacking: 'stacking',
    collection: 'collection',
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
    'Cost of Stone Farm Bunding',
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
      { label: 'Total Length of Stone farm bund in (meter)', ...show('length', typed(inputs.totalLength)) },
      { label: 'Height of Stone farm bund in (meter)', ...show('height', typed(inputs.height)) },
      { label: 'Top Width of Stone farm bund in (meter)', ...show('top', typed(inputs.topWidth)) },
      { label: 'Bottom Width of Stone farm bund in (meter)', formula: ref.bottom, value: bottomValue },
      { label: 'Upstream side slope of Stone farm bund (V:H), 1 :', ...show('us', typed(inputs.usSlope)) },
      { label: 'Downstream side slope of Stone farm bund (V:H), 1 :', ...show('ds', typed(inputs.dsSlope)) },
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
