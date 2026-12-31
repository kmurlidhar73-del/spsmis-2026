import { useCallback, useEffect, useState } from 'react'
import { api, errorText } from './weatherMasterShared'
import { WEATHER_API } from './weatherEntryShared'
import StationReadingTab from './StationReadingTab'
import StationOverviewTab from './StationOverviewTab'

// One Rain Gauge station of a program: a one-row header strip and two
// tabs, Reading and Overview (view only).

type StationHeader = {
  id: string
  stationId: string
  stationCode: string
  villageName: string
  farmerName: string
  latitude: number | null
  longitude: number | null
  programCode: string
}

const TABS = ['Reading', 'Overview'] as const

export default function StationEntry({
  stationId,
  programCode,
}: {
  stationId: string
  programCode: string
}) {
  const [station, setStation] = useState<StationHeader | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState(0)

  const load = useCallback(() => {
    api<StationHeader>(
      'GET',
      `${WEATHER_API}/rain-gauges/${stationId}?programCode=${encodeURIComponent(programCode)}`
    )
      .then((result) => {
        setStation(result)
        setError('')
      })
      .catch((failure) => setError(errorText(failure)))
  }, [stationId, programCode])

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

  if (!station) return <p className="wm-empty">Loading the station...</p>

  const items: [string, string][] = [
    ['Station Code', station.stationCode],
    ['Station ID', station.stationId],
    ['Village', station.villageName],
    ['Farmer', station.farmerName],
  ]

  if (station.latitude !== null) items.push(['Latitude', String(station.latitude)])
  if (station.longitude !== null) items.push(['Longitude', String(station.longitude)])

  return (
    <div>
      <dl className="we-strip" aria-label="Rain Gauge station">
        {items.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="we-tabs" role="tablist" aria-label="Station tabs">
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
        <StationReadingTab stationId={stationId} programCode={programCode} />
      )}
      {tab === 1 && (
        <StationOverviewTab stationId={stationId} programCode={programCode} />
      )}
    </div>
  )
}
