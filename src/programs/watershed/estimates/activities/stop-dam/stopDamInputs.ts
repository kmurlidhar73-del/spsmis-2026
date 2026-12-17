// Everything the field staff type or choose on the Stop Dam Input Sheet.
// All values are kept as text so typing feels natural;
// they are converted to numbers when the estimate is calculated.
// Basic Detail, Design, Quantity Sheet and Abstract are generated from this.
// (The Drawing shows the Top View, Front View, Cross Section and the
// Nala Cross Section.)

// One row of the Level book (same as the Earthen Dam).
export type LevelRow = {
  chainage: string
  bs: string
  is: string
  fs: string
}

export const emptyLevelRow: LevelRow = { chainage: '', bs: '', is: '', fs: '' }

// A box marked "Adopted" is for a value that comes from a formula: the
// designed value is shown, and the value typed in Adopted (when filled) is
// the one used everywhere. Names ending in "Adopted" are those boxes.
export type StopDamInputs = {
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
  submergenceHa: string
  commandHa: string
  wells: string
  tubewells: string
  googleLink: string

  // Design inputs: G is chosen (PCC 2.24 or RRM 2.54), K is typed.
  // 1 = stone masonry in cement mortar (RRM, 2.54), 0 = PCC (2.24)
  gravityRrm: string
  kValue: string

  // Site clearance
  clearLength: string
  clearWidth: string

  // Head wall
  headLength: string
  damHeight: string
  topWidthAdopted: string
  bottomWidthAdopted: string
  foundationDepthAdopted: string

  // Up stream apron
  usApronLengthAdopted: string
  usApronThicknessAdopted: string
  usApronWidth: string

  // Down stream apron
  dsApronLengthAdopted: string
  dsApronThicknessAdopted: string
  dsApronWidthAdopted: string

  // Baffle wall (toe wall)
  baffleHeight: string
  baffleThickness: string
  baffleLengthAdopted: string
  baffleDepth: string

  // Wing wall
  wingAngle: string
  wingExtension: string
  wingDsLengthAdopted: string
  wingUsLengthAdopted: string
  wingHeightAdopted: string
  wingDsEndHeight: string
  wingUsEndHeight: string
  wingTopWidth: string
  wingBottomWidth: string
  wingDepth: string

  // Key wall
  keyLengthLeft: string
  keyLengthRight: string
  keyTopWidth: string
  keyBottomWidth: string
  keyHeight: string
  keyDepth: string

  // Working space (extra excavation width)
  workHead: string
  workKey: string
  workWing: string
  workBaffle: string

  // Nala treatment / deepening / desilting
  nalaLeftLength: string
  nalaLeftWidth: string
  nalaLeftDepth: string
  nalaRightLength: string
  nalaRightWidth: string
  nalaRightDepth: string

  // Gate and shutter
  gateHeight: string
  gateCount: string
  shutterCount: string
  middlePiersAdopted: string
  endPiers: string
  gateWidth: string
  middlePierLength: string
  leftEndPier: string
  rightEndPierAdopted: string
  shutterAngles: string

  // Level book (bench mark and one row per point)
  bmBs: string
  bmRl: string
  levelRows: LevelRow[]

  // Excavation by labour (%), machine % is 100 minus this
  labourPct: string
  softPct: string
  hardPct: string
  murrumPct: string
  rockPct: string

  // Material shares (%): up to GL and super structure
  glPcc136: string
  glPcc124: string
  glRrm14: string
  glRrm15: string
  suPcc136: string
  suPcc124: string
  suRrm14: string
  suRrm15: string

  // Plastering / pointing shares (%)
  plaster14: string
  plaster15: string
  pointing: string

  // Transportation: lead (km), % required and the SOR task of each
  agg40Km: string
  agg40Pct: string
  agg40TaskId: string
  agg20Km: string
  agg20Pct: string
  agg20TaskId: string
  sandKm: string
  sandPct: string
  sandTaskId: string
  cementKm: string
  cementPct: string
  cementTaskId: string
  excKm: string
  excPct: string
  excTaskId: string

  // Water (cum), rate of the task Actual_Water
  waterCum: string
}

export const emptyStopDamInputs: StopDamInputs = {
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
  submergenceHa: '',
  commandHa: '',
  wells: '',
  tubewells: '',
  googleLink: '',
  gravityRrm: '1',
  kValue: '4.5',
  clearLength: '',
  clearWidth: '',
  headLength: '',
  damHeight: '',
  topWidthAdopted: '',
  bottomWidthAdopted: '',
  foundationDepthAdopted: '',
  usApronLengthAdopted: '0',
  usApronThicknessAdopted: '0',
  usApronWidth: '0',
  dsApronLengthAdopted: '',
  dsApronThicknessAdopted: '',
  dsApronWidthAdopted: '',
  baffleHeight: '0.6',
  baffleThickness: '0.6',
  baffleLengthAdopted: '',
  baffleDepth: '0.8',
  wingAngle: '30',
  wingExtension: '1',
  wingDsLengthAdopted: '',
  wingUsLengthAdopted: '',
  wingHeightAdopted: '',
  wingDsEndHeight: '',
  wingUsEndHeight: '',
  wingTopWidth: '',
  wingBottomWidth: '',
  wingDepth: '',
  keyLengthLeft: '',
  keyLengthRight: '',
  keyTopWidth: '',
  keyBottomWidth: '',
  keyHeight: '',
  keyDepth: '',
  workHead: '1',
  workKey: '0.8',
  workWing: '0.6',
  workBaffle: '0.4',
  nalaLeftLength: '',
  nalaLeftWidth: '',
  nalaLeftDepth: '',
  nalaRightLength: '',
  nalaRightWidth: '',
  nalaRightDepth: '',
  gateHeight: '',
  gateCount: '',
  shutterCount: '',
  middlePiersAdopted: '',
  endPiers: '2',
  gateWidth: '',
  middlePierLength: '',
  leftEndPier: '',
  rightEndPierAdopted: '',
  shutterAngles: '2',
  bmBs: '',
  bmRl: '',
  levelRows: [],
  labourPct: '',
  softPct: '',
  hardPct: '',
  murrumPct: '',
  rockPct: '',
  glPcc136: '0',
  glPcc124: '100',
  glRrm14: '0',
  glRrm15: '0',
  suPcc136: '0',
  suPcc124: '100',
  suRrm14: '0',
  suRrm15: '0',
  plaster14: '100',
  plaster15: '0',
  pointing: '0',
  agg40Km: '',
  agg40Pct: '100',
  agg40TaskId: '',
  agg20Km: '',
  agg20Pct: '100',
  agg20TaskId: '',
  sandKm: '',
  sandPct: '100',
  sandTaskId: '',
  cementKm: '',
  cementPct: '100',
  cementTaskId: '',
  excKm: '',
  excPct: '0',
  excTaskId: '',
  waterCum: '',
}
