// Labour cost, Material cost, Wage rate and Person days of an estimate.
//
// Only Labour cost and Wage rate are typed (Basic Information) and saved.
//   Material cost = Estimated cost - Labour cost - Skilled labour cost
//   Person days   = Labour cost / Wage rate, rounded to a whole number
//   Skilled labour days = Skilled labour cost / Skilled wage rate
// The two calculated values are never saved, so they always agree with
// the typed ones.

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export function labourNumbers(
  labourCost: string,
  wageRate: string,
  estimatedCost: number | null,
  skilledLabourCost = '',
  skilledWageRate = ''
) {
  const labour = toNumber(labourCost)
  const wage = toNumber(wageRate)
  const skilled = toNumber(skilledLabourCost)
  const skilledWage = toNumber(skilledWageRate)

  return {
    labour,
    wage,
    skilled,
    skilledWage,
    // Estimated cost - Labour cost - Skilled labour cost (empty = 0).
    material:
      labour !== null && estimatedCost !== null
        ? Math.round((estimatedCost - labour - (skilled ?? 0)) * 100) / 100
        : null,
    personDays:
      labour !== null && wage !== null && wage > 0
        ? Math.round(labour / wage)
        : null,
    skilledDays:
      skilled !== null && skilledWage !== null && skilledWage > 0
        ? Math.round(skilled / skilledWage)
        : null,
  }
}

export function rupeeText(value: number | null): string {
  if (value === null) return ''

  return value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function personDaysText(value: number | null): string {
  if (value === null) return ''

  return value.toLocaleString('en-IN', { maximumFractionDigits: 0 })
}

// Basic Detail rows (screen and print): after the Estimated Cost and the
// co-funding rows.
export function labourRows(
  inputs: {
    labourCost: string
    wageRate: string
    skilledLabourCost?: string
    skilledWageRate?: string
  },
  estimatedCost: number | null
): [string, string][] {
  const result = labourNumbers(
    inputs.labourCost,
    inputs.wageRate,
    estimatedCost,
    inputs.skilledLabourCost ?? '',
    inputs.skilledWageRate ?? ''
  )

  return [
    ['Labour cost (₹)', rupeeText(result.labour)],
    ['Skilled labour cost (₹)', rupeeText(result.skilled)],
    ['Material cost (₹)', rupeeText(result.material)],
    ['Wage rate (₹ per day)', rupeeText(result.wage)],
    ['Skilled wage rate (₹ per day)', rupeeText(result.skilledWage)],
    ['Employment to be generated (Person days)', personDaysText(result.personDays)],
    ['Skilled labour days', personDaysText(result.skilledDays)],
  ]
}
