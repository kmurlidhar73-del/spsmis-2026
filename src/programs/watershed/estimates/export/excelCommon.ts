import { mergeCells, newSheet, setCell } from './xlsxWriter'
import type { Sheet, Style } from './xlsxWriter'
import {
  areaText,
  ownershipText,
  participantTypeText,
  toNumber,
  totalLengthOf,
} from '../components/participants'
import type {
  LandRecordLite,
  MemberLite,
  ParticipantRow,
} from '../components/participants'

// Pieces shared by the Excel download of every structure: the four-line
// heading, the colours, the loading of names from the masters, the
// Participant List sheet and the drawing picture.

// ---- colours and number formats -------------------------------------------

export const GREEN = '226C50'
export const PALE_GREEN = 'E8F2EB'
export const GREY = 'E4EAE7'
// Cells a person types in (everything else is a formula or a fixed label).
export const INPUT_YELLOW = 'FFF4C2'

export const MONEY = '[>=10000000]##\\,##\\,##\\,##0.00;[>=100000]##\\,##\\,##0.00;##,##0.00'
export const RUPEE = '[>=10000000]##\\,##\\,##\\,##0;[>=100000]##\\,##\\,##0;##,##0'
export const QTY = '#,##0.00'

export const textStyle: Style = { border: true, valign: 'top', wrap: true }
export const centerStyle: Style = { border: true, align: 'center', valign: 'top' }
export const numberStyle: Style = {
  border: true,
  align: 'right',
  valign: 'top',
  numFmt: QTY,
}
export const headerStyle: Style = {
  bold: true,
  color: 'FFFFFF',
  fill: GREEN,
  border: true,
  align: 'center',
  wrap: true,
}
export const sectionStyle: Style = {
  bold: true,
  fill: GREY,
  border: true,
}
export const totalStyle: Style = {
  bold: true,
  fill: PALE_GREEN,
  border: true,
  align: 'right',
  numFmt: QTY,
}

// ---- data the sheets need ------------------------------------------------------

export type SorTaskLite = {
  id: string
  taskNumber: string
  description: string
  unit: string
  rate: string | null
}

export type ParticipantExportRow = {
  village: string
  khasra: string
  landOwner: string
  area: string
  ownership: string
  name: string
  type: string
  category: string
  familyId: string
  sssmId: string
  length: number | null
  latitude: number | null
  longitude: number | null
}

export type ExportData = {
  projectName: string
  workName: string
  estimateNumber: string
  headingVillage: string
  headingDistrict: string
  // Basic Detail names looked up from the masters.
  farmer: string
  survey: string
  village: string
  panchayat: string
  block: string
  funder: string
  // Basic Detail: sanction number and date (text).
  technicalSanction: string
  administrativeSanction: string
  // Co-funding rows (empty before the AS): [label, text].
  funding: [string, string][]
  // Typed in Basic Information; Material cost and Person days are worked
  // out from them in the Basic Detail sheet.
  labourCost: string
  wageRate: string
  skilledLabourCost: string
  skilledWageRate: string
  sorCode: string
  sorAppliedDate: string
  tasks: SorTaskLite[]
  participants: ParticipantExportRow[]
  participantTotalLength: number
  // Length (m) of the participants is shown only for Land Development.
  showLength: boolean
  drawing: DrawingPicture | null
}

export type DrawingPicture = {
  png: Uint8Array
  widthPx: number
  heightPx: number
}

// ---- heading ---------------------------------------------------------------------

// The same four lines as on the screen and in the PDF, merged across the
// first `lastColumn` columns. Returns the number of the next free row.
export function addHeading(
  sheet: Sheet,
  lastColumn: number,
  tabTitle: string,
  data: ExportData
): number {
  const number = data.estimateNumber || '(not saved yet)'
  const lines: [string, Style][] = [
    [data.projectName, { bold: true, size: 14, align: 'center' }],
    ['Samaj Pragati Sahayog', { bold: true, size: 13, align: 'center' }],
    [
      `${tabTitle}: ${data.workName}, Estimate Number: ${number}`,
      { bold: true, size: 12, align: 'center' },
    ],
    [
      `Village: ${data.headingVillage}, District: ${data.headingDistrict}`,
      { size: 11, align: 'center' },
    ],
  ]

  lines.forEach(([text, style], index) => {
    mergeCells(sheet, 1, index + 1, lastColumn, index + 1, {
      value: text,
      style,
    })
  })

  return 6
}

// ---- loading names from the masters ------------------------------------------

type VillageRow = { id: string; name: string; panchayatId: string }
type PanchayatRow = {
  id: string
  name: string
  blockName: string
  districtName?: string
}
type LandRow = LandRecordLite & { landOwner: string }
type FunderRow = { id: string; name: string }
type SorRow = { id: string; spsCode: string; appliedDate: string }

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  const body = await response.json().catch(() => null)

  if (!response.ok || body === null) {
    throw new Error(body?.message || 'Unable to load data for the Excel file.')
  }

  return body as T
}

