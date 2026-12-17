import { buildWorkbook, mergeCells, setCell } from './xlsxWriter'
import type { Sheet } from './xlsxWriter'
import {
  RUPEE,
  buildDrawingSheet,
  buildParticipantSheet,
  centerStyle,
  headerStyle,
  numberStyle,
  sectionStyle,
  totalStyle,
} from './excelCommon'
import type { ExportData } from './excelCommon'
import {
  basicDetailEnd,
  basicDetailStart,
  buildAbstractSheet,
  buildBasicDetailSheet,
  buildInputSheet,
  buildQuantitySheet,
  link,
  num,
  pctStyle,
  typed,
  workDetailLines,
} from './excelParts'
import type { AbstractLine, InputLine, QtyFormula } from './excelParts'
import {
  CLEARANCE_EXTRA,
  EXTRA_STONE_FRACTION,
  FOUNDATION_TRENCHES,
  calculateBoulderCheck,
  readingPoints,
} from '../activities/boulder-check/boulderCheckCalc'
import { buildBoulderCheckAbstract } from '../activities/boulder-check/boulderCheckAbstract'
import type { BoulderCheckInputs } from '../activities/boulder-check/boulderCheckInputs'

// Excel download of the Boulder Check estimate.
// Sheets: Input Sheet, Basic Detail, Quantity Sheet, Abstract, Drawing,
// Participant List. The Input Sheet holds what staff typed (yellow cells);
// every other number is a live formula, rounded to 2 decimals at each step
// exactly like the screen and the PDF. The Grand Total is a whole rupee.
// All quantities are for ONE Boulder Check; the Abstract multiplies by the
// number of Boulder Checks.

