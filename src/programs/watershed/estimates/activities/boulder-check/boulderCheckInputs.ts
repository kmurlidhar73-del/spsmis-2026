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
  latitude: string
  longitude: string
  sorId: string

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
  latitude: '',
  longitude: '',
  sorId: '',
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
