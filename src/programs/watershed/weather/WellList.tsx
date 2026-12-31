import { useCallback, useEffect, useState } from 'react'
import { api, errorText, isoToDmy } from './weatherMasterShared'
import { WEATHER_API, show, useRole } from './weatherEntryShared'

// The wells of ONE program at ONE Location (its own list).
//   Add Well ... picks a free well made in the Well Master (Admin).
//   Deselect ... releases the well; nothing is deleted. The next program
//                that adds it sees all the earlier data.
// Click a Well Number to open the well (tabs A to E).

type WellRow = {
  id: string
  wellCode: string
  wellNumber: string
  villageName: string
  ownerName: string
  lastReadingDate: string | null
  waterLevel: number | null
  wlElevation: number | null
}

type FreeWell = {
  id: string
  wellCode: string
  wellNumber: string
  ownership: string
  ownerName: string
  villageName: string
}

export default function WellList({
  locationId,
  programCode,
  onOpen,
}: {
  locationId: string
  programCode: string
  onOpen: (wellId: string) => void
}) {
  const { canHold } = useRole()
  const [wells, setWells] = useState<WellRow[] | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState<WellRow | null>(null)

  const query = `locationId=${encodeURIComponent(locationId)}&programCode=${encodeURIComponent(programCode)}`

  const load = useCallback(() => {
    api<WellRow[]>('GET', `${WEATHER_API}/wells?${query}`)
      .then((rows) => {
        setWells(rows)
        setError('')
      })
      .catch((failure) => setError(errorText(failure)))
  }, [query])

  useEffect(() => {
    load()
  }, [load])

  async function deselect(well: WellRow) {
    setConfirming(null)
    setBusy(true)
    setMessage('')
    setError('')

    try {
      const result = await api<{ message: string }>(
        'POST',
        `${WEATHER_API}/wells/${well.id}/deselect`,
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
    <section className="wm-panel" aria-labelledby="well-list-heading">
      <div
        className="wm-panel-heading"
        style={{ display: 'flex', alignItems: 'center', gap: '12px' }}
      >
        <h2 id="well-list-heading" style={{ margin: 0, fontSize: '20px', flex: 1 }}>
          Wells
        </h2>
        {canHold && (
          <button type="button" className="wm-button" onClick={() => setAdding(true)}>
            + Add Well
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
        {wells === null && !error ? (
          <p className="wm-empty">Loading Wells...</p>
        ) : wells !== null && wells.length === 0 ? (
          <p className="wm-empty">
            No well in your list yet.
            {canHold ? ' Press Add Well to pick one made in the Well Master.' : ''}
          </p>
        ) : (
          wells !== null && (
            <table>
              <thead>
                <tr>
                  <th scope="col">Well ID</th>
                  <th scope="col">Well Number</th>
                  <th scope="col">Village</th>
                  <th scope="col">Owner Name</th>
                  <th scope="col">Last Reading</th>
                  <th scope="col">Water Lvl (m)</th>
                  <th scope="col">WL-elevation (m)</th>
                  {canHold && <th scope="col">Deselect</th>}
                </tr>
              </thead>
              <tbody>
                {wells.map((well) => (
                  <tr key={well.id}>
                    <td>{well.wellCode}</td>
                    <td>
                      <button
                        type="button"
                        className="wm-record-button"
                        onClick={() => onOpen(well.id)}
                      >
                        {well.wellNumber}
                      </button>
                    </td>
                    <td>{well.villageName}</td>
                    <td>{well.ownerName}</td>
                    <td>{well.lastReadingDate ? isoToDmy(well.lastReadingDate) : '-'}</td>
                    <td>{show(well.waterLevel)}</td>
                    <td>{show(well.wlElevation)}</td>
                    {canHold && (
                      <td>
                        <button
                          type="button"
                          className="wm-small-button we-danger"
                          disabled={busy}
                          onClick={() => setConfirming(well)}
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
        <div
          className="wm-overlay"
          role="alertdialog"
          aria-modal="true"
          aria-label="Deselect well"
          onClick={() => setConfirming(null)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setConfirming(null)
          }}
        >
          <div
            className="wm-dialog we-alert"
            style={{ maxWidth: '460px' }}
            onClick={(event) => event.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 8px', color: '#9B1C1C' }}>
              Deselect Well {confirming.wellNumber}?
            </h3>
            <p style={{ margin: '0 0 16px' }}>
              The well leaves your list. Nothing is deleted: all its data stays
              saved, and the next program that adds this well will see it.
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="wm-small-button"
                autoFocus
                onClick={() => setConfirming(null)}
              >
                No, keep it
              </button>
              <button
                type="button"
                className="wm-small-button we-danger-solid"
                onClick={() => void deselect(confirming)}
              >
                Yes, Deselect
              </button>
            </div>
          </div>
        </div>
      )}

      {adding && (
        <AddWellWindow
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

function AddWellWindow({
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
  const [free, setFree] = useState<FreeWell[] | null>(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    let cancelled = false

    api<FreeWell[]>('GET', `${WEATHER_API}/wells/free?${query}`)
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

  async function add(well: FreeWell) {
    setError('')

    try {
      const result = await api<{ message: string }>('POST', `${WEATHER_API}/wells/hold`, {
        locationId,
        programCode,
        wellId: well.id,
      })

      onAdded(`${well.wellNumber}: ${result.message}`)
    } catch (failure) {
      setError(errorText(failure))
    }
  }

  const text = search.trim().toLowerCase()
  const shown = (free ?? []).filter(
    (well) =>
      text === '' ||
      well.wellNumber.toLowerCase().includes(text) ||
      well.villageName.toLowerCase().includes(text) ||
      well.ownerName.toLowerCase().includes(text)
  )

  return (
    <div
      className="wm-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Add Well"
      onClick={onClose}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      <div className="wm-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="wm-dialog-head">
          <strong>Add Well: free wells of this Location</strong>
          <button type="button" className="wm-small-button" onClick={onClose}>
            Close
          </button>
        </div>

        <input
          type="search"
          autoFocus
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search Well Number, Village or Owner"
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
                ? 'No free well. The Watershed Program Admin makes wells in the Well Master; a well held by another program is not shown.'
                : 'No well matches your search.'}
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th scope="col">Well ID</th>
                  <th scope="col">Well Number</th>
                  <th scope="col">Village</th>
                  <th scope="col">Ownership</th>
                  <th scope="col">Owner Name</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((well) => (
                  <tr
                    key={well.id}
                    className="wm-click-row"
                    tabIndex={0}
                    onClick={() => void add(well)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void add(well)
                    }}
                  >
                    <td>{well.wellCode}</td>
                    <td>
                      <strong>{well.wellNumber}</strong>
                    </td>
                    <td>{well.villageName}</td>
                    <td>{well.ownership}</td>
                    <td>{well.ownerName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <p className="wm-note" style={{ margin: 0 }}>
          Click a well to add it to your list.
        </p>
      </div>
    </div>
  )
}
