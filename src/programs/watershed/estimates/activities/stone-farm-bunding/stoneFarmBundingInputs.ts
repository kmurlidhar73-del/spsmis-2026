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
  latitude: string
  longitude: string
  sorId: string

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
  latitude: '',
  longitude: '',
  sorId: '',
  areaHa: '',
  topWidth: '',
  usSlope: '',
  dsSlope: '',
  height: '',
  totalLength: '',
}