import { useEffect, useState, useContext } from 'react'
import type { CSSProperties } from 'react'
import type { ContourBundInputs } from './contourBundInputs'
import EstimateHeading from '../../components/EstimateHeading'
import {
  SanctionContext,
  fundingRows,
  sanctionRows,
} from '../../components/SanctionContext'
import { labourRows } from '../../components/labourCost'
import { round2 } from '../../components/rounding'
import { estimatedCostText, useSorTasks } from '../../components/useSorTasks'
import { calculateContourBund } from './contourBundCalc'
import { buildContourBundAbstract } from './contourBundAbstract'

// Basic Detail: generated from the Input Sheet. Nothing is typed here.

type Village = { id: string; name: string; panchayatId: string }

type Panchayat = {
  id: string
  name: string
  blockName: string
}

type LandRecord = { id: string; landOwner: string; khasraNo: string | null }

type Funder = { id: string; name: string }

type Lists = {
  villages: Village[]
  panchayats: Panchayat[]
  landRecords: LandRecord[]
  funders: Funder[]
}

type Props = {
  inputs: ContourBundInputs
  locationId: string
  locationName: string
  estimateNumber: string
  villageName: string
  districtName: string
}

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(body?.message || 'Request failed. Please try again.')
  }

  if (body === null) {
    throw new Error('The server returned an invalid response.')
  }

  return body as T
}

// A typed number shown cleanly (empty stays empty).
function numberText(value: string, digits = 3): string {
  if (value.trim() === '') return ''

  const number = Number(value)

  if (!Number.isFinite(number)) return ''

  return String(Number(number.toFixed(digits)))
}

