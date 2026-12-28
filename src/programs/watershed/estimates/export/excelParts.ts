import { mergeCells, newSheet, setCell } from './xlsxWriter'
import type { Sheet, Style } from './xlsxWriter'
import {
  INPUT_YELLOW,
  MONEY,
  addHeading,
  centerStyle,
  headerStyle,
  numberStyle,
  sectionStyle,
  textStyle,
  totalStyle,
} from './excelCommon'
import type { ExportData } from './excelCommon'
import { round2, roundRupee } from '../components/rounding'
import { labourNumbers } from '../components/labourCost'

// Building blocks for the Input Sheet, Basic Detail, Quantity Sheet and
// Abstract of every structure's Excel file. Each structure only says WHAT
// goes in its sheets and which formulas it uses.

export const INPUT_SHEET = "'Input Sheet'"
export const QUANTITY_SHEET = "'Quantity Sheet'"

export function num(value: string): number {
  const number = Number(value)

  return value.trim() !== '' && Number.isFinite(number) ? number : 0
}

// A typed number, or an empty cell when nothing was typed.
export function typed(value: string): number | string {
  return value.trim() !== '' && Number.isFinite(Number(value))
    ? Number(value)
    : ''
}

// "the value of an Input Sheet cell", empty when that cell is empty.
export function link(cell: string): string {
  return `IF(${cell}="","",${cell})`
}

// ---- Input Sheet ----------------------------------------------------------------

export type InputLine = {
  key: string
  label: string
  unit: string
  kind: 'text' | 'number' | 'formula'
  value?: string | number
  // For kind 'formula': builds the formula from the cells of earlier lines.
  formula?: (cell: (key: string) => string) => string
  numFmt?: string
}

export type InputSection = { title: string; lines: InputLine[] }

export type InputRefs = Record<string, string>

export function buildInputSheet(
  sections: InputSection[],
  data: ExportData
): { sheet: Sheet; ref: InputRefs } {
  const sheet = newSheet('Input Sheet')
  const ref: InputRefs = {}
  const local: Record<string, string> = {}

  sheet.colWidths.set(1, 7)
  sheet.colWidths.set(2, 52)
  sheet.colWidths.set(3, 24)
  sheet.colWidths.set(4, 12)

  addHeading(sheet, 4, 'Input Sheet', data)

  mergeCells(sheet, 1, 5, 4, 5, {
    value: 'Type only in the yellow cells. Everything else is calculated.',
    style: { italic: true, color: '555555', align: 'center' },
  })

  let row = 6
  let serial = 0

  sections.forEach((section) => {
    mergeCells(sheet, 1, row, 4, row, {
      value: section.title,
      style: sectionStyle,
    })
    row += 1

    section.lines.forEach((line) => {
      serial += 1
      ref[line.key] = `${INPUT_SHEET}!$C$${row}`
      local[line.key] = `C${row}`

      setCell(sheet, 1, row, { value: serial, style: centerStyle })
      setCell(sheet, 2, row, { value: line.label, style: textStyle })

      const style: Style =
        line.kind === 'formula'
          ? { border: true, align: 'right', numFmt: line.numFmt }
          : line.kind === 'text'
            ? { border: true, fill: INPUT_YELLOW, wrap: true }
            : {
                border: true,
                fill: INPUT_YELLOW,
                align: 'right',
                numFmt: line.numFmt,
              }

      setCell(sheet, 3, row, {
        value: line.value,
        formula: line.formula?.((key) => local[key]),
        style,
      })
      setCell(sheet, 4, row, { value: line.unit, style: textStyle })

      row += 1
    })
  })

  return { sheet, ref }
}

// The "Work details" block every structure starts with.
export function workDetailLines(
  inputs: { latitude: string; longitude: string },
  data: ExportData
): InputSection {
  return {
    title: 'A. Work details',
    lines: [
      { key: 'project', label: 'Name of Project', unit: '', kind: 'text', value: data.projectName },
      { key: 'work', label: 'Name of Work', unit: '', kind: 'text', value: data.workName },
      { key: 'farmer', label: 'Name of the Farmer', unit: '', kind: 'text', value: data.farmer },
      { key: 'survey', label: 'Survey Number', unit: '', kind: 'text', value: data.survey },
      { key: 'village', label: 'Name of Village', unit: '', kind: 'text', value: data.village },
      { key: 'panchayat', label: 'Name of Panchayat', unit: '', kind: 'text', value: data.panchayat },
      { key: 'block', label: 'Name of Block', unit: '', kind: 'text', value: data.block },
      { key: 'funder', label: 'Funding Agency', unit: '', kind: 'text', value: data.funder },
      {
        key: 'latitude',
        label: 'Latitude (Degree)',
        unit: 'degree',
        kind: 'number',
        value: typed(inputs.latitude),
        numFmt: '0.000000',
      },
      {
        key: 'longitude',
        label: 'Longitude (Degree)',
        unit: 'degree',
        kind: 'number',
        value: typed(inputs.longitude),
        numFmt: '0.000000',
      },
    ],
  }
}

