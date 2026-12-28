// The Basic Information values every estimate has, whatever the structure.
// They are saved in the common table watershed_estimates. Each structure's
// own Inputs type contains these same fields.

export type CommonInputs = {
  projectName: string
  workName: string
  villageId: string
  landRecordId: string
  funderId: string
  projectId: string
  latitude: string
  longitude: string
  sorId: string
  // Labour cost and Wage rate (typed). Material cost and Person days
  // are calculated from them and are not saved.
  labourCost: string
  wageRate: string
  skilledLabourCost: string
  skilledWageRate: string
  // Community contribution (typed, optional). Project share is calculated:
  // Estimated cost - Community contribution - Co-fund.
  communityContribution: string
}

// Latitude and Longitude are optional, so they are not counted.
const requiredCommonFields: (keyof CommonInputs)[] = [
  'projectName',
  'workName',
  'villageId',
  'landRecordId',
  'funderId',
  'sorId',
  'labourCost',
  'wageRate',
]

// How many Basic Information boxes are still empty (shown next to the
// sub-tab name).
export function basicInformationToFill(inputs: CommonInputs): number {
  return requiredCommonFields.filter((key) => inputs[key].trim() === '').length
}
