// Structure Entry: the data of one open structure (from the server) and the
// small calculations the screens share.
//
//   ESTIMATED = read from the latest sanctioned estimate (grey, never typed)
//   ACTUAL    = typed after construction, or calculated (also grey)

import type { ParticipantRow } from '../../estimates/components/participants'
import type { PagesData } from './pagesTypes'

export type TechnicalNumbers = {
  areaHa: string
  topWidth: string
  usSlope: string
  dsSlope: string
  height: string
  outletNumber: string
  averageSlopePct: string
}

export type EstimatedNumbers = TechnicalNumbers & {
  totalLength: string
}

// ---- Contour Trench (201) ---------------------------------------------
// Page 1 numbers (typed), page 2 rows, and the Estimated numbers.

export type TrenchNumbers = {
  areaHa: string
  netAreaHa: string
  slopePct: string
  topWidth: string
  bottomWidth: string
  depth: string
}

export type TrenchRow = {
  trenchCount: string
  avgLength: string
  latitude: string
  longitude: string
  remark: string
}

export type TrenchData = {
  estimated: TrenchNumbers & {
    avgLength: string
    trenchesPerHa: string
    totalTrenches: string
    totalLength: string
  }
  actual: TrenchNumbers
  rows: TrenchRow[]
}

// Contour Bund (202), page 2: one row for each stretch of bund.
export type BundRow = {
  length: string
  latitude: string
  longitude: string
  remark: string
}

// ---- Earthen Farm Bunding (203) and Stone Farm Bunding (211) --------------
// One simple page of Technical Details.

export type SimpleNumbers = {
  areaHa: string
  topWidth: string
  bottomWidth: string
  depth: string
  usSlope: string
  dsSlope: string
  height: string
  averageSlopePct: string
  outletNumber: string
}

export type SimpleData = {
  // The boxes of the page, in order. Which ones exist depends on the
  // structure (the Stone Farm Bund has no outlets, the Diversion Drain has
  // Depth and Bottom width instead of Height and slopes).
  fields: string[]
  estimated: Partial<SimpleNumbers> & { totalLength?: string }
  actual: Partial<SimpleNumbers>
}

export type SimpleKey = keyof SimpleNumbers | 'totalLength' | 'baseWidth'

export type SimpleRow = {
  key: SimpleKey
  label: string
  unit: string
  kind: 'typed' | 'calculated'
  whole?: boolean
}

const SIMPLE_LABELS: Record<string, Omit<SimpleRow, 'key'>> = {
  areaHa: { label: 'Gross area', unit: 'ha', kind: 'typed' },
  totalLength: { label: 'Total length', unit: 'm', kind: 'calculated' },
  topWidth: { label: 'Top width', unit: 'm', kind: 'typed' },
  bottomWidth: { label: 'Bottom width', unit: 'm', kind: 'typed' },
  depth: { label: 'Depth', unit: 'm', kind: 'typed' },
  height: { label: 'Height', unit: 'm', kind: 'typed' },
  usSlope: { label: 'Upstream (US) side slope (V:H), 1 :', unit: '', kind: 'typed' },
  dsSlope: { label: 'Downstream (DS) side slope (V:H), 1 :', unit: '', kind: 'typed' },
  baseWidth: { label: 'Base width', unit: 'm', kind: 'calculated' },
  averageSlopePct: { label: 'Average slope of field', unit: '%', kind: 'typed' },
  outletNumber: { label: 'Number of outlets', unit: 'nos', kind: 'typed', whole: true },
}

export function simpleRows(fields: string[]): SimpleRow[] {
  return fields
    .filter((key) => SIMPLE_LABELS[key])
    .map((key) => ({ key: key as SimpleKey, ...SIMPLE_LABELS[key] }))
}

// Typed boxes of the page (not the calculated ones).
export function simpleTypedKeys(fields: string[]): (keyof SimpleNumbers)[] {
  return simpleRows(fields)
    .filter((row) => row.kind === 'typed')
    .map((row) => row.key as keyof SimpleNumbers)
}