// ---- Basic Detail --------------------------------------------------------------

export type BasicRow = {
  label: string
  formula?: string
  value: string | number
  numFmt?: string
}

export function buildBasicDetailSheet(
  rows: BasicRow[],
  data: ExportData
): Sheet {
  const sheet = newSheet('Basic Detail')

  sheet.colWidths.set(1, 7)
  sheet.colWidths.set(2, 58)
  sheet.colWidths.set(3, 30)

  addHeading(sheet, 3, 'Basic Detail', data)

  rows.forEach((item, index) => {
    const row = 6 + index

    setCell(sheet, 1, row, { value: index + 1, style: centerStyle })
    setCell(sheet, 2, row, { value: item.label, style: textStyle })
    setCell(sheet, 3, row, {
      formula: item.formula || undefined,
      value: item.value,
      style: { border: true, align: 'left', numFmt: item.numFmt ?? 'General' },
    })
  })

  return sheet
}

// The first rows of every Basic Detail: names taken from the Input Sheet and
// the estimated cost taken from the Abstract.
export function basicDetailStart(
  data: ExportData,
  ref: InputRefs,
  cost: { cell: string; value: number },
  rupeeFormat: string
): BasicRow[] {
  return [
    { label: 'Name of Project', formula: link(ref.project), value: data.projectName },
    { label: 'Name of Work', formula: link(ref.work), value: data.workName },
    { label: 'Technical Sanction No. and date', value: data.technicalSanction },
    {
      label: 'Administrative Sanction No. and date',
      value: data.administrativeSanction,
    },
    { label: 'Name of the Farmer', formula: link(ref.farmer), value: data.farmer },
    { label: 'Survey Number', formula: link(ref.survey), value: data.survey },
    { label: 'Name of Village', formula: link(ref.village), value: data.village },
    { label: 'Name of Panchayat', formula: link(ref.panchayat), value: data.panchayat },
    { label: 'Name of Block', formula: link(ref.block), value: data.block },
    { label: 'Funding Agency', formula: link(ref.funder), value: data.funder },
    {
      label: 'Estimated Cost of the Work (₹)',
      formula: cost.cell,
      value: cost.value,
      numFmt: rupeeFormat,
    },
    ...data.funding.map(([label, value]) => ({ label, value })),
    ...labourBasicRows(data, cost.value, rupeeFormat),
  ]
}

// Labour cost, Material cost, Wage rate and Person days (after the cost).
function labourBasicRows(
  data: ExportData,
  estimatedCost: number,
  rupeeFormat: string
): BasicRow[] {
  const result = labourNumbers(
    data.labourCost,
    data.wageRate,
    estimatedCost,
    data.skilledLabourCost,
    data.skilledWageRate
  )

  return [
    {
      label: 'Labour cost (₹)',
      value: result.labour ?? '',
      numFmt: rupeeFormat,
    },
    {
      label: 'Skilled labour cost (₹)',
      value: result.skilled ?? '',
      numFmt: rupeeFormat,
    },
    {
      label: 'Material cost (₹)',
      value: result.material ?? '',
      numFmt: rupeeFormat,
    },
    {
      label: 'Wage rate (₹ per day)',
      value: result.wage ?? '',
      numFmt: rupeeFormat,
    },
    {
      label: 'Skilled wage rate (₹ per day)',
      value: result.skilledWage ?? '',
      numFmt: rupeeFormat,
    },
    {
      label: 'Employment to be generated (Person days)',
      value: result.personDays ?? '',
    },
    {
      label: 'Skilled labour days',
      value: result.skilledDays ?? '',
    },
  ]
}

