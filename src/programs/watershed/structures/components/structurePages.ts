// Technical Details made of pages of numbers: Earthen Dam (101), Farm Pond
// (103), Stop Dam (105) and Gabion (205). One shared screen
// (components/PagesTechnical.tsx) shows every one of them, so all four look
// and work the same way; only the list of rows differs.
//
//   Estimated  grey, worked out from the sanctioned estimate (the same
//              calculation as the estimate itself).
//   Actual     typed (white box) or calculated from the Actual numbers
//              (grey box).
//
// The list of rows of each structure is in its own folder:
//   activities/earthen-dam/earthenDamPages.ts, activities/farm-pond/...,
//   activities/stop-dam/..., activities/gabion/...

import { earthenDamPages } from '../activities/earthen-dam/earthenDamPages'
import { farmPondPages } from '../activities/farm-pond/farmPondPages'
import { stopDamPages } from '../activities/stop-dam/stopDamPages'
import { gabionPages } from '../activities/gabion/gabionPages'
import type { PagesConfig } from './pagesTypes'

export { fmt, numOf, round2 } from './pagesTypes'

export const PAGES_CONFIG: Record<string, PagesConfig> = {
  '101': earthenDamPages,
  '103': farmPondPages,
  '105': stopDamPages,
  '205': gabionPages,
}

// The keys of the typed boxes (not text, not calculated) of a structure.
export function typedKeysOf(config: PagesConfig): string[] {
  return config.pages.flatMap((page) =>
    page.rows.flatMap((row) =>
      'key' in row && (row.input === 'number' || row.input === 'whole')
        ? [row.key]
        : []
    )
  )
}

// The Estimated, Actual (typed or calculated) value of every row.
export function pagesValues(
  config: PagesConfig,
  record: Record<string, unknown>,
  actual: Record<string, string>
) {
  const estimated = config.estimated(record)
  const calculated = config.calculated(actual, estimated, record)

  return { estimated, calculated }
}

// Used by the Comparison: [label, Estimated, Actual] of every row.
export function pagesComparisonRows(
  config: PagesConfig,
  record: Record<string, unknown>,
  actual: Record<string, string>
): [string, string, string][] {
  const { estimated, calculated } = pagesValues(config, record, actual)
  const rows: [string, string, string][] = []

  for (const page of config.pages) {
    for (const row of page.rows) {
      if (!('key' in row)) continue

      const label = row.unit ? `${row.label} (${row.unit})` : row.label

      rows.push([
        label,
        estimated[row.key] || '',
        (row.input === 'none' ? calculated[row.key] : actual[row.key]) || '',
      ])
    }
  }

  return rows
}