export default function ContourBundBasicDetail({
  inputs,
  locationId,
  estimateNumber,
  villageName,
  districtName,
}: Props) {
  const [lists, setLists] = useState<Lists | null>(null)
  const [error, setError] = useState('')
  const sanction = useContext(SanctionContext)
  const sorTasks = useSorTasks(inputs.sorId)

  useEffect(() => {
    const controller = new AbortController()
    const location = encodeURIComponent(locationId)

    const get = <T,>(url: string) =>
      fetch(url, { signal: controller.signal }).then((response) =>
        readResponse<T>(response)
      )

    Promise.all([
      get<Village[]>(`/api/locations/${location}/villages`),
      get<Panchayat[]>(`/api/locations/${location}/panchayats`),
      get<LandRecord[]>(`/api/watershed/land-records?locationId=${location}`),
      get<Funder[]>('/api/funders'),
    ])
      .then(([villages, panchayats, landRecords, funders]) => {
        if (controller.signal.aborted) return

        setLists({ villages, panchayats, landRecords, funders })
      })
      .catch((loadError) => {
        if (controller.signal.aborted) return

        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load the Basic Detail.'
        )
      })

    return () => controller.abort()
  }, [locationId])

  if (error) {
    return (
      <p role="alert" style={errorBoxStyle}>
        {error}
      </p>
    )
  }

  if (!lists) return <p role="status">Loading Basic Detail…</p>

  const village = lists.villages.find((item) => item.id === inputs.villageId)
  const panchayat = village
    ? lists.panchayats.find((item) => item.id === village.panchayatId)
    : undefined
  const land = lists.landRecords.find((item) => item.id === inputs.landRecordId)
  const funder = lists.funders.find((item) => item.id === inputs.funderId)

  const top = Number(inputs.topWidth)
  const us = Number(inputs.usSlope)
  const ds = Number(inputs.dsSlope)
  const height = Number(inputs.height)
  const bottomReady =
    inputs.topWidth.trim() !== '' &&
    inputs.usSlope.trim() !== '' &&
    inputs.dsSlope.trim() !== '' &&
    inputs.height.trim() !== '' &&
    [top, us, ds, height].every(Number.isFinite)
  const bottomWidth = bottomReady
    ? String(round2(top + (us + ds) * height))
    : ''

  // Estimated cost of the work = the Grand Total of the Abstract.
  const quantities = calculateContourBund(inputs)
  const abstract = sorTasks
    ? buildContourBundAbstract(
        quantities.quantities,
        sorTasks,
        inputs.transportTaskId,
        ''
      )
    : null
  const grandTotal =
    quantities.missing.length === 0 && abstract?.totals
      ? abstract.totals.grandTotal
      : null

  const rows: [string, string][] = [
    ['Name of Project', inputs.projectName],
    ['Name of Work', inputs.workName],
    ...sanctionRows(sanction),
    ['Name of the Farmer', land?.landOwner ?? ''],
    ['Survey Number', land?.khasraNo ?? ''],
    ['Name of Village', village?.name ?? ''],
    ['Name of Panchayat', panchayat?.name ?? ''],
    ['Name of Block', panchayat?.blockName ?? ''],
    ['Funding Agency', funder?.name ?? ''],
    ['Estimated Cost of the Work (₹)', estimatedCostText(grandTotal)],
    ...fundingRows(sanction),
    ...labourRows(inputs, grandTotal),
    [
      'Total Length of Earthen Contour bund in (meter)',
      numberText(inputs.totalLength),
    ],
    ['Height of Earthen Contour bund in (meter)', numberText(inputs.height)],
    [
      'Top Width of Earthen Contour bund in (meter)',
      numberText(inputs.topWidth),
    ],
    [
      'Bottom Width of Earthen Contour bund in (meter)',
      numberText(bottomWidth),
    ],
    [
      'Upstream side slope of Earthen Contour bund (V:H), 1 :',
      numberText(inputs.usSlope),
    ],
    [
      'Downstream side slope of Earthen Contour bund (V:H), 1 :',
      numberText(inputs.dsSlope),
    ],
    ['Total Area of the plot in ha', numberText(inputs.areaHa)],
    ['Average slope of field (%)', numberText(inputs.averageSlopePct)],
    ['Number of Stone outlet', numberText(inputs.outletNumber, 0)],
    ['Length of Outlet in meter', numberText(inputs.outletLength)],
    ['Top Width of Outlet in meter', numberText(inputs.outletTopWidth)],
    ['Bottom Width of Outlet in meter', numberText(inputs.outletBottomWidth)],
    ['Height of Outlet in meter', numberText(inputs.outletHeight)],
    ['Number of Stone Exit', numberText(inputs.outletNumber, 0)],
    [
      'Distance of Transportation of loose stone in KM',
      numberText(inputs.leadKm),
    ],
    ['Latitude (Degree)', numberText(inputs.latitude, 6)],
    ['Longitude (Degree)', numberText(inputs.longitude, 6)],
  ]

  return (
    <div>
      <EstimateHeading
        projectName={inputs.projectName}
        tabTitle="Basic Detail"
        workName={inputs.workName}
        estimateNumber={estimateNumber}
        villageName={villageName}
        districtName={districtName}
      />

      <div style={tableWrapStyle}>
        <table style={tableStyle}>
          <tbody>
            {rows.map(([label, value], index) => (
              <tr key={label}>
                <td style={srStyle}>{index + 1}</td>
                <td style={labelStyle}>{label}</td>
                <td style={valueStyle}>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const errorBoxStyle: CSSProperties = {
  padding: '12px 14px',
  background: '#FDECEA',
  border: '1px solid #E5A5A0',
  borderRadius: '8px',
  color: '#8A1C14',
}

const tableWrapStyle: CSSProperties = {
  overflowX: 'auto',
  background: '#FFFFFF',
  border: '1px solid #B8C4BE',
}

const tableStyle: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '14px',
}

const cellBase: CSSProperties = {
  padding: '8px 10px',
  borderBottom: '1px solid #E3E8E5',
  borderRight: '1px solid #E3E8E5',
  verticalAlign: 'top',
}

const srStyle: CSSProperties = { ...cellBase, width: '48px' }

const labelStyle: CSSProperties = {
  ...cellBase,
  background: '#F3F6F4',
  fontWeight: 600,
  width: '55%',
}

const valueStyle: CSSProperties = { ...cellBase, fontWeight: 600 }