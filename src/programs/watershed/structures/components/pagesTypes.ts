import { round2 } from '../../estimates/components/rounding'

export { round2 }

// One row of a page: a heading, or a box.
//   input 'number' / 'whole' / 'text'   typed in the Actual column
//   input 'none'                        calculated (grey) in the Actual column
export type PageRow =
  | { heading: string }
  | {
      key: string
      label: string
      unit?: string
      input: 'number' | 'whole' | 'text' | 'none'
    }

export type PagesConfig = {
  pages: { title: string; rows: PageRow[] }[]
  // Estimated value of every row key, from the sanctioned estimate.
  estimated: (record: Record<string, unknown>) => Record<string, string>
  // Actual value of every calculated row key.
  calculated: (
    actual: Record<string, string>,
    estimated: Record<string, string>,
    record: Record<string, unknown>
  ) => Record<string, string>
}

// The whole estimate sent along with the structure, and the saved Actual.
export type PagesData = {
  actual: Record<string, string>
  estimate: Record<string, unknown>
}

// A text box of the estimate record as text ('' when empty).
export function str(record: Record<string, unknown>, key: string): string {
  const value = record[key]

  return value === undefined || value === null ? '' : String(value).trim()
}

// A typed value as a number (null when empty or not a number).
export function numOf(value: string | undefined): number | null {
  if (value === undefined || value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

// A number as text, without useless zeros ('' when not a number).
export function fmt(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return ''

  return String(Number(value.toFixed(decimals)))
}

// Irrigation Potential Created (ha) = Storage capacity (cum) x times / 2000.
// Earthen Dam and Farm Pond: 1 time. Stop Dam: 5 times (it fills several times).
export function irrigationPotential(storage: string, times = 1): string {
  const value = numOf(storage)

  return value === null ? '' : fmt((value * times) / 2000, 2)
}

// Height or other difference of two levels (null when one is missing).
export function difference(a: string | undefined, b: string | undefined): number | null {
  const x = numOf(a)
  const y = numOf(b)

  return x === null || y === null ? null : round2(x - y)
}

// Base width of a bund or dam = top width + (US slope + DS slope) x height.
export function baseWidthOf(
  top: string | undefined,
  us: string | undefined,
  ds: string | undefined,
  height: number | null
): string {
  const t = numOf(top)
  const u = numOf(us)
  const d = numOf(ds)

  if (t === null || u === null || d === null || height === null) return ''

  return fmt(round2(t + (u + d) * height), 2)
}
