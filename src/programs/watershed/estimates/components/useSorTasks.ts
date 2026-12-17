import { useEffect, useState } from 'react'

// The rates (tasks) of the SOR chosen in the Input Sheet. Used by the Basic
// Detail sheets to show the estimated cost of the work. Returns null until
// the rates have loaded (or when no SOR is chosen yet).

export type SorTaskRates = {
  id: string
  taskNumber: string
  description: string
  unit: string
  rate: string | null
}

export function useSorTasks(sorId: string): SorTaskRates[] | null {
  const [loaded, setLoaded] = useState<{
    sorId: string
    rows: SorTaskRates[]
  } | null>(null)

  useEffect(() => {
    if (!sorId) return

    const controller = new AbortController()

    fetch(`/api/watershed/sor-entries/${encodeURIComponent(sorId)}/tasks`, {
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((rows: SorTaskRates[] | null) => {
        if (controller.signal.aborted || !Array.isArray(rows)) return

        setLoaded({ sorId, rows })
      })
      .catch(() => {})

    return () => controller.abort()
  }, [sorId])

  return sorId && loaded && loaded.sorId === sorId ? loaded.rows : null
}

// The estimated cost is the Grand Total: a whole rupee, shown with Indian
// digit grouping (for example 6,43,040).
export function estimatedCostText(grandTotal: number | null): string {
  if (grandTotal === null) return ''

  return grandTotal.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
}
