import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { deleteRecord } from '../../../masters/common/deleteRecord'
import {
  MASTER_API,
  PersonPicker,
  RowActions,
  api,
  dmyToIso,
  errorText,
  isoToDmy,
  typedDate,
  weatherMasterCss,
} from '../weather/weatherMasterShared'
import type {
  LocationOption,
  VillageOption,
} from '../weather/weatherMasterShared'

// Rain Gauge Master (Watershed Program Admin). One row per station of a
// Location. The program teams add stations from this list in Weather Entry.

type Station = {
  id: string
  stationId: string
  locationId: string
  locationName: string
  villageId: string
  villageName: string
  panchayatName: string
  stationCode: string
  farmerMemberId: string
  farmerName: string
  latitude: string | null
  longitude: string | null
  elevationM: string | null
  installedOn: string | null
  remarks: string
  heldBy: string | null
}

type Form = {
  locationId: string
  villageId: string
  stationCode: string
  farmerMemberId: string
  farmerName: string
  latitude: string
  longitude: string
  elevationM: string
  installedOn: string
  remarks: string
}

const emptyForm: Form = {
  locationId: '',
  villageId: '',
  stationCode: '',
  farmerMemberId: '',
  farmerName: '',
  latitude: '',
  longitude: '',
  elevationM: '',
  installedOn: '',
  remarks: '',
}

// '' is allowed (the box is optional); a wrong number gives null.
function numberOrBlank(text: string, min: number, max: number): number | '' | null {
  const clean = text.trim()

  if (clean === '') return ''

  const value = Number(clean)

  return Number.isFinite(value) && value >= min && value <= max ? value : null
}

