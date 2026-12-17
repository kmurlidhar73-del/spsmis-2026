// Rounding rule of the estimates (decided by the user):
// every calculated number is rounded to 2 decimals straight away, and the
// next calculation uses the rounded number. Only the Grand Total of an
// estimate is rounded to a whole rupee. Latitude and Longitude are never
// rounded. This gives the same answer as ROUND(x, 2) in Excel.

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0

  // 15 significant digits, the same way Excel reads a number before it rounds.
  const clean = Number(value.toPrecision(15))
  const size = Math.abs(clean)

  // Anything below half a paisa rounds to zero.
  if (size < 0.005) return 0

  const rounded = Number(`${Math.round(Number(`${size}e2`))}e-2`)

  return clean < 0 ? -rounded : rounded
}

export function roundRupee(value: number): number {
  if (!Number.isFinite(value)) return 0

  const clean = Number(value.toPrecision(15))

  return clean < 0 ? -Math.round(-clean) : Math.round(clean)
}
