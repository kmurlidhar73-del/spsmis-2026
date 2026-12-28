import { PdfDocument, PAGE_W, textWidth } from '../../common/simplePdf'
import type { PdfPage } from '../../common/simplePdf'
import { basicRows } from './StructureBasicDetails'
import {
  buttonStyle,
  cardStyle,
  greyBoxStyle,
  noteStyle,
  primaryButtonStyle,
  tableStyle,
  tdBoxStyle,
  tdLabelStyle,
  thStyle,
} from '../components/structureStyles'
import {
  actualTotalLength,
  actualValue,
  countOf,
  dateText,
  estimatedValue,
  plain,
  technicalRows,
  boulderActualValue,
  naalaActualValue,
  naalaEstimatedValue,
  naalaRows,
  boulderEstimatedValue,
  boulderRows,
  emptySimple,
  simpleActualValue,
  simpleEstimatedValue,
  simpleRows,
  trenchActualValue,
  trenchEstimatedValue,
  trenchTechnicalRows,
} from '../components/structureTypes'
import { PAGES_CONFIG, pagesComparisonRows } from '../components/structurePages'
import type { StructureData } from '../components/structureTypes'

// Comparison: numbers only, Estimated beside Actual, no Difference column.
// It always uses the SAVED Actual values. Printable as a PDF.

type Section = { title: string; rows: [string, string, string][] }

// Contour Trench: the saved Actual numbers and rows (page 1 and page 2).
function trenchRowsOf(data: StructureData): [string, string, string][] {
  const trench = data.trench

  if (!trench) return []

  return trenchTechnicalRows.map((row): [string, string, string] => [
    row.unit ? `${row.label} (${row.unit})` : row.label,
    trenchEstimatedValue(trench, row.key),
    trenchActualValue(trench.actual, trench.rows, row.key),
  ])
}

// Boulder Check: the saved Actual numbers.
function boulderRowsOf(data: StructureData): [string, string, string][] {
  const boulder = data.boulder

  if (!boulder) return []

  return boulderRows.map((row): [string, string, string] => [
    row.unit ? `${row.label} (${row.unit})` : row.label,
    boulderEstimatedValue(boulder, row.key),
    boulderActualValue(boulder.actual, boulder.rows, row.key),
  ])
}

// Naala Training: the saved Actual numbers (Left and Right side totals).
function naalaRowsOf(data: StructureData): [string, string, string][] {
  const naala = data.naala

  if (!naala) return []

  return naalaRows
    .filter((row) => row.kind !== 'heading' && row.key !== '')
    .map((row): [string, string, string] => {
      const key = row.key as Exclude<typeof row.key, ''>
      const side = key.startsWith('left') ? 'Left' : key.startsWith('right') ? 'Right' : ''
      const label = row.unit ? `${row.label} (${row.unit})` : row.label

      return [
        side ? `${side}: ${label}` : label,
        naalaEstimatedValue(naala, key),
        naalaActualValue(naala.actual, naala.rows, key),
      ]
    })
}

// Earthen Dam, Farm Pond, Stop Dam, Gabion: the saved Actual numbers.
function pagesRowsOf(data: StructureData): [string, string, string][] {
  const config = PAGES_CONFIG[data.structureCode]

  if (!data.pages || !config) return []

  return pagesComparisonRows(config, data.pages.estimate, data.pages.actual)
}

// Earthen / Stone Farm Bunding: the saved Actual numbers.
function simpleRowsOf(data: StructureData): [string, string, string][] {
  const simple = data.simple

  if (!simple) return []

  return simpleRows(simple.fields).map((row): [string, string, string] => [
    row.unit ? `${row.label} (${row.unit})` : row.label,
    simpleEstimatedValue(simple, row.key),
    simpleActualValue(emptySimple(simple), data.participants, row.key),
  ])
}

function sectionsOf(data: StructureData): Section[] {
  const people = data.participants

  return [
    {
      title: 'Basic Details',
      rows: basicRows(data).map((row): [string, string, string] => [
        row.label,
        row.estimated,
        row.actual,
      ]),
    },
    ...(!data.hasTechnical
      ? []
      : [
    {
      title: 'Technical Details',
      rows: data.trench
        ? trenchRowsOf(data)
        : data.pages
        ? pagesRowsOf(data)
        : data.naala
        ? naalaRowsOf(data)
        : data.boulder
          ? boulderRowsOf(data)
          : data.simple
          ? simpleRowsOf(data)
          : technicalRows.map((row): [string, string, string] => [
            row.unit ? `${row.label} (${row.unit})` : row.label,
            estimatedValue(data, row.key),
            actualValue(data.actual, data.bundRows, row.key),
          ]),
    },
        ]),
    {
      title: 'Participants (numbers)',
      rows: ([
        [
          'Direct participants',
          String(countOf(data.estimatedParticipants, 'direct')),
          String(countOf(people, 'direct')),
        ],
        [
          'Indirect participants',
          String(countOf(data.estimatedParticipants, 'indirect')),
          String(countOf(people, 'indirect')),
        ],
        [
          'Total participants',
          String(data.estimatedParticipants.length),
          String(people.length),
        ],
        ...(data.hasLength
          ? [
        [
            'Total length of participants (m)',
            plain(
              data.estimatedParticipants.reduce(
                (sum, row) => sum + (Number(row.length) || 0),
                0
              ) || null,
              3
            ),
            plain(actualTotalLength(people), 3),
          ],
            ]
          : []),
      ] as [string, string, string][]),
    },
  ]
}

