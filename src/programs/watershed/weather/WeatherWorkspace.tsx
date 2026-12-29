import { useEffect, useState } from 'react'
import PageHeader from '../common/PageHeader'
import { MUTED } from '../structures/components/structureStyles'
import { MASTER_API, api, errorText } from './weatherMasterShared'

// Weather Entry (Location level).
//
// The Well Master and the Rain Gauge Master are ready (Admin > Watershed >
// Masters). The entry screens of the program teams (Add Well / Deselect,
// the well tabs, the rain gauge Reading and Overview) come in the next
// updates. Until then this page shows what the Masters hold for the
// Location, read only.

type WellRow = {
  id: string
  wellCode: string
  wellNumber: string
  villageName: string
  ownerName: string
  heldBy: string | null
}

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
  onClose,
}: {
  locationId: string
  locationName: string
  onClose: () => void
}) {
  const [wells, setWells] = useState<WellRow[] | null>(null)
  const [stations, setStations] = useState<StationRow[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const query = `locationId=${encodeURIComponent(locationId)}`

    Promise.all([
      api<WellRow[]>('GET', `${MASTER_API}/wells?${query}`),
      api<StationRow[]>('GET', `${MASTER_API}/rain-gauges?${query}`),
    ])
      .then(([wellRows, stationRows]) => {
        if (cancelled) return
        setWells(wellRows)
        setStations(stationRows)
      })
      .catch((failure) => {
        if (!cancelled) setError(errorText(failure))
      })

    return () => {
      cancelled = true
    }
  }, [locationId])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <PageHeader
        trail={['Watershed', 'Weather Entry']}
        title="Weather Entry"
        locationName={locationName}
        onBack={onClose}
      />

      <p style={{ margin: 0, color: MUTED }}>
        Wells and Rain Gauge stations of this Location come from the Well
        Master and the Rain Gauge Master (Admin &gt; Watershed &gt; Masters).
        The entry screens for the program teams are coming in the next
        updates.
      </p>

      {error && <p role="alert">{error}</p>}

      <section aria-label="Wells of this Location">
        <h3 style={{ margin: '0 0 8px' }}>Wells</h3>
        <SimpleTable
          loading={wells === null && !error}
          empty="No Well has been created for this Location yet."
          head={['Well ID', 'Well Number', 'Village', 'Owner Name', 'Held by']}
          rows={(wells ?? []).map((well) => [
            well.wellCode,
            well.wellNumber,
            well.villageName,
            well.ownerName,
            well.heldBy ?? 'Free',
          ])}
        />
      </section>

      <section aria-label="Rain gauge stations of this Location">
        <h3 style={{ margin: '0 0 8px' }}>Rain Gauge Stations</h3>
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