export function emptySimple(simple: SimpleData): SimpleNumbers {
  const out: SimpleNumbers = {
    areaHa: '', topWidth: '', bottomWidth: '', depth: '', usSlope: '',
    dsSlope: '', height: '', averageSlopePct: '', outletNumber: '',
  }

  return { ...out, ...simple.actual }
}

export function simpleEstimatedValue(simple: SimpleData, key: SimpleKey): string {
  const e = simple.estimated

  if (key === 'baseWidth') {
    return plain(
      baseWidth({
        topWidth: e.topWidth ?? '',
        usSlope: e.usSlope ?? '',
        dsSlope: e.dsSlope ?? '',
        height: e.height ?? '',
      }),
      2
    )
  }

  if (key === 'totalLength') return plain(num(e.totalLength ?? ''), 2)
  if (key === 'outletNumber') return plain(num(e.outletNumber ?? ''), 0)

  return plain(num(e[key] ?? ''), 4)
}

// Actual Total length = the sum of the lengths of the Actual participants.
export function simpleActualValue(
  actual: SimpleNumbers,
  participants: ParticipantRow[],
  key: SimpleKey
): string {
  if (key === 'baseWidth') return plain(baseWidth(actual), 2)
  if (key === 'totalLength') return plain(actualTotalLength(participants), 2)
  if (key === 'outletNumber') return plain(num(actual.outletNumber), 0)

  return plain(num(actual[key]), 4)
}

// ---- Boulder Check (204): page 1 numbers and page 2 rows ----------------

export type BoulderNumbers = {
  areaHa: string
  averageSlopePct: string
  topWidth: string
  usSlope: string
  dsSlope: string
}

export type BoulderRow = {
  length: string
  height: string
  latitude: string
  longitude: string
  remark: string
}

export const emptyBoulderRow: BoulderRow = {
  length: '', height: '', latitude: '', longitude: '', remark: '',
}

export type BoulderData = {
  estimated: {
    areaHa: string
    topWidth: string
    usSlope: string
    dsSlope: string
    numberOfChecks: string
    length: string
    height: string
  }
  actual: BoulderNumbers
  rows: BoulderRow[]
}

export type BoulderKey =
  | 'areaHa'
  | 'length'
  | 'topWidth'
  | 'height'
  | 'usSlope'
  | 'dsSlope'
  | 'baseWidth'
  | 'averageSlopePct'
  | 'numberOfChecks'

export type BoulderRowDef = {
  key: BoulderKey
  label: string
  unit: string
  kind: 'typed' | 'calculated'
}

// Same order as the other structures.
export const boulderRows: BoulderRowDef[] = [
  { key: 'areaHa', label: 'Gross area', unit: 'ha', kind: 'typed' },
  { key: 'length', label: 'Length of one check (average)', unit: 'm', kind: 'calculated' },
  { key: 'topWidth', label: 'Top width', unit: 'm', kind: 'typed' },
  { key: 'height', label: 'Height (average)', unit: 'm', kind: 'calculated' },
  { key: 'usSlope', label: 'Upstream (US) side slope (V:H), 1 :', unit: '', kind: 'typed' },
  { key: 'dsSlope', label: 'Downstream (DS) side slope (V:H), 1 :', unit: '', kind: 'typed' },
  { key: 'baseWidth', label: 'Base width', unit: 'm', kind: 'calculated' },
  { key: 'averageSlopePct', label: 'Average slope of field', unit: '%', kind: 'typed' },
  { key: 'numberOfChecks', label: 'Number of boulder checks', unit: 'nos', kind: 'calculated' },
]

// Average of one column of the rows (rows with the box empty are skipped).
function boulderAverage(rows: BoulderRow[], field: 'length' | 'height'): number | null {
  const values = rows
    .map((row) => num(row[field]))
    .filter((value): value is number => value !== null)

  if (values.length === 0) return null

  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100
}

export function boulderCount(rows: BoulderRow[]): number {
  return rows.filter((row) => num(row.length) !== null).length
}

