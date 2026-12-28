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
  projectId: string
  latitude: string
  longitude: string
  sorId: string
  labourCost: string
  communityContribution: string
  wageRate: string
  skilledLabourCost: string
  skilledWageRate: string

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

// ---- What is still to fill in the Technical Details sub-tab ---------------
// Used for the count shown next to the sub-tab name. (Basic Information is
// counted in components/commonInputs.ts, the same for every structure.)
// The transportation task is counted only when Transportation required is
// more than 0%. The wire mesh gauge is information only but is still a box
// to fill.

const technicalFields: (keyof GabionInputs)[] = [
  'catchmentHa',
  'dickensC',
  'nalaSlopePct',
  'boxLength',
  'boxWidth',
  'boxHeight',
  'meshWidth',
  'meshGauge',
  'foundationDepth',
  'headLength',
  'headSteps',
  'sideLength',
  'keyLengthLeft',
  'keyLengthRight',
  'keyAcross',
  'apronLength',
  'apronWidth',
  'labourPct',
  'softPct',
  'hardPct',
  'murrumPct',
  'rockPct',
  'leadKm',
  'transportPct',
]

export function technicalToFill(inputs: GabionInputs) {
  const empty = technicalFields.filter(
    (key) => inputs[key].trim() === ''
  ).length

  const needsTask =
    Number(inputs.transportPct) > 0 && inputs.transportTaskId.trim() === ''

  return empty + (needsTask ? 1 : 0)
}