export function basicDetailEnd(
  inputs: { latitude: string; longitude: string },
  ref: InputRefs
): BasicRow[] {
  return [
    {
      label: 'Latitude (Degree)',
      formula: link(ref.latitude),
      value: typed(inputs.latitude),
      numFmt: '0.000000',
    },
    {
      label: 'Longitude (Degree)',
      formula: link(ref.longitude),
      value: typed(inputs.longitude),
      numFmt: '0.000000',
    },
  ]
}

// ---- Quantity Sheet ------------------------------------------------------------

export type QtyRowLike = {
  key: string
  sr: string
  item: string
  kind: 'line' | 'heading' | 'total'
  unit?: string
  length?: number
  width?: number
  height?: number
  quantity?: number
}

// Formulas of one row. C = Nos or %, E = length, F = average width,
// G = height / depth, H = total quantity.
export type QtyFormula = {
  c?: string
  cv?: number
  cStyle?: Style
  // A fixed number typed in column C (for example 1).
  cConst?: number
  e?: string
  f?: string
  g?: string
  h?: string
}

export const pctStyle: Style = {
  border: true,
  align: 'right',
  valign: 'top',
  numFmt: 'General" %"',
}

export function buildQuantitySheet(
  rows: QtyRowLike[],
  makeFormulas: (row: (key: string) => number) => Record<string, QtyFormula>,
  data: ExportData,
  // Row of the column headings (6 normally; lower when another table is
  // placed above the quantities).
  headerRow = 6
): { sheet: Sheet; rowOf: Record<string, number> } {
  const sheet = newSheet('Quantity Sheet')
  const rowOf: Record<string, number> = {}

  const widths = [7, 62, 11, 14, 12, 12, 12, 14]

  widths.forEach((width, index) => sheet.colWidths.set(index + 1, width))

  addHeading(sheet, 8, 'Quantity Sheet', data)

  ;[
    'Sr. No.',
    'Item',
    'Nos / %',
    'Unit',
    'Length in meter',
    'Average width in meter',
    'Height / Depth in meter',
    'Total Quantity',
  ].forEach((head, index) => {
    setCell(sheet, index + 1, headerRow, { value: head, style: headerStyle })
  })
  sheet.rowHeights.set(headerRow, 46)

  rows.forEach((item, index) => {
    rowOf[item.key] = headerRow + 1 + index
  })

  const formulas = makeFormulas((key) => rowOf[key])

  rows.forEach((item) => {
    const row = rowOf[item.key]
    const f = formulas[item.key] ?? {}

    if (item.kind === 'heading') {
      setCell(sheet, 1, row, {
        value: item.sr,
        style: { ...sectionStyle, align: 'center' },
      })
      mergeCells(sheet, 2, row, 8, row, { value: item.item, style: sectionStyle })

      return
    }

    const total = item.kind === 'total'
    const numeric: Style = total ? totalStyle : numberStyle
    const text: Style = total ? { ...totalStyle, align: 'left' } : textStyle

    setCell(sheet, 1, row, {
      value: item.sr,
      style: total ? { ...totalStyle, align: 'center' } : centerStyle,
    })
    setCell(sheet, 2, row, { value: item.item, style: text })

    if (f.cConst !== undefined) {
      setCell(sheet, 3, row, {
        value: f.cConst,
        style: { ...numberStyle, numFmt: 'General' },
      })
    } else if (f.c) {
      setCell(sheet, 3, row, { formula: f.c, value: f.cv, style: f.cStyle })
    } else {
      setCell(sheet, 3, row, { style: numeric })
    }

    setCell(sheet, 4, row, { value: item.unit ?? '', style: text })

    const calc = (
      column: number,
      formula: string | undefined,
      value: number | undefined
    ) =>
      setCell(sheet, column, row, {
        formula,
        value: formula === undefined ? undefined : value,
        style: numeric,
      })

    calc(5, f.e, item.length)
    calc(6, f.f, item.width)
    calc(7, f.g, item.height)
    calc(8, f.h, item.quantity)
  })

  return { sheet, rowOf }
}

// ---- Abstract --------------------------------------------------------------------

export type AbstractLine = {
  sr: string
  taskNumber: string
  item: string
  unit: string
  quantity: number
  rate: number | null
  cost: number | null
  // Formula giving the quantity, from the Quantity Sheet.
  quantityFormula: string
}

const moneyStyle: Style = { ...numberStyle, numFmt: MONEY }
// Rates are typed values (taken from the SOR), so they are yellow.
const rateStyle: Style = { ...moneyStyle, fill: INPUT_YELLOW }