export function boulderEstimatedValue(boulder: BoulderData, key: BoulderKey): string {
  const e = boulder.estimated

  if (key === 'length') return plain(num(e.length), 2)
  if (key === 'height') return plain(num(e.height), 2)
  if (key === 'numberOfChecks') return plain(num(e.numberOfChecks), 0)
  if (key === 'baseWidth') {
    return plain(baseWidth({ topWidth: e.topWidth, usSlope: e.usSlope, dsSlope: e.dsSlope, height: e.height }), 2)
  }
  if (key === 'averageSlopePct') return ''

  return plain(num(e[key]), 4)
}

export function boulderActualValue(
  actual: BoulderNumbers,
  rows: BoulderRow[],
  key: BoulderKey
): string {
  if (key === 'length') return plain(boulderAverage(rows, 'length'), 2)
  if (key === 'height') return plain(boulderAverage(rows, 'height'), 2)
  if (key === 'numberOfChecks') return plain(boulderCount(rows), 0)
  if (key === 'baseWidth') {
    return plain(
      baseWidth({
        topWidth: actual.topWidth,
        usSlope: actual.usSlope,
        dsSlope: actual.dsSlope,
        height: String(boulderAverage(rows, 'height') ?? ''),
      }),
      2
    )
  }

  return plain(num(actual[key]), 4)
}

// ---- Naala Training (209): page 1 numbers and page 2 rows ----------------

export type NaalaNumbers = {
  catchmentHa: string
  nalaSlopePct: string
}

export type NaalaRow = {
  side: '' | 'L' | 'R'
  length: string
  width: string
  depth: string
  latitude: string
  longitude: string
  remark: string
}

export const emptyNaalaRow: NaalaRow = {
  side: 'L', length: '', width: '', depth: '', latitude: '', longitude: '', remark: '',
}

export type NaalaData = {
  estimated: NaalaNumbers & {
    leftLength: string
    leftWidth: string
    leftDepth: string
    rightLength: string
    rightWidth: string
    rightDepth: string
  }
  actual: NaalaNumbers
  rows: NaalaRow[]
}

export type NaalaKey =
  | 'catchmentHa'
  | 'nalaSlopePct'
  | 'leftLength'
  | 'leftWidth'
  | 'leftDepth'
  | 'rightLength'
  | 'rightWidth'
  | 'rightDepth'

export type NaalaRowDef = {
  key: NaalaKey | ''
  label: string
  unit: string
  kind: 'typed' | 'calculated' | 'heading'
}

export const naalaRows: NaalaRowDef[] = [
  { key: 'catchmentHa', label: 'Catchment area', unit: 'ha', kind: 'typed' },
  { key: 'nalaSlopePct', label: 'Slope of the nala bed', unit: '%', kind: 'typed' },
  { key: '', label: 'Left side', unit: '', kind: 'heading' },
  { key: 'leftLength', label: 'Length of treatment', unit: 'm', kind: 'calculated' },
  { key: 'leftWidth', label: 'Width of treatment (average)', unit: 'm', kind: 'calculated' },
  { key: 'leftDepth', label: 'Average depth of treatment', unit: 'm', kind: 'calculated' },
  { key: '', label: 'Right side', unit: '', kind: 'heading' },
  { key: 'rightLength', label: 'Length of treatment', unit: 'm', kind: 'calculated' },
  { key: 'rightWidth', label: 'Width of treatment (average)', unit: 'm', kind: 'calculated' },
  { key: 'rightDepth', label: 'Average depth of treatment', unit: 'm', kind: 'calculated' },
]

// Left / Right totals of the rows: length = sum, width and depth = average.
export function naalaSide(rows: NaalaRow[], side: 'L' | 'R') {
  const own = rows.filter((row) => row.side === side && num(row.length) !== null)
  const avg = (field: 'width' | 'depth') => {
    const values = own
      .map((row) => num(row[field]))
      .filter((value): value is number => value !== null)

    return values.length === 0
      ? null
      : Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100
  }
  const length = own.reduce((sum, row) => sum + (num(row.length) ?? 0), 0)

  return {
    length: own.length === 0 ? null : Math.round(length * 100) / 100,
    width: avg('width'),
    depth: avg('depth'),
  }
}

