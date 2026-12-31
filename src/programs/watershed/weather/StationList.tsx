import { useCallback, useEffect, useState } from 'react'
import { api, errorText, isoToDmy } from './weatherMasterShared'
import { DeselectDialog, WEATHER_API, show, useRole } from './weatherEntryShared'

// The Rain Gauge stations of ONE program at ONE Location (its own list).
//   Add Station ... picks a free station made in the Rain Gauge Master.
//   Deselect ...... releases the station; nothing is deleted. The next
//                   program that adds it sees all the earlier readings.
// Click a Station Code to open the station (Reading and Overview).

type StationRow = {
  id: string
  stationId: string
  stationCode: string
  villageName: string
  farmerName: string
  lastReadingDate: string | null
  lastRain: number | null
}

type FreeStation = {
  id: string
  stationId: string
  stationCode: string
  villageName: string
  farmerName: string
}

export default function StationList({
  locationId,
  programCode,
  onOpen,
}: {
  locationId: string
  programCode: string
  onOpen: (stationId: string) => void
}) {
  const { canHold } = useRole()
  const [stations, setStations] = useState<StationRow[] | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState<StationRow | null>(null)

  const query = `locationId=${encodeURIComponent(locationId)}&programCode=${encodeURIComponent(programCode)}`

  const load = useCallback(() => {
    api<StationRow[]>('GET', `${WEATHER_API}/rain-gauges?${query}`)
      .then((rows) => {
        setStations(rows)
        setError('')
      })
      .catch((failure) => setError(errorText(failure)))
  }, [query])

  useEffect(() => {
    load()
  }, [load])

  async function deselect(station: StationRow) {
    setConfirming(null)
    setBusy(true)
    setMessage('')
    setError('')

    try {
      const result = await api<{ message: string }>(
        'POST',
        `${WEATHER_API}/rain-gauges/${station.id}/deselect`,
        { programCode }
      )

      setMessage(result.message)
      load()
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="wm-panel" aria-labelledby="station-list-heading">
      <div
        className="wm-panel-heading"
        style={{ display: 'flex', alignItems: 'center', gap: '12px' }}
      >
        <h2 id="station-list-heading" style={{ margin: 0, fontSize: '20px', flex: 1 }}>
          Rain Gauge Stations
        </h2>
        {canHold && (
          <button type="button" className="wm-button" onClick={() => setAdding(true)}>
            + Add Station
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="wm-error" style={{ padding: '0 20px' }}>
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="wm-success" style={{ padding: '0 20px' }}>
          {message}
        </p>
      )}

      <div className="we-table-wrap">
        {stations === null && !error ? (
          <p className="wm-empty">Loading Stations...</p>
        ) : stations !== null && stations.length === 0 ? (
          <p className="wm-empty">
            No station in your list yet.
            {canHold
              ? ' Press Add Station to pick one made in the Rain Gauge Master.'
              : ''}
          </p>
        ) : (
          stations !== null && (
            <table>
              <thead>
                <tr>
                  <th scope="col">Station ID</th>
                  <th scope="col">Station Code</th>
                  <th scope="col">Village</th>
                  <th scope="col">Farmer</th>
                  <th scope="col">Last Reading</th>
                  <th scope="col">Last Rain (mm)</th>
                  {canHold && <th scope="col">Deselect</th>}
                </tr>
              </thead>
              <tbody>
                {stations.map((station) => (
                  <tr key={station.id}>
                    <td>{station.stationId}</td>
                    <td>
                      <button
                        type="button"
                        className="wm-record-button"
                        onClick={() => onOpen(station.id)}
                      >
                        {station.stationCode}
                      </button>
                    </td>
                    <td>{station.villageName}</td>
                    <td>{station.farmerName}</td>
                    <td>
                      {station.lastReadingDate ? isoToDmy(station.lastReadingDate) : '-'}
                    </td>
                    <td>{show(station.lastRain)}</td>
                    {canHold && (
                      <td>
                        <button
                          type="button"
                          className="wm-small-button we-danger"
                          disabled={busy}
                          onClick={() => setConfirming(station)}
                        >
                          Deselect
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}
      </div>

      {confirming && (
        <DeselectDialog
          title={`Deselect Station ${confirming.stationCode}?`}
          text="The station leaves your list. Nothing is deleted: all its readings stay saved, and the next program that adds this station will see them."
          onNo={() => setConfirming(null)}
          onYes={() => void deselect(confirming)}
        />
      )}

      {adding && (
        <AddStationWindow
          query={query}
          locationId={locationId}
          programCode={programCode}
          onClose={() => setAdding(false)}
          onAdded={(text) => {
            setAdding(false)
            setMessage(text)
            load()
          }}
        />
      )}
    </section>
  )
}

function AddStationWindow({
  query,
  locationId,
  programCode,
  onClose,
  onAdded,
}: {
  query: string
  locationId: string
  programCode: string
  onClose: () => void
  onAdded: (message: string) => void
}) {
  const [free, setFree] = useState<FreeStation[] | null>(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    let cancelled = false

    api<FreeStation[]>('GET', `${WEATHER_API}/rain-gauges/free?${query}`)
      .then((rows) => {
        if (!cancelled) setFree(rows)
      })
      .catch((failure) => {
        if (!cancelled) setError(errorText(failure))
      })

    return () => {
      cancelled = true
    }
  }, [query])

  async function add(station: FreeStation) {
    setError('')

    try {
      const result = await api<{ message: string }>(
        'POST',
        `${WEATHER_API}/rain-gauges/hold`,
        { locationId, programCode, stationId: station.id }
      )

      onAdded(`${station.stationCode}: ${result.message}`)
    } catch (failure) {
      setError(errorText(failure))
    }
  }

  const text = search.trim().toLowerCase()
  const shown = (free ?? []).filter(
    (station) =>
      text === '' ||
      station.stationCode.toLowerCase().includes(text) ||
      station.villageName.toLowerCase().includes(text) ||
      station.farmerName.toLowerCase().includes(text)
  )

  return (
    <div
      className="wm-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Add Station"
      onClick={onClose}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      <div className="wm-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="wm-dialog-head">
          <strong>Add Station: free stations of this Location</strong>
          <button type="button" className="wm-small-button" onClick={onClose}>
            Close
          </button>
        </div>

        <input
          type="search"
          autoFocus
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search Station Code, Village or Farmer"
        />

        {error && (
          <p role="alert" className="wm-error" style={{ margin: 0 }}>
            {error}
          </p>
        )}

        <div className="wm-dialog-results">
          {free === null && !error ? (
            <p className="wm-dialog-note">Loading...</p>
          ) : shown.length === 0 ? (
            <p className="wm-dialog-note">
              {free && free.length === 0
                ? 'No free station. The Watershed Program Admin makes stations in the Rain Gauge Master; a station held by another program is not shown.'
                : 'No station matches your search.'}
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th scope="col">Station ID</th>
                  <th scope="col">Station Code</th>
                  <th scope="col">Village</th>
                  <th scope="col">Farmer</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((station) => (
                  <tr
                    key={station.id}
                    className="wm-click-row"
                    tabIndex={0}
                    onClick={() => void add(station)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void add(station)
                    }}
                  >
                    <td>{station.stationId}</td>
                    <td>
                      <strong>{station.stationCode}</strong>
                    </td>
                    <td>{station.villageName}</td>
                    <td>{station.farmerName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <p className="wm-note" style={{ margin: 0 }}>
          Click a station to add it to your list.
        </p>
      </div>
    </div>
  )
}