// For a structure whose lines are for ONE unit (for example one Boulder
// Check): the cost of one, the number of units and the cost of all of them.
export type AbstractMultiple = {
  countLabel: string
  allLabel: string
  // Formula giving the number of units, from the Input Sheet.
  countFormula: string
  count: number
}

export function buildAbstractSheet(
  lines: AbstractLine[],
  costLabel: string,
  data: ExportData,
  multiple?: AbstractMultiple
): { sheet: Sheet; grandCell: string; grand: number } {
  const sheet = newSheet('Abstract')
  const widths = [7, 14, 62, 14, 13, 13, 18]

  widths.forEach((width, index) => sheet.colWidths.set(index + 1, width))

  addHeading(sheet, 7, 'Abstract', data)

  if (data.sorCode) {
    mergeCells(sheet, 1, 5, 7, 5, {
      value: `SOR: ${data.sorCode} (applied ${data.sorAppliedDate})`,
      style: { bold: true, align: 'center' },
    })
  }

  ;[
    'Sr. No.',
    'SOR task no.',
    'Item',
    'Unit',
    'Quantity',
    'Rate (₹)',
    'Total Cost (₹)',
  ].forEach((head, index) => {
    setCell(sheet, index + 1, 6, { value: head, style: headerStyle })
  })
  sheet.rowHeights.set(6, 32)

  let row = 7
  const first = row
  let costOfWork = 0

  lines.forEach((line) => {
    const cost = line.cost ?? 0

    costOfWork += cost

    setCell(sheet, 1, row, { value: Number(line.sr), style: centerStyle })
    setCell(sheet, 2, row, { value: line.taskNumber, style: textStyle })
    setCell(sheet, 3, row, { value: line.item, style: textStyle })
    setCell(sheet, 4, row, { value: line.unit, style: textStyle })
    setCell(sheet, 5, row, {
      formula: line.quantityFormula,
      value: line.quantity,
      style: numberStyle,
    })
    setCell(sheet, 6, row, { value: line.rate ?? '', style: rateStyle })
    setCell(sheet, 7, row, {
      formula: `ROUND(E${row}*F${row},2)`,
      value: cost,
      style: moneyStyle,
    })

    row += 1
  })

  const last = row - 1
  const costRow = row
  const one = round2(costOfWork)
  const cost = multiple ? round2(one * multiple.count) : one
  const facility = round2(cost * 0.03)
  const subTotal = round2(cost + facility)
  const supervision = round2(subTotal * 0.02)
  const grand = roundRupee(subTotal + supervision)

  const summary = (
    at: number,
    label: string,
    formula: string,
    value: number,
    style: Style,
    format: string
  ) => {
    mergeCells(sheet, 1, at, 6, at, {
      value: label,
      style: { ...style, align: 'left', numFmt: undefined },
    })
    setCell(sheet, 7, at, { formula, value, style: { ...style, numFmt: format } })
  }

  const plain: Style = { border: true, align: 'right' }

  summary(costRow, costLabel, `ROUND(SUM(G${first}:G${last}),2)`, one, totalStyle, MONEY)

  // The row that holds the cost of the work the percentages are taken from.
  let base = costRow

  if (multiple) {
    summary(
      costRow + 1,
      multiple.countLabel,
      multiple.countFormula,
      multiple.count,
      plain,
      'General'
    )
    summary(
      costRow + 2,
      multiple.allLabel,
      `ROUND(G${costRow}*G${costRow + 1},2)`,
      cost,
      totalStyle,
      MONEY
    )
    base = costRow + 2
  }

  summary(base + 1, 'Add @3% for Work site facility', `ROUND(G${base}*0.03,2)`, facility, plain, MONEY)
  summary(base + 2, 'Sub Total', `ROUND(G${base}+G${base + 1},2)`, subTotal, totalStyle, MONEY)
  summary(base + 3, 'Add @2% for Supervision cost', `ROUND(G${base + 2}*0.02,2)`, supervision, plain, MONEY)
  summary(
    base + 4,
    'Grand Total Cost',
    `ROUND(G${base + 2}+G${base + 3},0)`,
    grand,
    { ...totalStyle, fill: 'CFE3D6', size: 12 },
    '[>=10000000]"₹ "##\\,##\\,##\\,##0;[>=100000]"₹ "##\\,##\\,##0;"₹ "##,##0'
  )

  return { sheet, grandCell: `Abstract!G${base + 4}`, grand }
}