// Total treatment length built (Left + Right).
export function naalaTotalLength(rows: NaalaRow[]): number | null {
  const left = naalaSide(rows, 'L').length
  const right = naalaSide(rows, 'R').length

  if (left === null && right === null) return null

  return Math.round(((left ?? 0) + (right ?? 0)) * 100) / 100
}

export function naalaEstimatedValue(naala: NaalaData, key: NaalaKey): string {
  const decimals = key === 'catchmentHa' || key === 'nalaSlopePct' ? 4 : 2

  return plain(num(naala.estimated[key]), decimals)
}

export function naalaActualValue(
  actual: NaalaNumbers,
  rows: NaalaRow[],
  key: NaalaKey
): string {
  if (key === 'catchmentHa' || key === 'nalaSlopePct') return plain(num(actual[key]), 4)

  const side = naalaSide(rows, key.startsWith('left') ? 'L' : 'R')

  if (key.endsWith('Length')) return plain(side.length, 2)
  if (key.endsWith('Width')) return plain(side.width, 2)

  return plain(side.depth, 2)
}

export const emptyBundRow: BundRow = {
  length: '',
  latitude: '',
  longitude: '',
  remark: '',
}

export const emptyTrenchRow: TrenchRow = {
  trenchCount: '',
  avgLength: '',
  latitude: '',
  longitude: '',
  remark: '',
}

export type StructureData = {
  rootId: string
  estimateId: string
  spsCode: string
  revisionNo: number
  status: string
  structureCode: string
  structureName: string
  // Technical Details exist only for some structures (Contour Bund first).
  hasTechnical: boolean
  // Contour Trench (201) only: its own Technical Details (otherwise null).
  trench: TrenchData | null
  // Earthen / Stone Farm Bunding / Diversion Drain only (otherwise null).
  simple: SimpleData | null
  // Boulder Check only (otherwise null).
  boulder: BoulderData | null
  // Naala Training only (otherwise null).
  naala: NaalaData | null
  // Earthen Dam, Farm Pond, Stop Dam and Gabion only (otherwise null): the
  // saved Actual numbers and the whole sanctioned estimate (the Estimated
  // numbers are worked out from it on the screen).
  pages: PagesData | null
  // Contour Bund (202) only: the rows of page 2 (empty for other structures).
  bundRows: BundRow[]
  // Ongoing / Completed (will come from the Measurement Book).
  workStatus: string
  // The date the work was completed (the Measurement Book keeps it).
  workCompletedDate: string | null
  // Program Admin may remove a structure that is not started.
  canRemove: boolean
  // Participants of this structure have a Length (the others have none).
  hasLength: boolean
  locationId: string
  villageName: string
  panchayatName: string
  projectName: string | null
  funderName: string | null
  workName: string
  sanctionNumber: string | null
  technicalSanctionAt: string | null
  administrativeSanctionAt: string | null
  grandTotal: string | null
  labourCost: string | null
  wageRate: string | null
  skilledLabourCost: string | null
  skilledWageRate: string | null
  // ACTUAL money from Financial Entry (worked out by the server).
  paid: {
    labour: string
    skilled: string
    material: string
    labourDays: string
    skilledDays: string
    coFund: string
    community: string
  }
  communityContribution: string | null
  coFundAmount: string | null
  coProjectName: string | null
  estimated: EstimatedNumbers
  estimatedParticipants: { type: string; length: string }[]
  actual: TechnicalNumbers
  participants: ParticipantRow[]
  // Labour of this structure (workers), A to Z by name.
  labour: LabourMember[]
}

// One worker: read from the Member record (can be of another Location).
export type LabourMember = {
  memberId: string
  name: string
  fatherHusbandName: string
  villageName: string
  locationId: string
  locationName: string
  memberSssmId: string | null
  jobCardMemberId: string | null
  accountNumber: string | null
}