// Rupee signs are not in the PDF font: write Rs instead.
function pdfText(value: string) {
  return value.replace(/₹\s?/g, 'Rs ')
}

export function buildPdf(data: StructureData): Uint8Array {
  const doc = new PdfDocument()
  const MARGIN = 40
  const COLS = [MARGIN, 300, 430]
  let page: PdfPage = doc.addPage()
  let y = MARGIN + 6

  function newPage() {
    page = doc.addPage()
    y = MARGIN + 6
  }

  function need(height: number) {
    if (y + height > 800) newPage()
  }

  function right(
    text: string,
    edge: number,
    size: number,
    dy: number,
    font: 'regular' | 'bold' = 'regular'
  ) {
    page.text(text, edge - textWidth(text, size, font), y + dy, size, font)
  }

  page.text('Structure Comparison: Estimated and Actual', MARGIN, y + 10, 15, 'bold')
  y += 30

  const head: [string, string][] = [
    ['Structure', `${data.structureName} (${data.spsCode})`],
    ['Name of work', data.workName],
    ['Project', data.projectName ?? ''],
    ['Panchayat / Village', `${data.panchayatName} / ${data.villageName}`],
    [
      'Sanction',
      `${data.sanctionNumber ?? ''}  AS: ${dateText(data.administrativeSanctionAt)}`,
    ],
  ]

  for (const [label, value] of head) {
    need(16)
    page.text(`${label}:`, MARGIN, y + 9, 9.5, 'bold')
    page.text(value, MARGIN + 120, y + 9, 9.5)
    y += 14
  }

  y += 8

  for (const section of sectionsOf(data)) {
    need(60)
    page.text(section.title, MARGIN, y + 11, 11.5, 'bold')
    y += 20
    page.line(MARGIN, y, PAGE_W - MARGIN, y, 0.8)
    page.text('Item', COLS[0] + 2, y + 11, 9, 'bold')
    right('Estimated', COLS[2] - 8, 9, 11, 'bold')
    right('Actual', PAGE_W - MARGIN - 4, 9, 11, 'bold')
    y += 16
    page.line(MARGIN, y, PAGE_W - MARGIN, y, 0.8)

    for (const [label, estimated, actual] of section.rows) {
      need(20)
      page.text(label, COLS[0] + 2, y + 13, 9.5)
      right(pdfText(estimated || '-'), COLS[2] - 8, 9.5, 13)
      right(
        pdfText(actual === '—' || actual === '' ? '-' : actual),
        PAGE_W - MARGIN - 4,
        9.5,
        13
      )
      y += 19
      page.line(MARGIN, y, PAGE_W - MARGIN, y, 0.3)
    }

    y += 14
  }

  need(30)
  page.text(
    'Actual money figures come from Financial Entry. A dash (-) means no figure yet.',
    MARGIN,
    y + 9,
    8.5
  )

  return doc.build()
}

export default function StructureComparison({
  data,
  hasUnsaved,
  onViewEstimate,
}: {
  data: StructureData
  hasUnsaved: boolean
  onViewEstimate: () => void
}) {
  const sections = sectionsOf(data)

  function download() {
    const blob = new Blob([buildPdf(data) as BlobPart], {
      type: 'application/pdf',
    })
    const link = document.createElement('a')

    link.href = URL.createObjectURL(blob)
    link.download = `Comparison ${data.spsCode}.pdf`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        <button type="button" style={primaryButtonStyle} onClick={download}>
          Download PDF
        </button>
        <button type="button" style={buttonStyle} onClick={onViewEstimate}>
          View Estimate
        </button>
      </div>

      {hasUnsaved && (
        <p style={noteStyle}>
          You have unsaved changes on the Technical Details or Participants
          tab. This comparison shows only what is saved.
        </p>
      )}

      {sections.map((section) => (
        <div key={section.title} style={cardStyle}>
          <h3 style={{ margin: '0 0 6px' }}>{section.title}</h3>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thStyle}>Item</th>
                <th style={thStyle}>Estimated</th>
                <th style={thStyle}>Actual</th>
              </tr>
            </thead>
            <tbody>
              {section.rows.map(([label, estimated, actual]) => (
                <tr key={label}>
                  <td style={tdLabelStyle}>{label}</td>
                  <td style={tdBoxStyle}>
                    <div style={greyBoxStyle}>{estimated || '—'}</div>
                  </td>
                  <td style={tdBoxStyle}>
                    <div style={greyBoxStyle}>{actual || '—'}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}
