import { calculateEarthenDam } from './earthenDamCalc'
import { buildEarthenDamAbstract } from './earthenDamAbstract'
import type { SorTask } from './earthenDamAbstract'
import type { EarthenDamInputs } from './earthenDamInputs'

// Works out the Grand Total of an estimate at the moment it is saved.
// Returns null when the Input Sheet is incomplete, or when the chosen SOR
// has a missing task or rate (the Abstract tab shows which).
export async function computeEarthenDamTotal(
  inputs: EarthenDamInputs
): Promise<number | null> {
  if (!inputs.sorId) return null

  const response = await fetch(
    `/api/watershed/sor-entries/${encodeURIComponent(inputs.sorId)}/tasks`
  )

  if (!response.ok) return null

  const tasks = (await response.json().catch(() => null)) as SorTask[] | null

  if (!tasks) return null

  const result = calculateEarthenDam(inputs)

  if (result.missing.length > 0) return null

  const abstract = buildEarthenDamAbstract(
    result.quantities,
    {
      core: inputs.coreYes !== '0',
      pitch: inputs.pitchYes !== '0',
      grass: inputs.grassYes !== '0',
      rockToe: inputs.rockToeYes === '1',
    },
    tasks,
    {
      clay: inputs.clayTaskId,
      lead: inputs.leadTaskId,
      stone: inputs.stoneTaskId,
    },
    ''
  )

  if (!abstract.totals) return null

  // Already rounded to a whole rupee.
  return abstract.totals.grandTotal
}