export const emptyActual: TechnicalNumbers = {
  areaHa: '',
  topWidth: '',
  usSlope: '',
  dsSlope: '',
  height: '',
  outletNumber: '',
  averageSlopePct: '',
}

export function num(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

// Base width = Top width + (US slope + DS slope) x Height.
export function baseWidth(values: {
  topWidth: string
  usSlope: string
  dsSlope: string
  height: string
}): number | null {
  const top = num(values.topWidth)
  const us = num(values.usSlope)
  const ds = num(values.dsSlope)
  const height = num(values.height)

  if (top === null || us === null || ds === null || height === null) {
    return null
  }

  return Math.round((top + (us + ds) * height) * 100) / 100
}

// Sum of the lengths of the Actual participants.
export function actualTotalLength(rows: ParticipantRow[]): number | null {
  const typed = rows.filter((row) => num(row.length) !== null)

  if (typed.length === 0) return null

  return (
    Math.round(
      typed.reduce((sum, row) => sum + (num(row.length) ?? 0), 0) * 1000
    ) / 1000
  )
}

// Contour Bund: Actual total length = the sum of the lengths of the bund rows.
export function bundTotalLength(rows: BundRow[]): number | null {
  const typed = rows.filter((row) => num(row.length) !== null)

  if (typed.length === 0) return null

  return (
    Math.round(
      typed.reduce((sum, row) => sum + (num(row.length) ?? 0), 0) * 100
    ) / 100
  )
}

export function countOf(
  rows: { type?: string }[],
  type: 'direct' | 'indirect'
): number {
  return rows.filter((row) => row.type === type).length
}

export function plain(value: number | null, decimals = 2): string {
  if (value === null) return ''

  return value.toLocaleString('en-IN', {
    maximumFractionDigits: decimals,
  })
}

export function rupees(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''

  const number = Number(value)

  if (!Number.isFinite(number)) return ''

  return `₹ ${number.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function dateText(value: string | null): string {
  return value ? new Date(value).toLocaleDateString('en-IN') : ''
}

// The Technical Details table: one row per number that is compared.
export type TechnicalRow = {
  key: keyof TechnicalNumbers | 'totalLength' | 'baseWidth'
  label: string
  unit: string
  // Actual box: typed (white) or calculated (grey).
  kind: 'typed' | 'calculated'
  whole?: boolean
}

export const technicalRows: TechnicalRow[] = [
  { key: 'areaHa', label: 'Gross area', unit: 'ha', kind: 'typed' },
  { key: 'totalLength', label: 'Total length', unit: 'm', kind: 'calculated' },
  { key: 'topWidth', label: 'Top width', unit: 'm', kind: 'typed' },
  { key: 'height', label: 'Height', unit: 'm', kind: 'typed' },
  { key: 'usSlope', label: 'Upstream (US) side slope (V:H), 1 :', unit: '', kind: 'typed' },
  { key: 'dsSlope', label: 'Downstream (DS) side slope (V:H), 1 :', unit: '', kind: 'typed' },
  { key: 'baseWidth', label: 'Base width', unit: 'm', kind: 'calculated' },
  { key: 'averageSlopePct', label: 'Average slope of field', unit: '%', kind: 'typed' },
  { key: 'outletNumber', label: 'Number of stone outlets', unit: 'nos', kind: 'typed', whole: true },
]

// Estimated and Actual value of a Technical row, as text.
export function estimatedValue(data: StructureData, key: TechnicalRow['key']) {
  if (key === 'baseWidth') return plain(baseWidth(data.estimated), 2)

  return plain(num(data.estimated[key as keyof EstimatedNumbers]), 4)
}

export function actualValue(
  actual: TechnicalNumbers,
  bundRows: BundRow[],
  key: TechnicalRow['key']
) {
  if (key === 'baseWidth') return plain(baseWidth(actual), 2)
  if (key === 'totalLength') return plain(bundTotalLength(bundRows), 2)

  return plain(num(actual[key as keyof TechnicalNumbers]), 4)
}

// ---- Contour Trench: totals worked out from the rows of page 2 -----------

export type TrenchTotals = {
  trenches: number | null
  totalLength: number | null
  avgLength: number | null
  perHa: number | null
}

// Number of trenches = sum of the counts. Total length = sum of
// (trenches x average length) of each row. Average length of one trench =
// Total length / Number of trenches. Trenches per ha = Number of trenches /
// Gross area.
export function trenchTotals(rows: TrenchRow[], grossArea: string): TrenchTotals {
  const used = rows.filter((row) => num(row.trenchCount) !== null)

  if (used.length === 0) {
    return { trenches: null, totalLength: null, avgLength: null, perHa: null }
  }

  const trenches = used.reduce((sum, row) => sum + (num(row.trenchCount) ?? 0), 0)
  const length = used.reduce(
    (sum, row) => sum + (num(row.trenchCount) ?? 0) * (num(row.avgLength) ?? 0),
    0
  )
  const area = num(grossArea)

  return {
    trenches,
    totalLength: Math.round(length * 100) / 100,
    avgLength: trenches > 0 ? Math.round((length / trenches) * 100) / 100 : null,
    perHa: area !== null && area > 0 ? Math.round((trenches / area) * 100) / 100 : null,
  }
}

export type TrenchKey =
  | keyof TrenchNumbers
  | 'trenches'
  | 'totalLength'
  | 'avgLength'
  | 'perHa'

export type TrenchTechnicalRow = {
  key: TrenchKey
  label: string
  unit: string
  // Actual box: typed (white) or calculated from the rows (grey).
  kind: 'typed' | 'calculated'
}

export const trenchTechnicalRows: TrenchTechnicalRow[] = [
  { key: 'areaHa', label: 'Gross area', unit: 'ha', kind: 'typed' },
  { key: 'netAreaHa', label: 'Net area', unit: 'ha', kind: 'typed' },
  { key: 'slopePct', label: 'Average slope of field', unit: '%', kind: 'typed' },
  { key: 'topWidth', label: 'Top width', unit: 'm', kind: 'typed' },
  { key: 'bottomWidth', label: 'Bottom width', unit: 'm', kind: 'typed' },
  { key: 'depth', label: 'Depth', unit: 'm', kind: 'typed' },
  { key: 'trenches', label: 'Number of trenches', unit: 'nos', kind: 'calculated' },
  { key: 'totalLength', label: 'Total length', unit: 'm', kind: 'calculated' },
  { key: 'avgLength', label: 'Average length of one trench', unit: 'm', kind: 'calculated' },
  { key: 'perHa', label: 'Trenches per ha', unit: 'nos', kind: 'calculated' },
]

export function trenchEstimatedValue(trench: TrenchData, key: TrenchKey): string {
  const e = trench.estimated

  switch (key) {
    case 'trenches':
      return plain(num(e.totalTrenches), 2)
    case 'totalLength':
      return plain(num(e.totalLength), 2)
    case 'avgLength':
      return plain(num(e.avgLength), 2)
    case 'perHa':
      return plain(num(e.trenchesPerHa), 2)
    default:
      return plain(num(e[key]), 4)
  }
}

export function trenchActualValue(
  actual: TrenchNumbers,
  rows: TrenchRow[],
  key: TrenchKey
): string {
  const totals = trenchTotals(rows, actual.areaHa)

  switch (key) {
    case 'trenches':
      return plain(totals.trenches, 2)
    case 'totalLength':
      return plain(totals.totalLength, 2)
    case 'avgLength':
      return plain(totals.avgLength, 2)
    case 'perHa':
      return plain(totals.perHa, 2)
    default:
      return plain(num(actual[key]), 4)
  }
}

// Overview: how many of the six typed boxes of page 1 are filled.
export function trenchTypedCount(numbers: TrenchNumbers): number {
  return Object.values(numbers).filter((value) => num(value) !== null).length
}
