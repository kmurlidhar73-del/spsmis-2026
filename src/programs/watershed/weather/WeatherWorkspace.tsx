import { useEffect, useState } from 'react'
import PageHeader from '../common/PageHeader'
import { MUTED } from '../structures/components/structureStyles'
import {
  MASTER_API,
  api,
  errorText,
  weatherMasterCss,
} from './weatherMasterShared'
import { weatherEntryCss } from './weatherEntryShared'
import WellList from './WellList'
import WellEntry from './WellEntry'

// Weather Entry (Location level, one program at a time).
//
// Wells: the program team's own list (Add Well / Deselect). Click a Well
// Number to open the well with its tabs A to E.
// Two tabs at the top: Well Reading and Rain Gauge Entry.
// Rain Gauge stations: the entry screens come in the next update. Until
// then the stations of the Location (from the Rain Gauge Master) are
// shown, read only.

type StationRow = {
  id: string
  stationId: string
  stationCode: string
  villageName: string
  farmerName: string
  heldBy: string | null
}

export default function WeatherWorkspace({
  locationId,
  locationName,
  programCode = 'WS',
  onClose,
}: {
  locationId: string
  locationName: string
  // The program whose workspace opened this page (WS = Watershed).
  programCode?: string
  onClose: () => void
}) {
  const [openWell, setOpenWell] = useState('')
  const [tab, setTab] = useState<'well' | 'rain'>('well')
  const [stations, setStations] = useState<StationRow[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    api<StationRow[]>(
      'GET',
      `${MASTER_API}/rain-gauges?locationId=${encodeURIComponent(locationId)}`
    )
      .then((rows) => {
        if (!cancelled) setStations(rows)
      })
      .catch((failure) => {
        if (!cancelled) setError(errorText(failure))
      })

    return () => {
      cancelled = true
    }
  }, [locationId])

  const inWell = openWell !== ''

  return (
    <div
      className="weather-master"
      style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
    >
      <style>{weatherMasterCss}</style>
      <style>{weatherEntryCss}</style>

      <PageHeader
        trail={
          inWell
            ? ['Watershed', 'Weather Entry', 'Well']
            : ['Watershed', 'Weather Entry']
        }
        title={inWell ? 'Weather Entry: Well' : 'Weather Entry'}
        locationName={locationName}
        onBack={inWell ? () => setOpenWell('') : onClose}
      />

      {inWell ? (
        <WellEntry wellId={openWell} programCode={programCode} />
      ) : (
        <>
          <div className="we-tabs" role="tablist" aria-label="Weather Entry">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'well'}
              className={tab === 'well' ? 'we-tab we-tab-on' : 'we-tab'}
              onClick={() => setTab('well')}
            >
              Well Entry
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'rain'}
              className={tab === 'rain' ? 'we-tab we-tab-on' : 'we-tab'}
              onClick={() => setTab('rain')}
            >
              Rain Gauge Entry
            </button>
          </div>

          {tab === 'well' ? (
            <>
              <p style={{ margin: 0, color: MUTED }}>
                Your list holds the wells you work with. Press Add Well to pick
                a well made in the Well Master (Admin &gt; Watershed &gt;
                Masters). Deselect releases a well without deleting anything.
              </p>

              <WellList
                locationId={locationId}
                programCode={programCode}
                onOpen={setOpenWell}
              />
            </>
          ) : (
            <section aria-label="Rain gauge stations of this Location">
              <p style={{ margin: '0 0 8px', color: MUTED }}>
                Rain Gauge entry screens (Add Station, Reading, Overview) come
                in the next update. The stations of this Location are shown
                below.
              </p>
              {error && <p role="alert">{error}</p>}
              <SimpleTable
                loading={stations === null && !error}
                empty="No Rain Gauge station has been created for this Location yet."
                head={['Station ID', 'Station Code', 'Village', 'Farmer', 'Held by']}
                rows={(stations ?? []).map((station) => [
                  station.stationId,
                  station.stationCode,
                  station.villageName,
                  station.farmerName,
                  station.heldBy ?? 'Free',
                ])}
              />
            </section>
          )}
        </>
      )}
    </div>
  )
}

function SimpleTable({
  head,
  rows,
  loading,
  empty,
}: {
  head: string[]
  rows: string[][]
  loading: boolean
  empty: string
}) {
  if (loading) return <p style={{ margin: 0, color: MUTED }}>Loading...</p>
  if (rows.length === 0) return <p style={{ margin: 0, color: MUTED }}>{empty}</p>

  const cell = {
    padding: '9px 12px',
    border: '1px solid #B8D3C2',
    textAlign: 'left' as const,
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', background: '#FFFFFF' }}>
        <thead>
          <tr>
            {head.map((title) => (
              <th key={title} scope="col" style={{ ...cell, background: '#E8F2EB' }}>
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((value, index) => (
                <td key={index} style={cell}>
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
