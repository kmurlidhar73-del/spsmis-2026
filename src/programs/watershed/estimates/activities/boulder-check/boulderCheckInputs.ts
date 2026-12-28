// Everything the field staff type or choose on the Boulder Check
// Input Sheet. All values are kept as text so typing feels natural;
// they are converted to numbers when the estimate is calculated.
// Basic Detail, Quantity Sheet, Abstract and Drawing are generated from this.

// One reading of the Measurement Sheet: a point on the cross section of the
// nala, taken by the field staff. Chainage is the distance (m) from the start
// of the cross section, Height is the height (m) of the Boulder Check there.
export type ReadingRow = {
  chainage: string
  height: string
}

export const emptyReadingRow: ReadingRow = { chainage: '', height: '' }

export type BoulderCheckInputs = {
  // Basic details
  projectName: string
  workName: string
  villageId: string
  landRecordId: string
  funderId: string
  projectId: string
  latitude: string
  longitude: string
  sorId: string
  labourCost: string
  communityContribution: string
  wageRate: string
  skilledLabourCost: string
  skilledWageRate: string

  // Measurement Sheet (cross section of the nala), one row per reading
  readings: ReadingRow[]

  // Boulder Check design (filled one time)
  topWidth: string
  usSlope: string
  dsSlope: string
  foundationDepth: string
  foundationWidth: string
  numberOfChecks: string

  // Area for treatment
  areaHa: string

  // Soil types of the foundation excavation (%)
  softPct: string
  hardPct: string
  murrumPct: string

  // Lead and transportation
  leadKm: string
  transportPct: string
  transportTaskId: string
}

export const emptyBoulderCheckInputs: BoulderCheckInputs = {
  projectName: '',
  workName: '',
  villageId: '',
  landRecordId: '',
  funderId: '',
  projectId: '',
  latitude: '',
  longitude: '',
  sorId: '',
  labourCost: '',
  communityContribution: '',
  wageRate: '',
  skilledLabourCost: '',
  skilledWageRate: '',
  readings: [],
  topWidth: '',
  usSlope: '',
  dsSlope: '',
  foundationDepth: '',
  foundationWidth: '',
  numberOfChecks: '',
  areaHa: '',
  softPct: '',
  hardPct: '',
  murrumPct: '',
  leadKm: '',
  transportPct: '',
  transportTaskId: '',
}

// ---- What is still to fill in the sub-tabs -------------------------------
// Used for the count shown next to the sub-tab names. (Basic Information is
// counted in components/commonInputs.ts, the same for every structure.)
// The transportation task is counted only when Transportation required is
// more than 0%.

const technicalFields: (keyof BoulderCheckInputs)[] = [
  'areaHa',
  'topWidth',
  'usSlope',
  'dsSlope',
  'foundationDepth',
  'foundationWidth',
  'numberOfChecks',
  'softPct',
  'hardPct',
  'murrumPct',
  'leadKm',
  'transportPct',
]

export function technicalToFill(inputs: BoulderCheckInputs) {
  const empty = technicalFields.filter(
    (key) => String(inputs[key]).trim() === ''
  ).length

  const needsTask =
    Number(inputs.transportPct) > 0 && inputs.transportTaskId.trim() === ''

  return empty + (needsTask ? 1 : 0)
}

// Measurement Sheet: it counts 1 until there are at least two complete
// readings and every row is filled (the estimate needs two or more).
export function measurementToFill(inputs: BoulderCheckInputs) {
  const rows = inputs.readings.filter(
    (row) => row.chainage.trim() !== '' || row.height.trim() !== ''
  )
  const incomplete = rows.some(
    (row) => row.chainage.trim() === '' || row.height.trim() === ''
  )

  return incomplete || rows.length < 2 ? 1 : 0
}
