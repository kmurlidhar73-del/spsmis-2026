// Everything the field staff type or choose on the Contour Bund
// Input Sheet. All values are kept as text so typing feels natural;
// they are converted to numbers when the estimate is calculated.
// Basic Detail, Quantity Sheet, Abstract and Drawing are generated from this.

export type ContourBundInputs = {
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

  // Area and contour bund
  areaHa: string
  topWidth: string
  usSlope: string
  dsSlope: string
  height: string
  totalLength: string
  averageSlopePct: string

  // Excavation by labour (%). Machine % is 100 minus this.
  labourPct: string

  // Soil types of the labour excavation (%)
  softPct: string
  hardPct: string
  murrumPct: string

  // Stone outlet
  outletNumber: string
  outletLength: string
  outletTopWidth: string
  outletBottomWidth: string
  outletHeight: string

  // Lead and transportation
  leadKm: string
  transportPct: string
  transportTaskId: string
}

export const emptyContourBundInputs: ContourBundInputs = {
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
  topWidth: '',
  usSlope: '',
  dsSlope: '',
  height: '',
  totalLength: '',
  averageSlopePct: '',
  labourPct: '',
  softPct: '',
  hardPct: '',
  murrumPct: '',
  outletNumber: '',
  outletLength: '',
  outletTopWidth: '',
  outletBottomWidth: '',
  outletHeight: '',
  leadKm: '',
  transportPct: '',
  transportTaskId: '',
}

// ---- What is still to fill in the Technical Details sub-tab ---------------
// Used for the count shown next to the sub-tab name. (Basic Information is
// counted in components/commonInputs.ts, the same for every structure.)
// The transportation task is counted only when Transportation required is
// more than 0%.

const technicalFields: (keyof ContourBundInputs)[] = [
  'areaHa',
  'topWidth',
  'usSlope',
  'dsSlope',
  'height',
  'totalLength',
  'averageSlopePct',
  'labourPct',
  'softPct',
  'hardPct',
  'murrumPct',
  'outletNumber',
  'outletLength',
  'outletTopWidth',
  'outletBottomWidth',
  'outletHeight',
  'leadKm',
  'transportPct',
]

export function technicalToFill(inputs: ContourBundInputs) {
  const empty = technicalFields.filter(
    (key) => inputs[key].trim() === ''
  ).length

  const needsTask =
    Number(inputs.transportPct) > 0 && inputs.transportTaskId.trim() === ''

  return empty + (needsTask ? 1 : 0)
}
