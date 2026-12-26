// Structure Entry: the data of one open structure (from the server) and the
// small calculations the screens share.
//
//   ESTIMATED = read from the latest sanctioned estimate (grey, never typed)
//   ACTUAL    = typed after construction, or calculated (also grey)

import type { ParticipantRow } from '../../estimates/components/participants'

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
  // Ongoing / Completed (will come from the Measurement Book).
  workStatus: string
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

// Actual total length = the sum of the lengths of the Actual participants.
export function actualTotalLength(rows: ParticipantRow[]): number | null {
  const typed = rows.filter((row) => num(row.length) !== null)

  if (typed.length === 0) return null

  return (
    Math.round(
      typed.reduce((sum, row) => sum + (num(row.length) ?? 0), 0) * 1000
    ) / 1000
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
  { key: 'areaHa', label: 'Area treated', unit: 'ha', kind: 'typed' },
  { key: 'totalLength', label: 'Total length', unit: 'm', kind: 'calculated' },
  { key: 'topWidth', label: 'Top width', unit: 'm', kind: 'typed' },
  { key: 'usSlope', label: 'Upstream (US) side slope (V:H), 1 :', unit: '', kind: 'typed' },
  { key: 'dsSlope', label: 'Downstream (DS) side slope (V:H), 1 :', unit: '', kind: 'typed' },
  { key: 'height', label: 'Height', unit: 'm', kind: 'typed' },
  { key: 'baseWidth', label: 'Base width', unit: 'm', kind: 'calculated' },
  { key: 'outletNumber', label: 'Number of stone outlets', unit: 'nos', kind: 'typed', whole: true },
  { key: 'averageSlopePct', label: 'Average slope of field', unit: '%', kind: 'typed' },
]

// Estimated and Actual value of a Technical row, as text.
export function estimatedValue(data: StructureData, key: TechnicalRow['key']) {
  if (key === 'baseWidth') return plain(baseWidth(data.estimated), 2)

  return plain(num(data.estimated[key as keyof EstimatedNumbers]), 4)
}

export function actualValue(
  actual: TechnicalNumbers,
  participants: ParticipantRow[],
  key: TechnicalRow['key']
) {
  if (key === 'baseWidth') return plain(baseWidth(actual), 2)
  if (key === 'totalLength') return plain(actualTotalLength(participants), 3)

  return plain(num(actual[key as keyof TechnicalNumbers]), 4)
}
