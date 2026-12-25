import { useEffect, useState, useContext } from 'react'
import type { CSSProperties } from 'react'
import type { FarmPondInputs } from './farmPondInputs'
import EstimateHeading from '../../components/EstimateHeading'
import {
  SanctionContext,
  fundingRows,
  sanctionRows,
} from '../../components/SanctionContext'
import { labourRows } from '../../components/labourCost'
import { estimatedCostText, useSorTasks } from '../../components/useSorTasks'
import { CATCHMENT_WARNING_HA, calculateFarmPond } from './farmPondCalc'
import { buildFarmPondAbstract } from './farmPondAbstract'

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
  inputs: FarmPondInputs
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

export default function FarmPondBasicDetail({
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
  const quantities = calculateFarmPond(inputs)
  const abstract = sorTasks
    ? buildFarmPondAbstract(
        quantities.quantities,
        sorTasks,
        inputs.transportTaskId,
        inputs.soilTransportTaskId,
        ''
      )
    : null
  const grandTotal =
    quantities.missing.length === 0 && abstract?.totals
      ? abstract.totals.grandTotal
      : null

  const hydraulic = quantities.hydraulic
  const weirReady =
    inputs.catchmentHa.trim() !== '' &&
    inputs.dickensC.trim() !== '' &&
    inputs.flowHeight.trim() !== ''
  const catchment = Number(inputs.catchmentHa)
  const catchmentWarning =
    Number.isFinite(catchment) && catchment > CATCHMENT_WARNING_HA
  const shapeReady =
    inputs.topLength.trim() !== '' &&
    inputs.topWidth.trim() !== '' &&
    inputs.depth.trim() !== '' &&
    inputs.sideSlope.trim() !== ''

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
    ['Top Length of Farm Pond in (meter)', numberText(inputs.topLength)],
    ['Top Width of Farm Pond in (meter)', numberText(inputs.topWidth)],
    ['Depth of Farm Pond in (meter)', numberText(inputs.depth)],
    ['Side Slope (V:H) 1 :', numberText(inputs.sideSlope)],
    [
      'Bottom Length of Farm Pond in (meter)',
      shapeReady ? numberText(String(quantities.bottomLength)) : '',
    ],
    [
      'Bottom Width of Farm Pond in (meter)',
      shapeReady ? numberText(String(quantities.bottomWidth)) : '',
    ],
    ['Catchment area of Farm Pond in ha', numberText(inputs.catchmentHa)],
    ...(catchmentWarning
      ? ([
          [
            'Note',
            `Catchment area is more than ${CATCHMENT_WARNING_HA} ha. Please check the site: a dugout farm pond is meant for a small catchment.`,
          ],
        ] as [string, string][])
      : []),
    ["Dicken's coefficient (C)", numberText(inputs.dickensC)],
    [
      "Peak discharge (Dicken's formula, Q = C x A^3/4) in cumec",
      inputs.catchmentHa.trim() !== '' && inputs.dickensC.trim() !== ''
        ? numberText(String(hydraulic.peakDischarge))
        : '',
    ],
    ['Height of flow over weir (h) in (meter)', numberText(inputs.flowHeight)],
    [
      'Length of weir, L = Q / (1.84 x h^3/2) in (meter)',
      weirReady ? numberText(String(hydraulic.weirLength)) : '',
    ],
    [
      'Length of Outlet (weir length rounded up to 0.50) in (meter)',
      weirReady ? numberText(String(hydraulic.outletLength)) : '',
    ],
    ['Length of Inlet in (meter)', numberText(inputs.inletLength)],
    ['Width of Inlet in (meter)', numberText(inputs.inletWidth)],
    ['Depth of Inlet in (meter)', numberText(inputs.inletDepth)],
    ['Width of Outlet in (meter)', numberText(inputs.outletWidth)],
    ['Depth of Outlet in (meter)', numberText(inputs.outletDepth)],
    [
      'Transportation distance of stone in KM',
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