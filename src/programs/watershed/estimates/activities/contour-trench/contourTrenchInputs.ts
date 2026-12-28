// Everything the field staff type or choose on the Contour Trench
// Input Sheet. All values are kept as text so typing feels natural;
// they are converted to numbers when the estimate is calculated.
// Basic Detail, Quantity Sheet, Abstract and Drawing are generated from this.

export type ContourTrenchInputs = {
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

  // Area (ha)
  areaHa: string
  netAreaHa: string
  slopePct: string

  // One trench (typed once) and how many per hectare
  topWidth: string
  bottomWidth: string
  depth: string
  avgLength: string
  trenchesPerHa: string

  // Soil types of the excavation (%). Rock is the rest.
  softPct: string
  hardPct: string
  murrumPct: string
}

export const emptyContourTrenchInputs: ContourTrenchInputs = {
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
  netAreaHa: '',
  slopePct: '',
  topWidth: '',
  bottomWidth: '',
  depth: '',
  avgLength: '',
  trenchesPerHa: '',
  softPct: '',
  hardPct: '',
  murrumPct: '',
}

// ---- What is still to fill in the Technical Details sub-tab ---------------
// Used for the count shown next to the sub-tab name. (Basic Information is
// counted in components/commonInputs.ts, the same for every structure.)

const technicalFields: (keyof ContourTrenchInputs)[] = [
  'areaHa',
  'netAreaHa',
  'slopePct',
  'topWidth',
  'bottomWidth',
  'depth',
  'avgLength',
  'trenchesPerHa',
  'softPct',
  'hardPct',
  'murrumPct',
]

export function technicalToFill(inputs: ContourTrenchInputs) {
  return technicalFields.filter((key) => inputs[key].trim() === '').length
}
