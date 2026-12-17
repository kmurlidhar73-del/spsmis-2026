import { calculateFarmBunding } from './farmBundingCalc'
import { buildFarmBundingAbstract } from './farmBundingAbstract'
import type { SorTask } from './farmBundingAbstract'
import type { FarmBundingInputs } from './farmBundingInputs'

// Works out the Grand Total of an estimate at the moment it is saved.
// Returns null when the Input Sheet is incomplete, or when the chosen SOR
// has a missing task or rate (the Abstract tab shows which).
export async function computeFarmBundingTotal(
  inputs: FarmBundingInputs
): Promise<number | null> {
  if (!inputs.sorId) return null

  const response = await fetch(
    `/api/watershed/sor-entries/${encodeURIComponent(inputs.sorId)}/tasks`
  )

  if (!response.ok) return null

  const tasks = (await response.json().catch(() => null)) as SorTask[] | null

  if (!tasks) return null

  const result = calculateFarmBunding(inputs)

  if (result.missing.length > 0) return null

  const abstract = buildFarmBundingAbstract(
    result.quantities,
    tasks,
    inputs.transportTaskId,
    ''
  )

  if (!abstract.totals) return null

  // Already rounded to a whole rupee.
  return abstract.totals.grandTotal
}
