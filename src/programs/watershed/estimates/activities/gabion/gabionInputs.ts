// Everything the field staff type or choose on the Gabion Input Sheet.
// All values are kept as text so typing feels natural;
// they are converted to numbers when the estimate is calculated.
// Basic Detail, Quantity Sheet and Abstract are generated from this.
// (The Drawing shows the Plan and Cross Section.)

export type GabionInputs = {
  // Basic details
  projectName: string
  workName: string
  villageId: string
  landRecordId: string
  funderId: string
  latitude: string
  longitude: string
  sorId: string

  // Hydraulic design data
  catchmentHa: string
  dickensC: string
  nalaSlopePct: string

  // Structural design
  boxLength: string
  boxWidth: string
  boxHeight: string
  // Width of the GI wire mesh roll: information only, not used in any
  // calculation.
  meshWidth: string
  meshGauge: string
  foundationDepth: string
  headLength: string
  headSteps: string
  sideLength: string
  keyLengthLeft: string
  keyLengthRight: string
  keyAcross: string
  apronLength: string
  apronWidth: string

  // Excavation by labour (%). Machine % is 100 minus this.
  labourPct: string

  // Soil types of the labour excavation (%)
  softPct: string
  hardPct: string
  murrumPct: string
  rockPct: string

  // Lead and transportation
  leadKm: string
  transportPct: string
  transportTaskId: string
}

export const emptyGabionInputs: GabionInputs = {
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
  nalaSlopePct: '',
  boxLength: '',
  boxWidth: '',
  boxHeight: '',
  meshWidth: '',
  meshGauge: '',
  foundationDepth: '',
  headLength: '',
  headSteps: '',
  sideLength: '',
  keyLengthLeft: '',
  keyLengthRight: '',
  keyAcross: '',
  apronLength: '',
  apronWidth: '',
  labourPct: '',
  softPct: '',
  hardPct: '',
  murrumPct: '',
  rockPct: '',
  leadKm: '',
  transportPct: '',
  transportTaskId: '',
}
