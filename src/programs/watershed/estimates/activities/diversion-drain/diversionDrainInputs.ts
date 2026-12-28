// Everything the field staff type or choose on the Diversion Drain
// Input Sheet. All values are kept as text so typing feels natural;
// they are converted to numbers when the estimate is calculated.
// Basic Detail, Quantity Sheet, Abstract and Drawing are generated from this.

export type DiversionDrainInputs = {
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

  // Area to be treated (ha)
  areaHa: string

  // Diversion drain section and length
  depth: string
  topWidth: string
  bottomWidth: string
  totalLength: string

  // Excavation by labour (%). Machine % is 100 minus this.
  labourPct: string

  // Soil types of the labour excavation (%)
  softPct: string
  hardPct: string
  murrumPct: string
}

export const emptyDiversionDrainInputs: DiversionDrainInputs = {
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
  areaHa: '',
  depth: '',
  topWidth: '',
  bottomWidth: '',
  totalLength: '',
  labourPct: '',
  softPct: '',
  hardPct: '',
  murrumPct: '',
}

// ---- What is still to fill in the Technical Details sub-tab ---------------
// Used for the count shown next to the sub-tab name. (Basic Information is
// counted in components/commonInputs.ts, the same for every structure.)

const technicalFields: (keyof DiversionDrainInputs)[] = [
  'areaHa',
  'depth',
  'topWidth',
  'bottomWidth',
  'totalLength',
  'labourPct',
  'softPct',
  'hardPct',
  'murrumPct',
]

export function technicalToFill(inputs: DiversionDrainInputs) {
  return technicalFields.filter((key) => inputs[key].trim() === '').length
}