export async function buildBoulderCheckExcel(
  inputs: BoulderCheckInputs,
  data: ExportData
): Promise<Uint8Array> {
  const transport = data.tasks.find((item) => item.id === inputs.transportTaskId)
  const soft = num(inputs.softPct)
  const hard = num(inputs.hardPct)
  const murrum = num(inputs.murrumPct)

  const result = calculateBoulderCheck(inputs)
  const { points } = readingPoints(inputs)
  const count = points.length
  const hasSize = count >= 2

  // ---- Input Sheet ----
  const readingLines: InputLine[] = []

  points.forEach((point, index) => {
    readingLines.push(
      {
        key: `ch${index}`,
        label: `Chainage of reading ${index + 1}`,
        unit: 'm',
        kind: 'number',
        value: point.chainage,
      },
      {
        key: `h${index}`,
        label: `Height of reading ${index + 1}`,
        unit: 'm',
        kind: 'number',
        value: point.height,
      }
    )
  })

  readingLines.push(
    hasSize
      ? {
          key: 'length',
          label: 'Total Length of Boulder Check (last chainage - first chainage)',
          unit: 'm',
          kind: 'formula',
          formula: (cell) =>
            `ROUND(${cell(`ch${count - 1}`)}-${cell('ch0')},2)`,
          value: result.length,
        }
      : { key: 'length', label: 'Total Length of Boulder Check', unit: 'm', kind: 'number', value: '' },
    hasSize
      ? {
          key: 'maxHeight',
          label: 'Height of Boulder Check (highest point of the readings)',
          unit: 'm',
          kind: 'formula',
          formula: (cell) =>
            `MAX(${points.map((_, index) => cell(`h${index}`)).join(',')})`,
          value: result.maxHeight,
        }
      : { key: 'maxHeight', label: 'Height of Boulder Check', unit: 'm', kind: 'number', value: '' }
  )

  const { sheet: inputSheet, ref } = buildInputSheet(
    [
      workDetailLines(inputs, data),
      { title: 'B. Measurement Sheet (cross section of the nala)', lines: readingLines },
      {
        title: 'C. Boulder Check (filled one time)',
        lines: [
          { key: 'area', label: 'Total Area of the plot', unit: 'ha', kind: 'number', value: typed(inputs.areaHa) },
          { key: 'top', label: 'Top Width of Boulder Check', unit: 'm', kind: 'number', value: typed(inputs.topWidth) },
          { key: 'us', label: 'Upstream side slope of Boulder Check (V:H), 1 :', unit: '', kind: 'number', value: typed(inputs.usSlope) },
          { key: 'ds', label: 'Downstream side slope of Boulder Check (V:H), 1 :', unit: '', kind: 'number', value: typed(inputs.dsSlope) },
          { key: 'fDepth', label: 'Depth of foundation trench', unit: 'm', kind: 'number', value: typed(inputs.foundationDepth) },
          { key: 'fWidth', label: 'Width of foundation trench', unit: 'm', kind: 'number', value: typed(inputs.foundationWidth) },
          { key: 'number', label: 'Total Number of Boulder Checks', unit: 'nos', kind: 'number', value: typed(inputs.numberOfChecks) },
        ],
      },
      {
        title: 'D. Soil type of the foundation excavation',
        lines: [
          { key: 'soft', label: 'In loose or soft soil', unit: '%', kind: 'number', value: typed(inputs.softPct) },
          { key: 'hard', label: 'In dense or hard soil', unit: '%', kind: 'number', value: typed(inputs.hardPct) },
          { key: 'murrum', label: 'In hard moorum', unit: '%', kind: 'number', value: typed(inputs.murrumPct) },
          {
            key: 'rock',
            label: 'In disintegrated or soft rock (rest)',
            unit: '%',
            kind: 'formula',
            formula: (cell) =>
              `100-(${cell('soft')}+${cell('hard')}+${cell('murrum')})`,
            value: 100 - (soft + hard + murrum),
          },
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
  // Layout: heading (rows 1-5), "volume" title (6), its column headings (7),
  // one row per reading, the total, an empty row, then the quantity table.
  const volumeHeader = 7
  const volumeFirst = volumeHeader + 1
  const volumeTotalRow = volumeFirst + result.volumeRows.length
  const itemsHeader = volumeTotalRow + 2
  const volumeTotalCell = `H${volumeTotalRow}`

  const percentOf = (key: string, value: number): QtyFormula => ({
    c: ref[key],
    cv: value,
    cStyle: pctStyle,
  })

  const baseWidthFormula = `ROUND(${ref.top}+${ref.maxHeight}*(${ref.us}+${ref.ds}),2)`

  const { sheet: quantity, rowOf } = buildQuantitySheet(
    result.rows,
    (r) => ({
      jungle: {
        cConst: 1,
        e: ref.length,
        f: `ROUND(${baseWidthFormula}+${CLEARANCE_EXTRA},2)`,
        h: `ROUND(C${r('jungle')}*E${r('jungle')}*F${r('jungle')},2)`,
      },
      excavation: {
        cConst: FOUNDATION_TRENCHES,
        e: ref.length,
        f: ref.fWidth,
        g: ref.fDepth,
        h: `ROUND(C${r('excavation')}*E${r('excavation')}*F${r('excavation')}*G${r('excavation')},2)`,
      },
      soft: { ...percentOf('soft', soft), h: `ROUND(H${r('excavation')}*C${r('soft')}/100,2)` },
      hard: { ...percentOf('hard', hard), h: `ROUND(H${r('excavation')}*C${r('hard')}/100,2)` },
      murrum: { ...percentOf('murrum', murrum), h: `ROUND(H${r('excavation')}*C${r('murrum')}/100,2)` },
      rock: { ...percentOf('rock', 100 - (soft + hard + murrum)), h: `ROUND(H${r('excavation')}*C${r('rock')}/100,2)` },
      stacking: { h: volumeTotalCell },
      collection: { h: volumeTotalCell },
      'extra-stone': { h: `ROUND(H${r('stacking')}*${EXTRA_STONE_FRACTION},2)` },
      transport: {
        ...percentOf('transportPct', num(inputs.transportPct)),
        h: `ROUND((H${r('extra-stone')}+H${r('stacking')})*C${r('transport')}/100,2)`,
      },
      lead: {
        c: ref.lead,
        cv: num(inputs.leadKm),
        cStyle: { ...numberStyle, numFmt: 'General" km"' },
        h: `H${r('transport')}`,
      },
    }),
    data,
    itemsHeader
  )

  addVolumeTable(quantity, {
    first: volumeFirst,
    header: volumeHeader,
    totalRow: volumeTotalRow,
    result,
    ref,
  })

  // ---- Abstract ----
  const abstract = buildBoulderCheckAbstract(
    result.quantities,
    data.tasks,
    inputs.transportTaskId,
    num(inputs.numberOfChecks),
    data.sorCode
  )
  const source: Record<string, string> = {
    jungle: 'jungle',
    soft: 'soft',
    hard: 'hard',
    murrum: 'murrum',
    rock: 'rock',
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
    'Cost of one Boulder Check',
    data,
    {
      countLabel: 'Total Boulder Checks proposed',
      allLabel: 'Cost of all Boulder Checks',
      countFormula: link(ref.number),
      count: num(inputs.numberOfChecks),
    }
  )

  // ---- Basic Detail ----
  const basic = buildBasicDetailSheet(
    [
      ...basicDetailStart(data, ref, { cell: grandCell, value: grand }, RUPEE),
      { label: 'Total Length of Boulder Check in (meter)', formula: link(ref.length), value: hasSize ? result.length : '' },
      { label: 'Height of Boulder Check in (meter)', formula: link(ref.maxHeight), value: hasSize ? result.maxHeight : '' },
      { label: 'Top Width of Boulder Check in (meter)', formula: link(ref.top), value: typed(inputs.topWidth) },
      { label: 'Base Width of Boulder Check in (meter)', formula: baseWidthFormula, value: hasSize ? result.baseWidth : '' },
      { label: 'Upstream side slope of Boulder Check (V:H), 1 :', formula: link(ref.us), value: typed(inputs.usSlope) },
      { label: 'Downstream side slope of Boulder Check (V:H), 1 :', formula: link(ref.ds), value: typed(inputs.dsSlope) },
      { label: 'Depth of foundation trench in (meter)', formula: link(ref.fDepth), value: typed(inputs.foundationDepth) },
      { label: 'Width of foundation trench in (meter)', formula: link(ref.fWidth), value: typed(inputs.foundationWidth) },
      { label: 'Total Number of Boulder Checks', formula: link(ref.number), value: typed(inputs.numberOfChecks) },
      { label: 'Total Area of the plot in ha', formula: link(ref.area), value: typed(inputs.areaHa) },
      { label: 'Distance of Transportation of loose stone in KM', formula: link(ref.lead), value: typed(inputs.leadKm) },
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

// The volume table at the top of the Quantity Sheet: one row per reading of
// the Measurement Sheet, then the total volume of one Boulder Check.
function addVolumeTable(
  sheet: Sheet,
  layout: {
    first: number
    header: number
    totalRow: number
    result: ReturnType<typeof calculateBoulderCheck>
    ref: Record<string, string>
  }
): void {
  const { first, header, totalRow, result, ref } = layout

  mergeCells(sheet, 1, header - 1, 8, header - 1, {
    value: 'Volume of one Boulder Check (from the Measurement Sheet)',
    style: sectionStyle,
  })

  ;[
    'Sr. No.',
    'Chainage',
    'Height',
    'Base width',
    'Cross section',
    'Average cross section',
    'Length',
    'Volume',
  ].forEach((head, index) => {
    setCell(sheet, index + 1, header, { value: head, style: headerStyle })
  })

  result.volumeRows.forEach((row, index) => {
    const at = first + index
    const before = at - 1
    const firstRow = index === 0

    setCell(sheet, 1, at, { value: index + 1, style: centerStyle })
    setCell(sheet, 2, at, { formula: link(ref[`ch${index}`]), value: row.chainage, style: numberStyle })
    setCell(sheet, 3, at, { formula: link(ref[`h${index}`]), value: row.height, style: numberStyle })
    setCell(sheet, 4, at, {
      formula: `ROUND(${ref.top}+C${at}*(${ref.us}+${ref.ds}),2)`,
      value: row.baseWidth,
      style: numberStyle,
    })
    setCell(sheet, 5, at, {
      formula: `ROUND(AVERAGE(D${at},${ref.top})*C${at},2)`,
      value: row.crossSection,
      style: numberStyle,
    })

    if (firstRow) {
      setCell(sheet, 6, at, { style: numberStyle })
      setCell(sheet, 7, at, { style: numberStyle })
      setCell(sheet, 8, at, { style: numberStyle })

      return
    }

    setCell(sheet, 6, at, {
      formula: `ROUND(AVERAGE(E${before},E${at}),2)`,
      value: row.averageCrossSection ?? 0,
      style: numberStyle,
    })
    setCell(sheet, 7, at, {
      formula: `ROUND(B${at}-B${before},2)`,
      value: row.length ?? 0,
      style: numberStyle,
    })
    setCell(sheet, 8, at, {
      formula: `ROUND(F${at}*G${at},2)`,
      value: row.volume ?? 0,
      style: numberStyle,
    })
  })

  mergeCells(sheet, 1, totalRow, 7, totalRow, {
    value: 'Total Volume',
    style: { ...totalStyle, align: 'left' },
  })
  setCell(sheet, 8, totalRow, {
    formula:
      result.volumeRows.length > 0
        ? `ROUND(SUM(H${first}:H${totalRow - 1}),2)`
        : undefined,
    value: result.totalVolume,
    style: totalStyle,
  })

}
