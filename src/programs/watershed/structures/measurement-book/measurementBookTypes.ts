// What the server sends for the Measurement Book of one structure.

export type MbHeader = {
  mbookNo: string
  pageFrom: number | null
  pageTo: number | null
  workStart: string
  workCompleted: boolean
  workCompletedDate: string | null
  handover: boolean
  handoverDate: string | null
}

export type MbEntry = {
  id: string
  entryNo: number
  fromDate: string
  toDate: string
  measureDate: string
  sorEntryId: string
  sorCode: string
  sorAppliedDate: string
  sorDistrict: string
  amount: string
  taskCount: number
  locked: boolean
}

export type MbBook = {
  header: MbHeader | null
  entries: MbEntry[]
  estimatedTotal: string
  measuredTotal: string
  overEstimate: boolean
  estimateSorId: string
  estimateSorCode: string
  estimateSorDistrict: string
  canAddEntries: boolean
  warnings?: string[]
}

export function money(value: string | number) {
  return Number(value).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function dmy(value: string | null | undefined) {
  if (!value) return '—'
  const [y, m, d] = value.split('-')

  return `${d}/${m}/${y}`
}
