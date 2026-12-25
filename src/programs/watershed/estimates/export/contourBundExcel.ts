import { buildWorkbook } from './xlsxWriter'
import {
  RUPEE,
  buildDrawingSheet,
  buildParticipantSheet,
  numberStyle,
} from './excelCommon'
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
import { calculateContourBund } from '../activities/contour-bund/contourBundCalc'
import { buildContourBundAbstract } from '../activities/contour-bund/contourBundAbstract'
import type { ContourBundInputs } from '../activities/contour-bund/contourBundInputs'
import { round2 } from '../components/rounding'

// Excel download of the Contour Bund estimate.
// Sheets: Input Sheet, Basic Detail, Quantity Sheet, Abstract, Drawing,
// Participant List. The Input Sheet holds what staff typed (yellow cells);
// every other number is a live formula, rounded to 2 decimals at each step
// exactly like the screen and the PDF. The Grand Total is a whole rupee.

export async function buildContourBundExcel(
  inputs: ContourBundInputs,
  data: ExportData
): Promise<Uint8Array> {
  const transport = data.tasks.find((item) => item.id === inputs.transportTaskId)
  const labour = num(inputs.labourPct)
  const soft = num(inputs.softPct)
  const hard = num(inputs.hardPct)
  const murrum = num(inputs.murrumPct)

  // ---- Input Sheet ----
  const { sheet: inputSheet, ref } = buildInputSheet(
    [
      workDetailLines(inputs, data),
      {
        title: 'B. Area and contour bund',
        lines: [
          { key: 'area', label: 'Total Area of the plot', unit: 'ha', kind: 'number', value: typed(inputs.areaHa) },
          { key: 'top', label: 'Top Width of Earthen Contour bund', unit: 'm', kind: 'number', value: typed(inputs.topWidth) },
          { key: 'us', label: 'Upstream side slope of Earthen Contour bund (V:H), 1 :', unit: '', kind: 'number', value: typed(inputs.usSlope) },
          { key: 'ds', label: 'Downstream side slope of Earthen Contour bund (V:H), 1 :', unit: '', kind: 'number', value: typed(inputs.dsSlope) },
          { key: 'height', label: 'Height of Earthen Contour bund', unit: 'm', kind: 'number', value: typed(inputs.height) },
          { key: 'length', label: 'Total Length of Earthen Contour bund', unit: 'm', kind: 'number', value: typed(inputs.totalLength) },
          { key: 'avgslope', label: 'Average slope of field', unit: '%', kind: 'number', value: typed(inputs.averageSlopePct) },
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
        title: 'D. Stone outlet',
        lines: [
          { key: 'outletNumber', label: 'Number of Stone outlet', unit: 'nos', kind: 'number', value: typed(inputs.outletNumber) },
          { key: 'outletLength', label: 'Length of Outlet', unit: 'm', kind: 'number', value: typed(inputs.outletLength) },
          { key: 'outletTop', label: 'Top Width of Outlet', unit: 'm', kind: 'number', value: typed(inputs.outletTopWidth) },
          { key: 'outletBottom', label: 'Bottom Width of Outlet', unit: 'm', kind: 'number', value: typed(inputs.outletBottomWidth) },
          { key: 'outletHeight', label: 'Height of Outlet', unit: 'm', kind: 'number', value: typed(inputs.outletHeight) },
        ],
      },
      {
        title: 'E. Transportation and rates',
        lines: [
          { key: 'lead', label: 'Lead (distance of transportation of stone)', unit: 'km', kind: 'number', value: typed(inputs.leadKm) },
          { key: 'transportPct', label: 'Stone transportation required', unit: '%', kind: 'number', value: typed(inputs.transportPct) },
          { key: 'transportTask', label: 'Stone Transportation Task ID', unit: '', kind: 'text', value: transport?.taskNumber ?? '' },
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
  const result = calculateContourBund(inputs)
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
        f: `ROUND((G${r('bulk-excavation')}*(${ref.us}+${ref.ds})+2*${ref.top})/2,2)`,
        g: ref.height,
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
      outlet: {
        c: ref.outletNumber,
        cv: num(inputs.outletNumber),
        cStyle: { ...numberStyle, numFmt: 'General' },
        e: ref.outletLength,
        f: `ROUND(AVERAGE(${ref.outletTop},${ref.outletBottom}),2)`,
        g: ref.outletHeight,
        h: `ROUND(C${r('outlet')}*E${r('outlet')}*F${r('outlet')}*G${r('outlet')},2)`,
      },
      stacking: { h: `H${r('outlet')}` },
      collection: { h: `H${r('outlet')}` },
      'extra-stone': { h: `ROUND(H${r('outlet')}*0.15,2)` },
      transport: {
        ...percentOf('transportPct', num(inputs.transportPct)),
        h: `ROUND((H${r('extra-stone')}+H${r('outlet')})*C${r('transport')}/100,2)`,
      },
      lead: {
        c: ref.lead,
        cv: num(inputs.leadKm),
        cStyle: { ...numberStyle, numFmt: 'General" km"' },
        h: `H${r('transport')}`,
      },
    }),
    data
  )

  // ---- Abstract ----
  const abstract = buildContourBundAbstract(
    result.quantities,
    data.tasks,
    inputs.transportTaskId,
    data.sorCode
  )
  const source: Record<string, string> = {
    survey: 'survey',
    soft: 'soft',
    hard: 'hard',
    murrum: 'murrum',
    rock: 'rock',
    machine: 'machine-work',
    stacking: 'stacking',
    collection: 'collection',
    transport: 'lead',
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
    'Cost of Contour Bund',
    data
  )

  // ---- Basic Detail ----
  const bottom = round2(
    num(inputs.topWidth) +
      (num(inputs.usSlope) + num(inputs.dsSlope)) * num(inputs.height)
  )
  const basic = buildBasicDetailSheet(
    [
      ...basicDetailStart(data, ref, { cell: grandCell, value: grand }, RUPEE),
      { label: 'Total Length of Earthen Contour bund in (meter)', formula: `IF(${ref.length}="","",${ref.length})`, value: typed(inputs.totalLength) },
      { label: 'Height of Earthen Contour bund in (meter)', formula: `IF(${ref.height}="","",${ref.height})`, value: typed(inputs.height) },
      { label: 'Top Width of Earthen Contour bund in (meter)', formula: `IF(${ref.top}="","",${ref.top})`, value: typed(inputs.topWidth) },
      { label: 'Bottom Width of Earthen Contour bund in (meter)', formula: `ROUND(${ref.top}+(${ref.us}+${ref.ds})*${ref.height},2)`, value: bottom },
      { label: 'Upstream side slope of Earthen Contour bund (V:H), 1 :', formula: `IF(${ref.us}="","",${ref.us})`, value: typed(inputs.usSlope) },
      { label: 'Downstream side slope of Earthen Contour bund (V:H), 1 :', formula: `IF(${ref.ds}="","",${ref.ds})`, value: typed(inputs.dsSlope) },
      { label: 'Total Area of the plot in ha', formula: `IF(${ref.area}="","",${ref.area})`, value: typed(inputs.areaHa) },
      { label: 'Number of Stone outlet', formula: `IF(${ref.outletNumber}="","",${ref.outletNumber})`, value: typed(inputs.outletNumber) },
      { label: 'Length of Outlet in meter', formula: `IF(${ref.outletLength}="","",${ref.outletLength})`, value: typed(inputs.outletLength) },
      { label: 'Top Width of Outlet in meter', formula: `IF(${ref.outletTop}="","",${ref.outletTop})`, value: typed(inputs.outletTopWidth) },
      { label: 'Bottom Width of Outlet in meter', formula: `IF(${ref.outletBottom}="","",${ref.outletBottom})`, value: typed(inputs.outletBottomWidth) },
      { label: 'Height of Outlet in meter', formula: `IF(${ref.outletHeight}="","",${ref.outletHeight})`, value: typed(inputs.outletHeight) },
      { label: 'Number of Stone Exit', formula: `IF(${ref.outletNumber}="","",${ref.outletNumber})`, value: typed(inputs.outletNumber) },
      { label: 'Distance of Transportation of loose stone in KM', formula: `IF(${ref.lead}="","",${ref.lead})`, value: typed(inputs.leadKm) },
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
