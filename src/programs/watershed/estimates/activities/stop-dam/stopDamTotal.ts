import { calculateStopDam } from './stopDamCalc'
import { buildStopDamAbstract } from './stopDamAbstract'
import type { SorTask } from '../earthen-dam/earthenDamAbstract'
import type { StopDamInputs } from './stopDamInputs'

// Works out the Grand Total of a Stop Dam estimate when it is saved.
// Returns null when the Input Sheet is incomplete, or when the chosen SOR
// has a missing task or rate (the Abstract tab shows which).
export async function computeStopDamTotal(
  inputs: StopDamInputs
): Promise<number | null> {
  if (!inputs.sorId) return null

  const response = await fetch(
    `/api/watershed/sor-entries/${encodeURIComponent(inputs.sorId)}/tasks`
  )

  if (!response.ok) return null

  const tasks = (await response.json().catch(() => null)) as SorTask[] | null

  if (!tasks) return null

  const result = calculateStopDam(inputs)

  if (result.missing.length > 0) return null

  const abstract = buildStopDamAbstract(result.quantities, inputs, tasks, '')

  if (!abstract.totals) return null

  return abstract.totals.grandTotal
}
