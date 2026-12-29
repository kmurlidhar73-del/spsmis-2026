import type { CommonInputs } from '../../components/commonInputs'

// Doha (212): a simple estimate. The detailed estimate is made
// outside the app; the app keeps the Basic Information, the Participant
// List and the Estimated Amount typed by the person. The Estimated Amount
// is saved as the estimate's Grand Total (watershed_estimates.grand_total).

export type DohaInputs = CommonInputs & {
  estimatedAmount: string
}

export const emptyDohaInputs: DohaInputs = {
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
  estimatedAmount: '',
}

// 1 while the compulsory Estimated Amount is empty (shown on the sub-tab).
export function estimatedAmountToFill(inputs: DohaInputs): number {
  return inputs.estimatedAmount.trim() === '' ? 1 : 0
}
