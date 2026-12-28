import type { CommonInputs } from '../../components/commonInputs'

// Central Exit (104): a simple estimate. The detailed estimate is made
// outside the app; the app keeps the Basic Information, the Participant
// List and the Estimated Amount typed by the person. The Estimated Amount
// is saved as the estimate's Grand Total (watershed_estimates.grand_total).

export type CentralExitInputs = CommonInputs & {
  estimatedAmount: string
}

export const emptyCentralExitInputs: CentralExitInputs = {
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
export function estimatedAmountToFill(inputs: CentralExitInputs): number {
  return inputs.estimatedAmount.trim() === '' ? 1 : 0
}
