import { useEffect, useState, useContext } from 'react'
import type { CSSProperties } from 'react'
import type { GabionInputs } from './gabionInputs'
import EstimateHeading from '../../components/EstimateHeading'
import {
  SanctionContext,
  fundingRows,
  sanctionRows,
} from '../../components/SanctionContext'
import { labourRows } from '../../components/labourCost'
import { estimatedCostText, useSorTasks } from '../../components/useSorTasks'
import { calculateGabion } from './gabionCalc'
import { buildGabionAbstract } from './gabionAbstract'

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
  inputs: GabionInputs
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

export default function GabionBasicDetail({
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

  // Estimated cost of the work = the Grand Total of the Abstract.
  const quantities = calculateGabion(inputs)
  const abstract = sorTasks
    ? buildGabionAbstract(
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

  const hydraulic = quantities.hydraulic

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
    ['Catchment area in ha', numberText(inputs.catchmentHa)],
    ["Dicken's coefficient (C)", numberText(inputs.dickensC)],
    ['Slope of the nala bed in %', numberText(inputs.nalaSlopePct)],
    [
      "Peak discharge (Dicken's formula, Q = C x A^3/4) in cumec",
      inputs.catchmentHa.trim() !== '' && inputs.dickensC.trim() !== ''
        ? numberText(String(hydraulic.peakDischarge))
        : '',
    ],
    [
      'Depth of flow over exit weir (hf) in (meter)',
      inputs.catchmentHa.trim() !== '' &&
      inputs.dickensC.trim() !== '' &&
      inputs.headLength.trim() !== ''
        ? numberText(String(hydraulic.depthOfFlow))
        : '',
    ],
    ['Length of Head Wall in (meter)', numberText(inputs.headLength)],
    ['Number of steps in Head Wall', numberText(inputs.headSteps, 0)],
    [
      'Boxes per meter in Head Wall',
      inputs.headSteps.trim() !== ''
        ? numberText(String(quantities.headBoxes), 0)
        : '',
    ],
    ['Length of Side Wall in (meter)', numberText(inputs.sideLength)],
    ['Length of Left Key Wall in (meter)', numberText(inputs.keyLengthLeft)],
    ['Length of Right Key Wall in (meter)', numberText(inputs.keyLengthRight)],
    ['Length of Apron in (meter)', numberText(inputs.apronLength)],
    ['Width of Apron in (meter)', numberText(inputs.apronWidth)],
    ['Depth of Foundation in (meter)', numberText(inputs.foundationDepth)],
    ['Length of Box in (meter)', numberText(inputs.boxLength)],
    ['Width of Box in (meter)', numberText(inputs.boxWidth)],
    ['Height of Box in (meter)', numberText(inputs.boxHeight)],
    ['Width of GI Wire Mesh in (meter)', numberText(inputs.meshWidth)],
    ['Gauge of GI Wire Mesh', numberText(inputs.meshGauge)],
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