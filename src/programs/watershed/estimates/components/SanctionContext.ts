import { createContext } from 'react'

// Sanction details of the open estimate, shown (read only) in Basic
// Information. Filled by the estimate screen from the server.
export type SanctionInfo = {
  // Estimate Number, for example EST-001 (given when first saved).
  estimateCode: string
  sanctionNumber: string
  technicalSanctionAt: string | null
  administrativeSanctionAt: string | null
  competentApprovalAt: string | null
  status: string
  // Funding (see ApprovalPanel): saved Grand Total and the co-funder.
  grandTotal: string | null
  coProjectName: string
  coFunderName: string
  coFundAmount: string | null
  communityContribution: string | null
}

export const emptySanction: SanctionInfo = {
  estimateCode: '',
  sanctionNumber: '',
  technicalSanctionAt: null,
  administrativeSanctionAt: null,
  competentApprovalAt: null,
  status: '',
  grandTotal: null,
  coProjectName: '',
  coFunderName: '',
  coFundAmount: null,
  communityContribution: null,
}

export const SanctionContext = createContext<SanctionInfo>(emptySanction)

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString('en-IN') : ''
}

// "TF/BPS/ED/Mohanpura/001 · 23/12/2026" or "Not given yet".
export function sanctionLine(
  sanction: SanctionInfo,
  step: 'technical' | 'administrative'
): string {
  const date =
    step === 'technical'
      ? sanction.technicalSanctionAt
      : sanction.administrativeSanctionAt

  if (!date || !sanction.sanctionNumber) return 'Not given yet'

  return `${sanction.sanctionNumber} · ${formatDate(date)}`
}

// The two Basic Detail rows (screen and print), after "Name of Work".
export function sanctionRows(sanction: SanctionInfo): [string, string][] {
  return [
    ['Technical Sanction No. and date', sanctionLine(sanction, 'technical')],
    [
      'Administrative Sanction No. and date',
      sanctionLine(sanction, 'administrative'),
    ],
  ]
}

const AFTER_AS = [
  'administratively_sanctioned',
  'pending_competent_authority',
  'approved_by_competent_authority',
]

function rupees(value: string | number | null) {
  if (value === null || value === '') return ''

  return Number(value).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

// Co-funding is hidden until the SPS level has given the AS.
export function fundingShown(sanction: SanctionInfo) {
  return AFTER_AS.includes(sanction.status)
}

export function estimatedCostLine(sanction: SanctionInfo) {
  return sanction.grandTotal ? `₹ ${rupees(sanction.grandTotal)}` : 'Not saved yet'
}

// Project share = Estimated cost - Community contribution - Co-fund.
export function projectCostLine(sanction: SanctionInfo) {
  if (!sanction.grandTotal) return 'Not saved yet'

  const share =
    Number(sanction.grandTotal) -
    Number(sanction.communityContribution ?? 0) -
    Number(sanction.coFundAmount ?? 0)

  return `₹ ${rupees(share)}`
}

export function communityLine(sanction: SanctionInfo) {
  return sanction.communityContribution
    ? `₹ ${rupees(sanction.communityContribution)}`
    : 'None'
}

export function coFunderLine(sanction: SanctionInfo) {
  return sanction.coProjectName
    ? `${sanction.coProjectName} (${sanction.coFunderName})`
    : 'None'
}

export function coFundLine(sanction: SanctionInfo) {
  return sanction.coFundAmount ? `₹ ${rupees(sanction.coFundAmount)}` : 'None'
}

// Basic Detail rows after the Estimated Cost (screen, print and Excel).
// Community contribution is typed by the Program Officer, so it shows at
// once; the co-funding rows wait for the Administrative Sanction.
export function fundingRows(sanction: SanctionInfo): [string, string][] {
  const community: [string, string] = [
    'Community contribution (₹)',
    communityLine(sanction),
  ]

  if (!fundingShown(sanction)) return [community]

  return [
    ['Project share (₹)', projectCostLine(sanction)],
    community,
    ['Co-funder (Project)', coFunderLine(sanction)],
    ['Co-fund amount (₹)', coFundLine(sanction)],
  ]
}
