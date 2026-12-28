// Everything the field staff type or choose on the Stone Farm Bunding
// Input Sheet. All values are kept as text so typing feels natural;
// they are converted to numbers when the estimate is calculated.
// Basic Detail, Quantity Sheet, Abstract and Drawing are generated from this.

export type StoneFarmBundingInputs = {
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

  // Stone farm bund section and length
  topWidth: string
  usSlope: string
  dsSlope: string
  height: string
  totalLength: string
}

export const emptyStoneFarmBundingInputs: StoneFarmBundingInputs = {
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
}

// ---- What is still to fill in each sub-tab of the Input Sheet ------------
// Used for the count shown next to the sub-tab name. (Basic Information is
// counted in components/commonInputs.ts, the same for every structure.)

const technicalFields: (keyof StoneFarmBundingInputs)[] = [
  'areaHa',
  'topWidth',
  'usSlope',
  'dsSlope',
  'height',
  'totalLength',
]

function emptyCount(
  inputs: StoneFarmBundingInputs,
  keys: (keyof StoneFarmBundingInputs)[]
): number {
  return keys.filter((key) => inputs[key].trim() === '').length
}

export function technicalToFill(inputs: StoneFarmBundingInputs) {
  return emptyCount(inputs, technicalFields)
}
