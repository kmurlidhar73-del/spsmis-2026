// Everything the field staff type or choose on the Earthen Farm Bunding
// Input Sheet. All values are kept as text so typing feels natural;
// they are converted to numbers when the estimate is calculated.
// Basic Detail, Quantity Sheet, Abstract and Drawing are generated from this.

export type FarmBundingInputs = {
  // Basic details
  projectName: string
  workName: string
  villageId: string
  landRecordId: string
  funderId: string
  latitude: string
  longitude: string
  sorId: string

  // Area and earthen bund
  areaHa: string
  topWidth: string
  usSlope: string
  dsSlope: string
  height: string
  totalLength: string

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

export const emptyFarmBundingInputs: FarmBundingInputs = {
  projectName: '',
  workName: '',
  villageId: '',
  landRecordId: '',
  funderId: '',
  latitude: '',
  longitude: '',
  sorId: '',
  areaHa: '',
  topWidth: '',
  usSlope: '',
  dsSlope: '',
  height: '',
  totalLength: '',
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