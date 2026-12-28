// Everything the field staff type or choose on the Farm Pond Input Sheet.
// All values are kept as text so typing feels natural;
// they are converted to numbers when the estimate is calculated.
// Basic Detail, Quantity Sheet and Abstract are generated from this.
// (The Drawing shows the Plan and the Cross Section.)

export type FarmPondInputs = {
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

  // Basic Detail (weir design)
  catchmentHa: string
  dickensC: string
  flowHeight: string

  // Size of the pond
  topLength: string
  topWidth: string
  depth: string
  // Side slope V:H = 1 : sideSlope
  sideSlope: string

  // Excavation
  deduction: string
  labourPct: string
  softPct: string
  hardPct: string
  murrumPct: string
  rockPct: string

  // Dressing of bund
  bundLength: string
  dressingWidth: string
  dressingThickness: string

  // Soil transportation and extra lift
  soilTransportPct: string
  soilLeadKm: string
  soilTransportTaskId: string
  lift1Pct: string
  lift2Pct: string

  // Inlet and outlet (the outlet length comes from Dicken's formula)
  inletLength: string
  inletWidth: string
  inletDepth: string
  outletWidth: string
  outletDepth: string

  // Stone pitching at bund
  pitchLength: string
  pitchHeight: string
  pitchThickness: string

  // Lead and transportation of stone
  leadKm: string
  transportPct: string
  transportTaskId: string

  // Information only (shown in Structure Entry, no effect on the cost):
  // storage and benefit, and the details of the bund around the pond.
  submergenceHa: string
  storageCum: string
  wells: string
  borewells: string
  bundTopWidth: string
  bundHeight: string
  bundUsSlope: string
  bundDsSlope: string
  freeBoard: string
  maxFloodLevel: string
  fullReservoirLevel: string
  coreWallWidth: string
  cutoffDepth: string
}

export const emptyFarmPondInputs: FarmPondInputs = {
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
  dickensC: '',
  flowHeight: '',
  topLength: '',
  topWidth: '',
  depth: '',
  sideSlope: '',
  deduction: '',
  labourPct: '',
  softPct: '',
  hardPct: '',
  murrumPct: '',
  rockPct: '',
  bundLength: '',
  dressingWidth: '',
  dressingThickness: '',
  soilTransportPct: '',
  soilLeadKm: '',
  soilTransportTaskId: '',
  lift1Pct: '',
  lift2Pct: '',
  inletLength: '',
  inletWidth: '',
  inletDepth: '',
  outletWidth: '',
  outletDepth: '',
  pitchLength: '',
  pitchHeight: '',
  pitchThickness: '',
  leadKm: '',
  transportPct: '',
  transportTaskId: '',
  submergenceHa: '',
  storageCum: '',
  wells: '',
  borewells: '',
  bundTopWidth: '',
  bundHeight: '',
  bundUsSlope: '',
  bundDsSlope: '',
  freeBoard: '',
  maxFloodLevel: '',
  fullReservoirLevel: '',
  coreWallWidth: '',
  cutoffDepth: '',
}

// ---- What is still to fill in the Technical Details sub-tab ---------------
// Used for the count shown next to the sub-tab name. (Basic Information is
// counted in components/commonInputs.ts, the same for every structure.)
// Each transportation task is counted only when its own "required" % is
// more than 0. The extra lift shares are separate from transportation and
// are always counted.

const technicalFields: (keyof FarmPondInputs)[] = [
  'catchmentHa',
  'dickensC',
  'flowHeight',
  'topLength',
  'topWidth',
  'depth',
  'sideSlope',
  'deduction',
  'labourPct',
  'softPct',
  'hardPct',
  'murrumPct',
  'rockPct',
  'bundLength',
  'dressingWidth',
  'dressingThickness',
  'soilTransportPct',
  'soilLeadKm',
  'lift1Pct',
  'lift2Pct',
  'inletLength',
  'inletWidth',
  'inletDepth',
  'outletWidth',
  'outletDepth',
  'pitchLength',
  'pitchHeight',
  'pitchThickness',
  'leadKm',
  'transportPct',
]

export function technicalToFill(inputs: FarmPondInputs) {
  const empty = technicalFields.filter(
    (key) => inputs[key].trim() === ''
  ).length

  const needsSoilTask =
    Number(inputs.soilTransportPct) > 0 &&
    inputs.soilTransportTaskId.trim() === ''
  const needsStoneTask =
    Number(inputs.transportPct) > 0 && inputs.transportTaskId.trim() === ''

  return empty + (needsSoilTask ? 1 : 0) + (needsStoneTask ? 1 : 0)
}
