import { useCallback, useEffect, useState } from 'react'
import { api, errorText } from './weatherMasterShared'
import { WEATHER_API } from './weatherEntryShared'
import { BasicTab, QualityTab } from './WellDetailsTabs'
import WellIrrigationTab from './WellIrrigationTab'
import WellReadingsTab from './WellReadingsTab'
import WellOverviewTab from './WellOverviewTab'

// One well of a program: a header strip and the five tabs
//   A Basic Details   B Water Quality   C Irrigation   D Readings
//   E Overview (view only)

export type WellHeader = {
  id: string
  wellCode: string
  wellNumber: string
  villageName: string
  panchayatName: string
  ownership: string
  ownerName: string
  mainUse: string
  remarks: string
  programCode: string
}

export type WellDetails = {
  latitude: number | null
  longitude: number | null
  elevation: number | null
  depth: number | null
  diameter: number | null
  casingLength: number | null
  dugYear: number | null
  preMonsoon: number | null
  postMonsoon: number | null
  staticLevel: number | null
  inflowDirection: string
  inflowDepth: number | null
  pumpCapacity: number | null
  landIrrigated: number | null
  reDeepened: 'Y' | 'N' | null
  reDeepenedYear: number | null
  reDeepenedHow: string
  horizontalBore: 'Y' | 'N' | null
  horizontalBoreCount: number | null
  horizontalBoreLength: number | null
  temperature: number | null
  ph: number | null
  salinity: number | null
  tds: number | null
  ec: number | null
}

const TABS = [
  'A  Basic Details',
  'B  Water Quality',
  'C  Irrigation',
  'D  Readings',
  'E  Overview',
] as const

export default function WellEntry({
  wellId,
  programCode,
}: {
  wellId: string
  programCode: string
}) {
  const [well, setWell] = useState<WellHeader | null>(null)
  const [details, setDetails] = useState<WellDetails | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState(0)

  const query = `programCode=${encodeURIComponent(programCode)}`

  const load = useCallback(() => {
    api<{ well: WellHeader; details: WellDetails }>(
      'GET',
      `${WEATHER_API}/wells/${wellId}?${query}`
    )
      .then((result) => {
        setWell(result.well)
        setDetails(result.details)
        setError('')
      })
      .catch((failure) => setError(errorText(failure)))
  }, [wellId, query])

  useEffect(() => {
    load()
  }, [load])

  if (error) {
    return (
      <p role="alert" className="wm-error">
        {error}
      </p>
    )
  }

  if (!well || !details) return <p className="wm-empty">Loading the well...</p>

  const items: [string, string][] = [
    ['Well Number', well.wellNumber],
    ['Well ID', well.wellCode],
    ['Village', well.villageName],
    ['Panchayat', well.panchayatName || '-'],
    ['Ownership', well.ownership],
    ['Owner Name', well.ownerName],
    ['Main Use', well.mainUse],
    ['Remarks', well.remarks || '-'],
    ['Program', well.programCode],
  ]

  return (
    <div>
      <dl className="we-strip" aria-label="Well">
        {items.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="we-tabs" role="tablist" aria-label="Well tabs">
        {TABS.map((name, index) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === index}
            className={tab === index ? 'we-tab we-tab-on' : 'we-tab'}
            onClick={() => setTab(index)}
          >
            {name}
          </button>
        ))}
      </div>

      {tab === 0 && (
        <BasicTab
          wellId={wellId}
          programCode={programCode}
          details={details}
          onSaved={setDetails}
        />
      )}
      {tab === 1 && (
        <QualityTab
          wellId={wellId}
          programCode={programCode}
          details={details}
          onSaved={setDetails}
        />
      )}
      {tab === 2 && <WellIrrigationTab wellId={wellId} programCode={programCode} />}
      {tab === 3 && <WellReadingsTab wellId={wellId} programCode={programCode} />}
      {tab === 4 && <WellOverviewTab wellId={wellId} programCode={programCode} />}
    </div>
  )
}
