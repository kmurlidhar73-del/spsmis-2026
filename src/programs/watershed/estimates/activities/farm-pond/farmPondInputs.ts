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
  latitude: string
  longitude: string
  sorId: string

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
}

export const emptyFarmPondInputs: FarmPondInputs = {
  projectName: '',
  workName: '',
  villageId: '',
  landRecordId: '',
  funderId: '',
  latitude: '',
  longitude: '',
  sorId: '',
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
}
