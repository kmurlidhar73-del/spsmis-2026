import { calculateGabion } from './gabionCalc'
import { buildGabionAbstract } from './gabionAbstract'
import type { SorTask } from './gabionAbstract'
import type { GabionInputs } from './gabionInputs'

// Works out the Grand Total of an estimate at the moment it is saved.
// Returns null when the Input Sheet is incomplete, or when the chosen SOR
// has a missing task or rate (the Abstract tab shows which).
export async function computeGabionTotal(
  inputs: GabionInputs
): Promise<number | null> {
  if (!inputs.sorId) return null

  const response = await fetch(
    `/api/watershed/sor-entries/${encodeURIComponent(inputs.sorId)}/tasks`
  )

  if (!response.ok) return null

  const tasks = (await response.json().catch(() => null)) as SorTask[] | null

  if (!tasks) return null

  const result = calculateGabion(inputs)

  if (result.missing.length > 0) return null

  const abstract = buildGabionAbstract(
    result.quantities,
    tasks,
    inputs.transportTaskId,
    ''
  )

  if (!abstract.totals) return null

  // Already rounded to a whole rupee.
  return abstract.totals.grandTotal
}
