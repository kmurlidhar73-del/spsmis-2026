import { PdfDocument, PAGE_W, textWidth, wrapText } from './simplePdf'
import type { PdfPage } from './simplePdf'

// Technical Sanction (TS) and Administrative Sanction (AS) letters as PDF.
// One A4 page per letter. `downloadSanctionLetters` fetches the details of
// the chosen estimates, makes ONE PDF file and downloads it.

export type LetterType = 'ts' | 'as'

type LetterData = {
  id: string
  estimateCode: string
  status: string
  workName: string
  structureName: string
  villageName: string
  panchayatName: string
  blockName: string
  districtName: string
  locationName: string
  khasraNo: string | null
  landOwner: string | null
  landType: string | null
  latitude: string | null
  longitude: string | null
  projectName: string
  funderName: string | null
  sorCode: string
  sorDate: string | null
  sanctionNumber: string | null
  technicalSanctionAt: string | null
  administrativeSanctionAt: string | null
  grandTotal: string | null
  labourCost: string | null
  communityContribution: string | null
  wageRate: string | null
  skilledLabourCost?: string | null
  skilledWageRate?: string | null
  coFundAmount: string | null
  coProjectName: string | null
  coFunderName: string | null
  tsOfficer: string | null
}

const tsTerms = [
  'This proposal has been created after conducting proper technical survey and preparation of appropriate drawing and design by the Watershed Development Team.',
  'The above mentioned work is useful for achieving the objectives of Watershed Development Programme.',
  'The technical sanction of this work has not been provided in any previous programme.',
  'The above mentioned work should be done according to attached drawing, design and technical parameters of Technical Sanction.',
  'The construction must be done as per the geological conditions of the work site. In case of any changes, the permission of the competent authority must be sought.',
]

const asTerms = [
  'During the construction process, priority will be given to the use of manual labour. Any use of machinery can be used only after the approval from the competent authority.',
  'Priority will be given to women labourers and other disadvantaged persons.',
  'Facilities such as drinking water, first aid box, shed and crèche must be provided at the work site.',
  'The Adabnama and any other policies of Samaj Pragati Sahayog (SPS) must be followed during the period of construction.',
  'The rules given in the finance manual of Samaj Pragati Sahayog must be followed.',
  'Complete transparency must be maintained during the execution of the works such as daily reading of muster roll.',
  'JanSunwais and social audits must be conducted.',
]

function day(value: string | null) {
  return value ? new Date(value).toLocaleDateString('en-IN') : ''
}

function rupees(value: number | string | null) {
  if (value === null || value === '') return ''

  const number = Number(value)

  return Number.isFinite(number)
    ? number.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : String(value)
}

function ownership(landType: string | null) {
  if (landType === 'private') return 'Private'
  if (landType === 'revenue') return 'Revenue land'
  if (landType === 'forest') return 'Forest land'

  return ''
}

// Labour, material and person days, worked out the same way as the estimate.
function labourNumbers(letter: LetterData) {
  const total = Number(letter.grandTotal)
  const labour = letter.labourCost === null ? NaN : Number(letter.labourCost)
  const wage = letter.wageRate === null ? NaN : Number(letter.wageRate)

  const skilled = letter.skilledLabourCost ? Number(letter.skilledLabourCost) : 0
  const skilledWage = letter.skilledWageRate ? Number(letter.skilledWageRate) : NaN

  return {
    labour: Number.isFinite(labour) ? labour : null,
    skilled: skilled > 0 ? skilled : null,
    skilledDays:
      skilled > 0 && Number.isFinite(skilledWage) && skilledWage > 0
        ? Math.round(skilled / skilledWage)
        : null,
    material:
      Number.isFinite(total) && Number.isFinite(labour)
        ? total - labour - skilled
        : null,
    personDays:
      Number.isFinite(labour) && Number.isFinite(wage) && wage > 0
        ? Math.round(labour / wage)
        : null,
  }
}

const MARGIN = 40
const SIZE = 9.5
const LEAD = 12