export default function RainGaugeMasterPage() {
  const [locations, setLocations] = useState<LocationOption[]>([])
  const [stations, setStations] = useState<Station[]>([])
  const [villages, setVillages] = useState<VillageOption[]>([])
  const [form, setForm] = useState<Form>(emptyForm)
  const [editing, setEditing] = useState<Station | null>(null)
  const [searchText, setSearchText] = useState('')
  const [searchLocation, setSearchLocation] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const busy = loading || saving || Boolean(loadError)

  useEffect(() => {
    let cancelled = false

    Promise.all([
      api<LocationOption[]>('GET', `${MASTER_API}/locations`),
      api<Station[]>('GET', `${MASTER_API}/rain-gauges`),
    ])
      .then(([locationRows, stationRows]) => {
        if (cancelled) return
        setLocations(locationRows)
        setStations(stationRows)
      })
      .catch((failure) => {
        if (!cancelled) setLoadError(errorText(failure))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!form.locationId) {
      setVillages([])
      return
    }

    let cancelled = false

    api<VillageOption[]>(
      'GET',
      `${MASTER_API}/villages?locationId=${encodeURIComponent(form.locationId)}`
    )
      .then((rows) => {
        if (!cancelled) setVillages(rows)
      })
      .catch((failure) => {
        if (!cancelled) setError(errorText(failure))
      })

    return () => {
      cancelled = true
    }
  }, [form.locationId])

  const panchayat =
    villages.find((village) => village.id === form.villageId)?.panchayatName ?? ''

  const visibleStations = stations
    .filter((station) => !searchLocation || station.locationId === searchLocation)
    .filter((station) => {
      const needle = searchText.trim().toLowerCase()

      return (
        needle === '' ||
        station.stationCode.toLowerCase().includes(needle) ||
        station.farmerName.toLowerCase().includes(needle)
      )
    })
    .sort(
      (a, b) =>
        a.locationName.localeCompare(b.locationName) ||
        a.villageName.localeCompare(b.villageName) ||
        a.stationCode.localeCompare(b.stationCode, undefined, { numeric: true })
    )

  function change(patch: Partial<Form>) {
    setForm((current) => ({ ...current, ...patch }))
  }

  function clearForm() {
    setEditing(null)
    setForm(emptyForm)
    setError('')
    setMessage('')
  }

  function edit(station: Station) {
    if (busy) return

    setEditing(station)
    setForm({
      locationId: station.locationId,
      villageId: station.villageId,
      stationCode: station.stationCode,
      farmerMemberId: station.farmerMemberId,
      farmerName: station.farmerName,
      latitude: station.latitude ?? '',
      longitude: station.longitude ?? '',
      elevationM: station.elevationM ?? '',
      installedOn: isoToDmy(station.installedOn),
      remarks: station.remarks,
    })
    setError('')
    setMessage('')
  }

  function chooseLocation(locationId: string) {
    // A Village and a Participant belong to one Location.
    change({
      locationId,
      villageId: '',
      farmerMemberId: '',
      farmerName: '',
    })
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    setError('')
    setMessage('')

    if (!form.locationId) return setError('Choose the Location.')
    if (!form.villageId) return setError('Choose the Village.')
    if (!form.stationCode.trim()) return setError('Enter the Station Code.')
    if (!form.farmerMemberId) {
      return setError('Choose the Farmer from the Participants.')
    }

    const latitude = numberOrBlank(form.latitude, -90, 90)
    const longitude = numberOrBlank(form.longitude, -180, 180)
    const elevation = numberOrBlank(form.elevationM, -1000, 9000)
    const installedOn = dmyToIso(form.installedOn)

    if (latitude === null) return setError('Latitude must be from -90 to 90.')
    if (longitude === null) return setError('Longitude must be from -180 to 180.')
    if (elevation === null) return setError('Enter the Elevation in metres.')
    if (installedOn === null) {
      return setError(
        'Type the Date of installation as dd-mm-yyyy: a real date, 1990 or later, not in the future.'
      )
    }

    setSaving(true)

    const body = {
      locationId: form.locationId,
      villageId: form.villageId,
      stationCode: form.stationCode,
      farmerMemberId: form.farmerMemberId,
      latitude: String(latitude),
      longitude: String(longitude),
      elevationM: String(elevation),
      installedOn,
      remarks: form.remarks,
    }

    try {
      const saved = editing
        ? await api<Station>('PUT', `${MASTER_API}/rain-gauges/${editing.id}`, body)
        : await api<Station>('POST', `${MASTER_API}/rain-gauges`, body)

      setStations((current) =>
        current.some((item) => item.id === saved.id)
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [...current, saved]
      )
      setEditing(null)
      setForm(emptyForm)
      setMessage(`Station ${saved.stationCode} saved (${saved.stationId}).`)
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setSaving(false)
    }
  }

  async function remove(station: Station) {
    if (busy) return

    setError('')
    setMessage('')

    const result = await deleteRecord(
      `${MASTER_API}/rain-gauges/${station.id}`,
      `Station ${station.stationCode} (${station.stationId})`
    )

    if (result.status === 'done') {
      setStations((current) => current.filter((item) => item.id !== station.id))
      if (editing?.id === station.id) {
        setEditing(null)
        setForm(emptyForm)
      }
      setMessage(result.message)
    } else if (result.status === 'failed') {
      setError(result.message)
    }
  }

  return (
    <section className="weather-master">
      <style>{weatherMasterCss}</style>

      <p>SPS MIS / Admin / Watershed / Masters</p>
      <h1>Rain Gauge Master</h1>

      {loadError && (
        <p role="alert" className="wm-error">
          {loadError}
        </p>
      )}

      <div className="wm-layout">
        <form onSubmit={save} className="wm-panel">
          <h2 className="wm-panel-heading">
            {editing ? `Edit Station ${editing.stationId}` : 'Add Rain Gauge Station'}
          </h2>

          <div className="wm-form-body">
            <fieldset disabled={busy}>
              <div className="wm-field">
                <label htmlFor="station-location">Location *</label>
                <select
                  id="station-location"
                  value={form.locationId}
                  disabled={Boolean(editing)}
                  onChange={(event) => chooseLocation(event.target.value)}
                >
                  <option value="">
                    {loading ? 'Loading Locations...' : 'Select a Location'}
                  </option>
                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.name}
                    </option>
                  ))}
                </select>
                {editing && (
                  <p className="wm-note">
                    The Location of a saved station cannot be changed.
                  </p>
                )}
              </div>

              <div className="wm-two">
                <div className="wm-field">
                  <label htmlFor="station-village">Village *</label>
                  <select
                    id="station-village"
                    value={form.villageId}
                    disabled={!form.locationId}
                    onChange={(event) => change({ villageId: event.target.value })}
                  >
                    <option value="">
                      {form.locationId ? 'Select a Village' : 'Choose a Location first'}
                    </option>
                    {villages.map((village) => (
                      <option key={village.id} value={village.id}>
                        {village.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="wm-field">
                  <label htmlFor="station-panchayat">Panchayat</label>
                  <input
                    id="station-panchayat"
                    value={panchayat}
                    readOnly
                    placeholder="Follows the Village"
                  />
                </div>
              </div>

              <div className="wm-field">
                <label htmlFor="station-code">Station Code *</label>
                <input
                  id="station-code"
                  value={form.stationCode}
                  maxLength={40}
                  onChange={(event) => change({ stationCode: event.target.value })}
                />
                <p className="wm-note">Must be unique inside the Location.</p>
              </div>

              <div className="wm-field">
                <label htmlFor="station-farmer">Farmer *</label>
                <PersonPicker
                  locationId={form.locationId}
                  name={form.farmerName}
                  placeholder={
                    form.locationId
                      ? 'Choose from the Participants'
                      : 'Choose a Location first'
                  }
                  onPick={(person) =>
                    change({ farmerMemberId: person.id, farmerName: person.name })
                  }
                />
              </div>

              <div className="wm-two">
                <div className="wm-field">
                  <label htmlFor="station-latitude">Latitude</label>
                  <input
                    id="station-latitude"
                    inputMode="decimal"
                    value={form.latitude}
                    placeholder="Example: 22.7196"
                    onChange={(event) => change({ latitude: event.target.value })}
                  />
                </div>

                <div className="wm-field">
                  <label htmlFor="station-longitude">Longitude</label>
                  <input
                    id="station-longitude"
                    inputMode="decimal"
                    value={form.longitude}
                    placeholder="Example: 75.8577"
                    onChange={(event) => change({ longitude: event.target.value })}
                  />
                </div>
              </div>

              <div className="wm-two">
                <div className="wm-field">
                  <label htmlFor="station-elevation">Elevation (m)</label>
                  <input
                    id="station-elevation"
                    inputMode="decimal"
                    value={form.elevationM}
                    onChange={(event) => change({ elevationM: event.target.value })}
                  />
                </div>

                <div className="wm-field">
                  <label htmlFor="station-installed">Date of installation</label>
                  <input
                    id="station-installed"
                    inputMode="numeric"
                    value={form.installedOn}
                    placeholder="dd-mm-yyyy"
                    maxLength={10}
                    onChange={(event) =>
                      change({ installedOn: typedDate(event.target.value) })
                    }
                  />
                </div>
              </div>

              <div className="wm-field">
                <label htmlFor="station-remarks">Remarks</label>
                <textarea
                  id="station-remarks"
                  rows={3}
                  maxLength={500}
                  value={form.remarks}
                  onChange={(event) => change({ remarks: event.target.value })}
                />
              </div>

              <div className="wm-actions">
                <button type="submit" className="wm-button">
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save'}
                </button>
                <button
                  type="button"
                  className="wm-button wm-secondary"
                  onClick={clearForm}
                >
                  {editing ? 'Cancel Edit' : 'Clear'}
                </button>
              </div>
            </fieldset>

            {error && (
              <p role="alert" className="wm-error">
                {error}
              </p>
            )}
            <p role="status" className="wm-success">
              {message}
            </p>
          </div>
        </form>

        <section className="wm-panel" aria-labelledby="station-records-heading">
          <h2 id="station-records-heading" className="wm-panel-heading">
            Saved Stations
          </h2>

          <div
            className="wm-record-window"
            role="region"
            aria-label="Saved Station records"
            tabIndex={0}
          >
            {loading ? (
              <p className="wm-empty">Loading Stations...</p>
            ) : loadError ? (
              <p className="wm-empty">Check the backend and refresh the page.</p>
            ) : visibleStations.length === 0 ? (
              <p className="wm-empty">
                {stations.length === 0
                  ? 'No Stations added yet.'
                  : 'No Stations match your search.'}
              </p>
            ) : (
              <table className="wm-grid">
                <thead>
                  <tr>
                    <th scope="col">Station ID</th>
                    <th scope="col">Location</th>
                    <th scope="col">Station Code</th>
                    <th scope="col">Village</th>
                    <th scope="col">Farmer</th>
                    <th scope="col">
                      <span className="wm-hidden-text">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleStations.map((station) => (
                    <tr
                      key={station.id}
                      className={editing?.id === station.id ? 'wm-selected' : ''}
                      onClick={() => edit(station)}
                    >
                      <td>{station.stationId}</td>
                      <td>{station.locationName}</td>
                      <td>
                        <button
                          type="button"
                          className="wm-record-button"
                          disabled={busy}
                          aria-pressed={editing?.id === station.id}
                          onClick={(event) => {
                            event.stopPropagation()
                            edit(station)
                          }}
                        >
                          {station.stationCode}
                        </button>
                      </td>
                      <td>{station.villageName}</td>
                      <td>{station.farmerName}</td>
                      <td>
                        <RowActions
                          what={`Station ${station.stationCode}`}
                          disabled={busy}
                          onEdit={() => edit(station)}
                          onDelete={() => void remove(station)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="wm-search">
            <div className="wm-search-controls">
              <div>
                <label htmlFor="station-search-location">Location</label>
                <select
                  id="station-search-location"
                  value={searchLocation}
                  onChange={(event) => setSearchLocation(event.target.value)}
                  disabled={loading || Boolean(loadError)}
                >
                  <option value="">All Locations</option>
                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="station-search">Search Station Code or Farmer</label>
                <input
                  id="station-search"
                  type="search"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="Type to search..."
                  disabled={loading || Boolean(loadError)}
                />
              </div>
            </div>

            <p className="wm-note" role="status">
              Showing {visibleStations.length} of {stations.length} records.
            </p>
            <p className="wm-note">
              Click a row to edit it. A station held by a program, or one that
              already has readings, cannot be deleted.
            </p>
          </div>
        </section>
      </div>
    </section>
  )
}
