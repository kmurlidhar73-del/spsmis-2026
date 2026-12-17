import { calculateBoulderCheck } from './boulderCheckCalc'
import { buildBoulderCheckAbstract } from './boulderCheckAbstract'
import type { SorTask } from './boulderCheckAbstract'
import type { BoulderCheckInputs } from './boulderCheckInputs'

// Works out the Grand Total of an estimate at the moment it is saved.
// Returns null when the Input Sheet is incomplete, or when the chosen SOR
// has a missing task or rate (the Abstract tab shows which).
export async function computeBoulderCheckTotal(
  inputs: BoulderCheckInputs
): Promise<number | null> {
  if (!inputs.sorId) return null

  const response = await fetch(
    `/api/watershed/sor-entries/${encodeURIComponent(inputs.sorId)}/tasks`
  )

  if (!response.ok) return null

  const tasks = (await response.json().catch(() => null)) as SorTask[] | null

  if (!tasks) return null

  const result = calculateBoulderCheck(inputs)

  if (result.missing.length > 0) return null

  const abstract = buildBoulderCheckAbstract(
    result.quantities,
    tasks,
    inputs.transportTaskId,
    Number(inputs.numberOfChecks) || 0,
    ''
  )

  if (!abstract.totals) return null

  // Already rounded to a whole rupee.
  return abstract.totals.grandTotal
}
