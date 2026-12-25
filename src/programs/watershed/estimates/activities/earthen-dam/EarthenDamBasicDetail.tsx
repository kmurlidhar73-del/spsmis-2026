import { useEffect, useState, useContext } from 'react'
import type { CSSProperties } from 'react'
import type { EarthenDamInputs } from './earthenDamInputs'
import EstimateHeading from '../../components/EstimateHeading'
import {
  SanctionContext,
  fundingRows,
  sanctionRows,
} from '../../components/SanctionContext'
import { labourRows } from '../../components/labourCost'
import { estimatedCostText, useSorTasks } from '../../components/useSorTasks'
import { calculateEarthenDam } from './earthenDamCalc'
import { buildEarthenDamAbstract } from './earthenDamAbstract'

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
  inputs: EarthenDamInputs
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

export default function EarthenDamBasicDetail({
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
  const result = calculateEarthenDam(inputs)
  const abstract = sorTasks
    ? buildEarthenDamAbstract(
        result.quantities,
        {
          core: inputs.coreYes !== '0',
          pitch: inputs.pitchYes !== '0',
          grass: inputs.grassYes !== '0',
          rockToe: inputs.rockToeYes === '1',
        },
        sorTasks,
        {
          clay: inputs.clayTaskId,
          lead: inputs.leadTaskId,
          stone: inputs.stoneTaskId,
        },
        ''
      )
    : null
  const grandTotal =
    result.missing.length === 0 && abstract?.totals
      ? abstract.totals.grandTotal
      : null

  const bookReady = result.stations.length >= 2 && result.missing.every((m) => !m.startsWith('Level book') && !m.startsWith('Bench mark'))
  const levelsReady = bookReady && inputs.freeboard.trim() !== ''
  const frlReady = levelsReady && inputs.flowDepth.trim() !== ''
  const dickensReady =
    inputs.catchmentHa.trim() !== '' && inputs.dickensC.trim() !== ''
  const weirReady = dickensReady && inputs.flowDepth.trim() !== ''
  const damReady = bookReady && levelsReady
  const slopesReady = inputs.usSlope.trim() !== '' && inputs.dsSlope.trim() !== ''
  const yesNo = (value: string, defaultYes = true) =>
    (defaultYes ? value !== '0' : value === '1') ? 'Yes' : 'No'
  const core = inputs.coreYes !== '0'
  const pitch = inputs.pitchYes !== '0'
  const grass = inputs.grassYes !== '0'
  const show = (ready: boolean, value: number) =>
    ready ? numberText(String(value)) : ''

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
    [
      "Peak discharge (Dicken's formula, Q = C x A^3/4) in cumec",
      show(dickensReady, result.hydraulic.peakDischarge),
    ],
    ['TBL (top bund level, RL of the first point) in (meter)', show(bookReady, result.levels.tbl)],
    ['Freeboard in (meter)', numberText(inputs.freeboard)],
    ['MFL = TBL - Freeboard in (meter)', show(levelsReady, result.levels.mfl)],
    ['Depth of flow over weir (h) in (meter)', numberText(inputs.flowDepth)],
    ['FRL = MFL - Depth of flow in (meter)', show(frlReady, result.levels.frl)],
    ['Settlement allowance (information only) in %', numberText(inputs.settlementPct)],
    ['Length of dam in (meter)', show(bookReady, result.design.damLength)],
    ['Height of dam (maximum) in (meter)', show(damReady, result.design.maxHeight)],
    ['Top width of dam, designed (0.4 x H + 1) in (meter)', show(damReady, result.design.topWidthDesigned)],
    ['Top width of dam, adopted in (meter)', numberText(inputs.topWidthAdopted)],
    ['Top width of dam, used in the estimate in (meter)', show(damReady, result.design.topWidth)],
    ['Upstream slope 1 :', numberText(inputs.usSlope)],
    ['Downstream slope 1 :', numberText(inputs.dsSlope)],
    ['Maximum base width of dam in (meter)', show(damReady && slopesReady, result.design.maxBaseWidth)],
    ['Depth of puddle trench in % of height of dam', numberText(String(result.design.trenchDepthPct))],
    ['Core wall provided', yesNo(inputs.coreYes)],
    ...(core
      ? ([['Core wall height up to', result.design.coreLevelName]] as [string, string][])
      : []),
    ['Stone pitching provided', yesNo(inputs.pitchYes)],
    ...(pitch
      ? ([['Stone pitching height up to', result.design.pitchLevelName]] as [string, string][])
      : []),
    ['Grass turfing provided', yesNo(inputs.grassYes)],
    ['Rock toe provided', yesNo(inputs.rockToeYes, false)],
    ["Width of exit weir, designed: W = Q / (1.84 x h^3/2) in (meter)", show(weirReady, result.hydraulic.weirWidthDesigned)],
    ['Width of exit weir, adopted in (meter)', numberText(inputs.exitWidthAdopted)],
    ['Width of exit weir, used in the estimate in (meter)', show(weirReady, result.hydraulic.weirWidth)],
    ['Length of exit weir in (meter)', numberText(inputs.exitLength)],
    ['Average depth of exit weir in (meter)', numberText(inputs.exitDepth)],
    ['Transportation distance of clay in KM', numberText(inputs.clayKm)],
    ['Extra lead of embankment in KM', numberText(inputs.leadKm)],
    ...(pitch
      ? ([['Transportation distance of stone in KM', numberText(inputs.stoneKm)]] as [string, string][])
      : []),
    ...(grass
      ? ([['Quantity of grass seed in Kg', numberText(inputs.seedKg)]] as [string, string][])
      : []),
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