import { calculateEarthenDam } from './earthenDamCalc'

// Everything the field staff type or choose on the Earthen Dam Input Sheet.
// All values are kept as text so typing feels natural;
// they are converted to numbers when the estimate is calculated.
// Basic Detail, Quantity Sheet and Abstract are generated from this.
// (The Drawing shows the Cross Section, the Longitudinal Section and the Plan.)

// One row of the Level book (a point of the cross section). The first row is
// the TBL point (the top of the dam, its RL is the TBL); the next points are
// A, B, C ... The bench mark (BM) is a fixed row above them, kept in bmBs and
// bmRl. BS = back sight, IS = intermediate sight, FS = fore sight. A change
// point has both FS and BS.
export type LevelRow = {
  chainage: string
  bs: string
  is: string
  fs: string
}

export const emptyLevelRow: LevelRow = { chainage: '', bs: '', is: '', fs: '' }

export type EarthenDamInputs = {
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

  // Catchment and peak discharge
  catchmentHa: string
  dickensC: string

  // Dam levels (TBL is the RL of the first point of the Level book;
  // freeboard typed; MFL and FRL calculated)
  freeboard: string
  settlementPct: string

  // Exit weir design (depth of flow typed; width calculated)
  flowDepth: string
  exitWidthAdopted: string
  exitLength: string
  exitDepth: string
  exitSoftPct: string
  exitHardPct: string
  exitMurrumPct: string
  exitCost: string

  // Level book: bench mark (BS and RL typed) and one row per point
  bmBs: string
  bmRl: string
  levelRows: LevelRow[]

  // Dam body (embankment)
  topWidthAdopted: string
  usSlope: string
  dsSlope: string
  embSoftPct: string
  embHardPct: string
  embMurrumPct: string
  // Extra lead of embankment material
  leadPct: string
  leadKm: string
  leadTaskId: string
  // Extra lift (share of the net embankment)
  lift1Pct: string
  lift2Pct: string
  lift3Pct: string
  lift4Pct: string
  // Water for compaction (cum per cum of net embankment)
  waterAdopted: string

  // Site clearance and stripping
  strippingDepth: string

  // Cut-off / puddle trench
  trenchBottomWidth: string
  trenchTopWidth: string
  trenchDepthPctAdopted: string
  trenchSoftPct: string
  trenchHardPct: string
  trenchMurrumPct: string
  // Puddle clay: transportation and water
  clayPct: string
  clayKm: string
  clayTaskId: string
  puddleWater: string

  // Core wall (hearting): '1' = Yes, '0' = No
  coreYes: string
  // Top level of the core wall: '0' = FRL, '1' = MFL
  coreTop: string
  coreTopWidth: string
  coreUsSlope: string
  coreDsSlope: string

  // Stone pitching (upstream face)
  pitchYes: string
  pitchTop: string
  pitchThickness: string
  stoneKm: string
  stonePct: string
  stoneTaskId: string

  // Grass turfing
  grassYes: string
  seedKg: string

  // Rock toe
  rockToeYes: string

  // Information only (shown in Structure Entry, no effect on the cost)
  submergenceHa: string
  storageCum: string
  wells: string
  borewells: string
}

export const emptyEarthenDamInputs: EarthenDamInputs = {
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
  freeboard: '',
  settlementPct: '',
  flowDepth: '',
  exitWidthAdopted: '',
  exitLength: '',
  exitDepth: '',
  exitSoftPct: '',
  exitHardPct: '',
  exitMurrumPct: '',
  exitCost: '',
  bmBs: '',
  bmRl: '',
  levelRows: [],
  topWidthAdopted: '',
  usSlope: '',
  dsSlope: '',
  embSoftPct: '',
  embHardPct: '',
  embMurrumPct: '',
  leadPct: '',
  leadKm: '',
  leadTaskId: '',
  lift1Pct: '',
  lift2Pct: '',
  lift3Pct: '',
  lift4Pct: '',
  waterAdopted: '',
  strippingDepth: '',
  trenchBottomWidth: '',
  trenchTopWidth: '',
  trenchDepthPctAdopted: '',
  trenchSoftPct: '',
  trenchHardPct: '',
  trenchMurrumPct: '',
  clayPct: '',
  clayKm: '',
  clayTaskId: '',
  puddleWater: '',
  coreYes: '1',
  coreTop: '0',
  coreTopWidth: '',
  coreUsSlope: '',
  coreDsSlope: '',
  pitchYes: '1',
  pitchTop: '0',
  pitchThickness: '',
  stoneKm: '',
  stonePct: '',
  stoneTaskId: '',
  grassYes: '1',
  seedKg: '',
  rockToeYes: '0',
  submergenceHa: '',
  storageCum: '',
  wells: '',
  borewells: '',
}

// ---- What is still to fill in the Technical Details and Level Book --------
// Used for the counts shown next to the sub-tab names. (Basic Information is
// counted in components/commonInputs.ts, the same for every structure.)
// The list of missing values comes from the calculation, so a part set to
// "No" (core wall, stone pitching, grass turfing) is not counted. A
// transportation task is counted only when its "required" % is more than 0.

function isLevelBookItem(label: string) {
  return label.startsWith('Level book') || label.startsWith('Bench mark')
}

export function levelBookToFill(inputs: EarthenDamInputs) {
  return calculateEarthenDam(inputs).missing.filter(isLevelBookItem).length
}

export function technicalToFill(inputs: EarthenDamInputs) {
  const empty = calculateEarthenDam(inputs).missing.filter(
    (label) => !isLevelBookItem(label)
  ).length

  const task = (percent: string, id: string) =>
    Number(percent) > 0 && id.trim() === '' ? 1 : 0

  return (
    empty +
    task(inputs.leadPct, inputs.leadTaskId) +
    task(inputs.clayPct, inputs.clayTaskId) +
    (inputs.pitchYes !== '0' ? task(inputs.stonePct, inputs.stoneTaskId) : 0)
  )
}
