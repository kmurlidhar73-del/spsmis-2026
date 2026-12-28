// Everything the field staff type or choose on the Naala Training
// Input Sheet. All values are kept as text so typing feels natural;
// they are converted to numbers when the estimate is calculated.
// Basic Detail, Quantity Sheet and Abstract are generated from this.

export type NaalaTrainingInputs = {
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

  // Hydraulic design data (information only, not used in the quantities)
  catchmentHa: string
  nalaSlopePct: string
  googleLink: string

  // Nala treatment / deepening / desilting
  leftLength: string
  leftWidth: string
  leftDepth: string
  rightLength: string
  rightWidth: string
  rightDepth: string

  // Excavation by labour (%). Machine % is 100 minus this.
  labourPct: string

  // Soil types of the labour excavation (%). Hard rock requiring blasting
  // is the rest up to 100.
  softPct: string
  hardPct: string
  murrumPct: string
  rockPct: string

  // Lead and transportation of the excavated material
  leadKm: string
  transportPct: string
  transportTaskId: string
}

export const emptyNaalaTrainingInputs: NaalaTrainingInputs = {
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
  catchmentHa: '',
  nalaSlopePct: '',
  googleLink: '',
  leftLength: '',
  leftWidth: '',
  leftDepth: '',
  rightLength: '',
  rightWidth: '',
  rightDepth: '',
  labourPct: '',
  softPct: '',
  hardPct: '',
  murrumPct: '',
  rockPct: '',
  leadKm: '',
  // Transportation starts at 0%: staff enter a value only when the
  // excavated material has to be carried.
  transportPct: '0',
  transportTaskId: '',
}

// ---- What is still to fill in the Technical Details sub-tab ---------------
// Used for the count shown next to the sub-tab name. (Basic Information is
// counted in components/commonInputs.ts, the same for every structure.)
// The hydraulic data (catchment area, slope, Google link) is information
// only and is not counted. The transportation task is counted only when
// Transportation required is more than 0%.

const technicalFields: (keyof NaalaTrainingInputs)[] = [
  'leftLength',
  'leftWidth',
  'leftDepth',
  'rightLength',
  'rightWidth',
  'rightDepth',
  'labourPct',
  'softPct',
  'hardPct',
  'murrumPct',
  'rockPct',
  'leadKm',
  'transportPct',
]

export function technicalToFill(inputs: NaalaTrainingInputs) {
  const empty = technicalFields.filter(
    (key) => inputs[key].trim() === ''
  ).length

  const needsTask =
    Number(inputs.transportPct) > 0 && inputs.transportTaskId.trim() === ''

  return empty + (needsTask ? 1 : 0)
}