function rowsOf(letter: LetterData, type: LetterType): [string, string][] {
  const isTs = type === 'ts'
  const total = Number(letter.grandTotal)
  const coFund = letter.coFundAmount ? Number(letter.coFundAmount) : 0
  const community = letter.communityContribution
    ? Number(letter.communityContribution)
    : 0
  // AS: the Amount is the Project share (cost - community - co-fund).
  const amount = isTs ? total : total - community - coFund
  const figures = labourNumbers(letter)
  const sanctionDate = isTs
    ? letter.technicalSanctionAt
    : letter.administrativeSanctionAt

  const rows: [string, string][] = [
    ['Estimate Number', letter.estimateCode],
    ['Name of the Work', letter.workName],
    ['Village', letter.villageName],
    ['Gram Panchayat', letter.panchayatName],
    ['Block', letter.blockName],
    ['District', letter.districtName],
    ['Khasra Number', letter.khasraNo ?? ''],
    ['Farmer / Landowner', letter.landOwner ?? ''],
    ['Latitude', letter.latitude ?? ''],
    ['Longitude', letter.longitude ?? ''],
    ['Ownership', ownership(letter.landType)],
    ['Name of Project', letter.projectName],
    [
      isTs ? 'Technical Sanction No.' : 'Administrative Sanction No.',
      `${letter.sanctionNumber ?? ''}   ${day(sanctionDate)}`.trim(),
    ],
  ]

  if (!isTs && coFund > 0) {
    rows.push(
      ['Co-funder', letter.coFunderName ?? ''],
      ['Co-fund Amount (Rs)', rupees(coFund)]
    )
  }

  if (!isTs && community > 0) {
    rows.push(['Community Contribution (Rs)', rupees(community)])
  }

  rows.push(
    [isTs ? 'Amount (Rs)' : 'Project Share (Rs)', rupees(amount)],
    ['Estimated Cost (Rs)', rupees(total)],
    ['Labour Cost (Rs)', rupees(figures.labour)],
    ...(figures.skilled === null
      ? []
      : ([['Skilled Labour Cost (Rs)', rupees(figures.skilled)]] as [string, string][])),
    ['Material Cost (Rs)', rupees(figures.material)],
    [
      'Employment to be generated (Person Days)',
      figures.personDays === null ? '' : String(figures.personDays),
    ],
    ...(figures.skilledDays === null
      ? []
      : ([['Skilled Labour Days', String(figures.skilledDays)]] as [string, string][])),
    ['Water Storage Capacity (Cum)', 'NA'],
    ['Irrigation Potential (Ha)', 'NA'],
    [
      'Current Schedule of Rate',
      `Rate schedule applied by District Rural Engineering Services effective from ${day(letter.sorDate)} (${letter.sorCode})`,
    ],
    ['Name of the Technical Sanction Officer', letter.tsOfficer ?? ''],
    ['Remarks', '']
  )

  return rows
}