type InputsForExport = {
  projectName: string
  workName: string
  villageId: string
  landRecordId: string
  funderId: string
  sorId: string
  labourCost: string
  wageRate: string
  skilledLabourCost: string
  skilledWageRate: string
  participants: ParticipantRow[]
}

export async function loadExportData(
  locationId: string,
  inputs: InputsForExport,
  estimateNumber: string,
  showLength: boolean,
  sanction: {
    technical: string
    administrative: string
    funding: [string, string][]
  } = {
    technical: 'Not given yet',
    administrative: 'Not given yet',
    funding: [],
  }
): Promise<ExportData> {
  const location = encodeURIComponent(locationId)

  const [villages, panchayats, landRecords, funders, members, sors, tasks] =
    await Promise.all([
      getJson<VillageRow[]>(`/api/locations/${location}/villages`),
      getJson<PanchayatRow[]>(`/api/locations/${location}/panchayats`),
      getJson<LandRow[]>(`/api/watershed/land-records?locationId=${location}`),
      getJson<FunderRow[]>('/api/funders'),
      getJson<MemberLite[]>(
        `/api/locations/${location}/households/member-records`
      ),
      getJson<SorRow[]>('/api/watershed/sor-entries'),
      inputs.sorId
        ? getJson<SorTaskLite[]>(
            `/api/watershed/sor-entries/${encodeURIComponent(inputs.sorId)}/tasks`
          )
        : Promise.resolve([] as SorTaskLite[]),
    ])

  const village = villages.find((item) => item.id === inputs.villageId)
  const panchayat = village
    ? panchayats.find((item) => item.id === village.panchayatId)
    : undefined
  const land = landRecords.find((item) => item.id === inputs.landRecordId)
  const funder = funders.find((item) => item.id === inputs.funderId)
  const sor = sors.find((item) => item.id === inputs.sorId)

  const participants: ParticipantExportRow[] = inputs.participants.map(
    (row) => {
      const plot = landRecords.find((item) => item.id === row.landRecordId)
      const member = members.find((item) => item.id === row.memberId)

      return {
        village: plot?.villageName ?? '',
        khasra: plot?.khasraNo ?? '',
        landOwner: plot?.landOwner ?? '',
        area: plot ? areaText(plot.areaHa) : '',
        ownership: plot ? ownershipText(plot.landType) : '',
        name: member?.name ?? '',
        type: participantTypeText(row.type),
        category: member?.category ?? '',
        familyId: member?.familySssmId ?? '',
        sssmId: member?.memberSssmId ?? '',
        length: toNumber(row.length),
        latitude: toNumber(row.latitude),
        longitude: toNumber(row.longitude),
      }
    }
  )

  return {
    projectName: inputs.projectName,
    workName: inputs.workName,
    estimateNumber,
    headingVillage: village?.name ?? '',
    headingDistrict: panchayat?.districtName ?? '',
    farmer: land?.landOwner ?? '',
    survey: land?.khasraNo ?? '',
    village: village?.name ?? '',
    panchayat: panchayat?.name ?? '',
    block: panchayat?.blockName ?? '',
    funder: funder?.name ?? '',
    technicalSanction: sanction.technical,
    administrativeSanction: sanction.administrative,
    funding: sanction.funding,
    labourCost: inputs.labourCost,
    wageRate: inputs.wageRate,
    skilledLabourCost: inputs.skilledLabourCost,
    skilledWageRate: inputs.skilledWageRate,
    sorCode: sor?.spsCode ?? '',
    sorAppliedDate: sor?.appliedDate ?? '',
    tasks,
    participants,
    participantTotalLength: totalLengthOf(inputs.participants),
    showLength,
    drawing: await captureDrawingPicture(),
  }
}

// ---- drawing picture --------------------------------------------------------------

// The cross-section drawing is already drawn (as SVG) inside the hidden
// print area. Turn that same drawing into a PNG picture.
export async function captureDrawingPicture(): Promise<DrawingPicture | null> {
  const svgs = Array.from(
    document.querySelectorAll<SVGSVGElement>(
      '#estimate-print-root svg[role="img"]'
    )
  )

  if (svgs.length === 0) return null

  // Every drawing page is turned into an image; several pages (the Stop Dam
  // has four) are stacked one below the other in one picture.
  const scale = 2
  const pictures: { image: HTMLImageElement; width: number; height: number }[] = []

  for (const svg of svgs) {
    const box = svg.viewBox.baseVal
    const width = box.width > 0 ? box.width : 760
    const height = box.height > 0 ? box.height : 400

    const clone = svg.cloneNode(true) as SVGSVGElement

    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', String(width))
    clone.setAttribute('height', String(height))
    clone.removeAttribute('style')

    const xml = new XMLSerializer().serializeToString(clone)
    const image = new Image()

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('Unable to draw the picture.'))
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
    })

    pictures.push({ image, width, height })
  }

  const gap = 20
  const width = Math.max(...pictures.map((item) => item.width))
  const height =
    pictures.reduce((sum, item) => sum + item.height, 0) +
    gap * (pictures.length - 1)
  const canvas = document.createElement('canvas')

  canvas.width = width * scale
  canvas.height = height * scale

  const context = canvas.getContext('2d')

  if (!context) return null

  context.fillStyle = '#FFFFFF'
  context.fillRect(0, 0, canvas.width, canvas.height)

  let top = 0

  for (const item of pictures) {
    context.drawImage(
      item.image,
      ((width - item.width) / 2) * scale,
      top * scale,
      item.width * scale,
      item.height * scale
    )
    top += item.height + gap
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png')
  )

  if (!blob) return null

  return {
    png: new Uint8Array(await blob.arrayBuffer()),
    widthPx: width,
    heightPx: height,
  }
}