function drawLetter(page: PdfPage, letter: LetterData, type: LetterType) {
  const isTs = type === 'ts'
  const sanctionDate = isTs
    ? letter.technicalSanctionAt
    : letter.administrativeSanctionAt
  const right = PAGE_W - MARGIN
  const tableWidth = right - MARGIN
  const labelWidth = tableWidth * 0.38
  const pad = 4
  let y = 52

  // Header: organisation on the left, date on the right.
  page.text(
    `SAMAJ PRAGATI SAHAYOG, ${letter.blockName.toUpperCase()}`,
    MARGIN,
    y,
    11,
    'bold'
  )
  const date = day(sanctionDate)
  page.text(date, right - textWidth(date, 11, 'bold'), y, 11, 'bold')

  y += 28
  const title = isTs ? 'TECHNICAL - SANCTION' : 'ADMINISTRATIVE - SANCTION'
  page.text(title, (PAGE_W - textWidth(title, 14, 'bold')) / 2, y, 14, 'bold')

  y += 14

  // Table with a label column and a value column.
  for (const [label, value] of rowsOf(letter, type)) {
    const labelLines = wrapText(label, labelWidth - pad * 2, SIZE, 'bold')
    const valueLines = wrapText(
      value,
      tableWidth - labelWidth - pad * 2,
      SIZE
    )
    const count = Math.max(labelLines.length, valueLines.length)
    const height = count * LEAD + pad * 2 - 2

    page.rect(MARGIN, y, labelWidth, height)
    page.rect(MARGIN + labelWidth, y, tableWidth - labelWidth, height)

    labelLines.forEach((line, index) =>
      page.text(line, MARGIN + pad, y + pad + 8 + index * LEAD, SIZE, 'bold')
    )
    valueLines.forEach((line, index) =>
      page.text(
        line,
        MARGIN + labelWidth + pad,
        y + pad + 8 + index * LEAD,
        SIZE
      )
    )

    y += height
  }

  // Terms and conditions.
  y += 18
  page.text(
    `The ${isTs ? 'Technical' : 'Administrative'} sanction is given based on terms and conditions given below :-`,
    MARGIN,
    y,
    SIZE,
    'bold'
  )
  y += 14

  ;(isTs ? tsTerms : asTerms).forEach((term, index) => {
    const lines = wrapText(term, tableWidth - 18, SIZE - 0.5)

    page.text(`${index + 1}.`, MARGIN, y, SIZE - 0.5)
    lines.forEach((line) => {
      page.text(line, MARGIN + 18, y, SIZE - 0.5)
      y += LEAD - 1
    })
    y += 3
  })

  // Signatures.
  y += 44
  page.text('Signature of Site In-charge', MARGIN, y, SIZE, 'bold')
  const second = 'Signature of Program In-charge'
  page.text(second, right - textWidth(second, SIZE, 'bold'), y, SIZE, 'bold')
}

function fileNameFor(type: LetterType, letters: LetterData[]) {
  const kind = type === 'ts' ? 'Technical Sanction' : 'Administrative Sanction'

  if (letters.length === 1) {
    return `${letters[0].estimateCode} ${kind}.pdf`
  }

  return `${kind}s ${letters.length} estimates.pdf`
}

// Fetches the details, makes one PDF (one page per estimate) and downloads
// it. Returns a message for the screen. Estimates that do not yet have the
// sanction asked for are skipped.
export async function downloadSanctionLetters(
  type: LetterType,
  ids: string[]
): Promise<{ ok: boolean; message: string }> {
  try {
    const response = await fetch(
      `/api/watershed/estimates/letters?ids=${ids.join(',')}`
    )
    const body = await response.json().catch(() => null)

    if (!response.ok) {
      return {
        ok: false,
        message: body?.message ?? 'Unable to load the sanction details.',
      }
    }

    const rows = body as LetterData[]
    const ready = rows.filter((row) =>
      type === 'ts'
        ? row.technicalSanctionAt && row.sanctionNumber
        : row.administrativeSanctionAt && row.sanctionNumber
    )
    const kind = type === 'ts' ? 'Technical' : 'Administrative'

    if (ready.length === 0) {
      return {
        ok: false,
        message: `None of the chosen estimates has a ${kind} Sanction yet.`,
      }
    }

    const pdf = new PdfDocument()

    for (const letter of ready) {
      drawLetter(pdf.addPage(), letter, type)
    }

    const blob = new Blob([pdf.build() as BlobPart], {
      type: 'application/pdf',
    })
    const link = document.createElement('a')

    link.href = URL.createObjectURL(blob)
    link.download = fileNameFor(type, ready)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 10000)

    const skipped = rows.length - ready.length

    return {
      ok: true,
      message:
        skipped > 0
          ? `PDF downloaded: ${ready.length} ${kind} Sanction page(s). ${skipped} skipped: no ${kind} Sanction yet.`
          : `PDF downloaded: ${ready.length} ${kind} Sanction page(s).`,
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'Unable to make the PDF.',
    }
  }
}