// Drawing sheet: heading and the picture (or a short note when the Input
// Sheet is not complete enough to draw).
export function buildDrawingSheet(
  data: ExportData,
  // Text shown when there is no drawing picture.
  note = 'The drawing is shown when the Input Sheet has the sizes.'
): Sheet {
  const sheet = newSheet('Drawing')

  for (let column = 1; column <= 12; column += 1) {
    sheet.colWidths.set(column, 9)
  }

  addHeading(sheet, 12, 'Drawing', data)

  if (data.drawing) {
    // 12 columns of width 9 are about 790 pixels wide.
    const width = 760
    const height = Math.round((data.drawing.heightPx * width) / data.drawing.widthPx)

    sheet.image = {
      png: data.drawing.png,
      col: 0,
      row: 5,
      widthPx: width,
      heightPx: height,
    }
  } else {
    mergeCells(sheet, 1, 6, 12, 6, {
      value: note,
      style: { italic: true, align: 'center' },
    })
  }

  return sheet
}

// ---- Participant List -------------------------------------------------------------

const participantHeadsBefore = [
  'S.N',
  'Village',
  'Khasra No.',
  'Land owner',
  'Area (ha)',
  'Ownership',
  'Family ID',
  'SSSM ID',
  'Participant Name',
  'Category',
  'Type',
]

export function buildParticipantSheet(data: ExportData): Sheet {
  const sheet = newSheet('Participant List', true)
  const showLength = data.showLength
  const heads = [
    ...participantHeadsBefore,
    ...(showLength ? ['Length (m)'] : []),
    'Latitude',
    'Longitude',
  ]
  const widths = [
    6, 16, 12, 22, 10, 12, 14, 14, 22, 10, 10,
    ...(showLength ? [12] : []),
    13, 13,
  ]
  // Columns after Type: Length (when shown), Latitude, Longitude.
  const lengthColumn = 12
  const latColumn = showLength ? 13 : 12
  const lngColumn = latColumn + 1

  widths.forEach((width, index) => sheet.colWidths.set(index + 1, width))

  addHeading(sheet, heads.length, 'Participant List', data)

  heads.forEach((head, index) => {
    setCell(sheet, index + 1, 6, { value: head, style: headerStyle })
  })

  let row = 7

  data.participants.forEach((item, index) => {
    const text = (column: number, value: string) =>
      setCell(sheet, column, row, { value, style: textStyle })

    setCell(sheet, 1, row, { value: index + 1, style: centerStyle })
    text(2, item.village)
    text(3, item.khasra)
    text(4, item.landOwner)
    setCell(sheet, 5, row, {
      value: item.area === '' ? '' : Number(item.area),
      style: { ...numberStyle, numFmt: '0.0###' },
    })
    text(6, item.ownership)
    text(7, item.familyId)
    text(8, item.sssmId)
    text(9, item.name)
    text(10, item.category)
    text(11, item.type)

    if (showLength) {
      setCell(sheet, lengthColumn, row, {
        value: item.length ?? '',
        style: numberStyle,
      })
    }

    setCell(sheet, latColumn, row, {
      value: item.latitude ?? '',
      style: { ...numberStyle, numFmt: '0.00000000' },
    })
    setCell(sheet, lngColumn, row, {
      value: item.longitude ?? '',
      style: { ...numberStyle, numFmt: '0.00000000' },
    })

    row += 1
  })

  if (showLength) {
    const first = 7
    const last = row - 1

    mergeCells(sheet, 1, row, 11, row, {
      value: 'Total Length',
      style: { ...totalStyle, align: 'right' },
    })
    setCell(sheet, lengthColumn, row, {
      formula: last >= first ? `SUM(L${first}:L${last})` : '0',
      value: data.participantTotalLength,
      style: totalStyle,
    })
    mergeCells(sheet, 13, row, 14, row, { style: totalStyle })
  }

  return sheet
}

// ---- saving the file --------------------------------------------------------------

export function downloadBytes(bytes: Uint8Array, fileName: string): void {
  const blob = new Blob([bytes as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

// File names keep only letters, digits, spaces and . _ -
export function safeFileName(text: string): string {
  const cleaned = text
    .replace(/[^\p{L}\p{N} ._-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  return cleaned === '' ? 'Estimate' : cleaned
}
