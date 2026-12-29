import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { deleteRecord } from '../../../masters/common/deleteRecord'
import {
  MASTER_API,
  PersonPicker,
  Pills,
  RowActions,
  api,
  errorText,
  weatherMasterCss,
} from '../weather/weatherMasterShared'
import type {
  LocationOption,
  VillageOption,
} from '../weather/weatherMasterShared'

// Well Master (Watershed Program Admin). One row per well of a Location.
// The program teams add wells from this list in Weather Entry.

const OWNERSHIPS = ['Public', 'Community', 'Private'] as const
const USES = ['Agriculture', 'Drinking', 'Others'] as const

type Ownership = (typeof OWNERSHIPS)[number]
type MainUse = (typeof USES)[number]

type Well = {
  id: string
  wellCode: string
  locationId: string
  locationName: string
  villageId: string
  villageName: string
  panchayatName: string
  wellNumber: string
  ownership: Ownership
  ownerName: string
  ownerMemberId: string | null
  mainUse: MainUse
  remarks: string
  heldBy: string | null
}

type Form = {
  locationId: string
  villageId: string
  wellNumber: string
  ownership: Ownership | ''
  ownerName: string
  ownerMemberId: string
  mainUse: MainUse | ''
  remarks: string
}

const emptyForm: Form = {
  locationId: '',
  villageId: '',
  wellNumber: '',
  ownership: '',
  ownerName: '',
  ownerMemberId: '',
  mainUse: '',
  remarks: '',
}

export default function WellMasterPage() {
  const [locations, setLocations] = useState<LocationOption[]>([])
  const [wells, setWells] = useState<Well[]>([])
  const [villages, setVillages] = useState<VillageOption[]>([])
  const [form, setForm] = useState<Form>(emptyForm)
  const [editing, setEditing] = useState<Well | null>(null)
  const [searchText, setSearchText] = useState('')
  const [searchLocation, setSearchLocation] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const busy = loading || saving || Boolean(loadError)

  // The first load: Locations and every saved well.
  useEffect(() => {
    let cancelled = false

    Promise.all([
      api<LocationOption[]>('GET', `${MASTER_API}/locations`),
      api<Well[]>('GET', `${MASTER_API}/wells`),
    ])
      .then(([locationRows, wellRows]) => {
        if (cancelled) return
        setLocations(locationRows)
        setWells(wellRows)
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

  // The Villages of the chosen Location.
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

  const visibleWells = wells
    .filter((well) => !searchLocation || well.locationId === searchLocation)
    .filter((well) => {
      const needle = searchText.trim().toLowerCase()

      return (
        needle === '' ||
        well.wellNumber.toLowerCase().includes(needle) ||
        well.ownerName.toLowerCase().includes(needle)
      )
    })
    .sort(
      (a, b) =>
        a.locationName.localeCompare(b.locationName) ||
        a.villageName.localeCompare(b.villageName) ||
        a.wellNumber.localeCompare(b.wellNumber, undefined, { numeric: true })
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

  function edit(well: Well) {
    if (busy) return

    setEditing(well)
    setForm({
      locationId: well.locationId,
      villageId: well.villageId,
      wellNumber: well.wellNumber,
      ownership: well.ownership,
      ownerName: well.ownerName,
      ownerMemberId: well.ownerMemberId ?? '',
      mainUse: well.mainUse,
      remarks: well.remarks,
    })
    setError('')
    setMessage('')
  }

  function chooseLocation(locationId: string) {
    change({
      locationId,
      villageId: '',
      // A Participant belongs to one Location.
      ownerName: form.ownership === 'Private' ? '' : form.ownerName,
      ownerMemberId: '',
    })
  }

  function chooseOwnership(ownership: Ownership) {
    const wasPrivate = form.ownership === 'Private'
    const nowPrivate = ownership === 'Private'

    change({
      ownership,
      // The owner of a Private well is a Participant, the others are typed.
      ownerName: wasPrivate !== nowPrivate ? '' : form.ownerName,
      ownerMemberId: '',
    })
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    setError('')
    setMessage('')

    if (!form.locationId) return setError('Choose the Location.')
    if (!form.villageId) return setError('Choose the Village.')
    if (!form.wellNumber.trim()) return setError('Enter the Well Number.')
    if (!form.ownership) return setError('Choose the Ownership.')

    if (form.ownership === 'Private' && !form.ownerMemberId) {
      return setError('Choose the Owner from the Participants.')
    }

    if (form.ownership !== 'Private' && !form.ownerName.trim()) {
      return setError('Enter the Owner Name.')
    }

    if (!form.mainUse) return setError('Choose the Well Main Use.')

    setSaving(true)

    try {
      const saved = editing
        ? await api<Well>('PUT', `${MASTER_API}/wells/${editing.id}`, form)
        : await api<Well>('POST', `${MASTER_API}/wells`, form)

      setWells((current) =>
        current.some((item) => item.id === saved.id)
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [...current, saved]
      )
      setEditing(null)
      setForm(emptyForm)
      setMessage(`Well ${saved.wellNumber} saved (${saved.wellCode}).`)
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setSaving(false)
    }
  }

  async function remove(well: Well) {
    if (busy) return

    setError('')
    setMessage('')

    const result = await deleteRecord(
      `${MASTER_API}/wells/${well.id}`,
      `Well ${well.wellNumber} (${well.wellCode})`
    )

    if (result.status === 'done') {
      setWells((current) => current.filter((item) => item.id !== well.id))
      if (editing?.id === well.id) {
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
      <h1>Well Master</h1>

      {loadError && (
        <p role="alert" className="wm-error">
          {loadError}
        </p>
      )}

      <div className="wm-layout">
        <form onSubmit={save} className="wm-panel">
          <h2 className="wm-panel-heading">
            {editing ? `Edit Well ${editing.wellCode}` : 'Add Well'}
          </h2>

          <div className="wm-form-body">
            <fieldset disabled={busy}>
              <div className="wm-field">
                <label htmlFor="well-location">Location *</label>
                <select
                  id="well-location"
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
                    The Location of a saved well cannot be changed.
                  </p>
                )}
              </div>

              <div className="wm-two">
                <div className="wm-field">
                  <label htmlFor="well-village">Village *</label>
                  <select
                    id="well-village"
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
                  <label htmlFor="well-panchayat">Panchayat</label>
                  <input
                    id="well-panchayat"
                    value={panchayat}
                    readOnly
                    placeholder="Follows the Village"
                  />
                </div>
              </div>

              <div className="wm-field">
                <label htmlFor="well-number">Well Number *</label>
                <input
                  id="well-number"
                  value={form.wellNumber}
                  maxLength={40}
                  onChange={(event) => change({ wellNumber: event.target.value })}
                />
                <p className="wm-note">Must be unique inside the Location.</p>
              </div>

              <div className="wm-field">
                <label id="well-ownership-label">Ownership *</label>
                <Pills
                  label="Ownership"
                  options={OWNERSHIPS}
                  value={form.ownership}
                  onChange={chooseOwnership}
                />
              </div>

              <div className="wm-field">
                <label htmlFor="well-owner">Owner Name *</label>
                {form.ownership === 'Private' ? (
                  <PersonPicker
                    locationId={form.locationId}
                    name={form.ownerName}
                    placeholder={
                      form.locationId
                        ? 'Choose from the Participants'
                        : 'Choose a Location first'
                    }
                    onPick={(person) =>
                      change({ ownerName: person.name, ownerMemberId: person.id })
                    }
                  />
                ) : (
                  <input
                    id="well-owner"
                    value={form.ownerName}
                    disabled={!form.ownership}
                    maxLength={120}
                    placeholder={
                      form.ownership ? 'Type the owner' : 'Choose the Ownership first'
                    }
                    onChange={(event) => change({ ownerName: event.target.value })}
                  />
                )}
                <p className="wm-note">
                  Private: chosen from the Participants of the Location. Public
                  or Community: typed.
                </p>
              </div>

              <div className="wm-field">
                <label id="well-use-label">Well Main Use *</label>
                <Pills
                  label="Well Main Use"
                  options={USES}
                  value={form.mainUse}
                  onChange={(mainUse) => change({ mainUse })}
                />
              </div>

              <div className="wm-field">
                <label htmlFor="well-remarks">Remarks</label>
                <textarea
                  id="well-remarks"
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

        <section className="wm-panel" aria-labelledby="well-records-heading">
          <h2 id="well-records-heading" className="wm-panel-heading">
            Saved Wells
          </h2>

          <div
            className="wm-record-window"
            role="region"
            aria-label="Saved Well records"
            tabIndex={0}
          >
            {loading ? (
              <p className="wm-empty">Loading Wells...</p>
            ) : loadError ? (
              <p className="wm-empty">Check the backend and refresh the page.</p>
            ) : visibleWells.length === 0 ? (
              <p className="wm-empty">
                {wells.length === 0
                  ? 'No Wells added yet.'
                  : 'No Wells match your search.'}
              </p>
            ) : (
              <table className="wm-grid">
                <thead>
                  <tr>
                    <th scope="col">Well ID</th>
                    <th scope="col">Location</th>
                    <th scope="col">Well Number</th>
                    <th scope="col">Village</th>
                    <th scope="col">Owner Name</th>
                    <th scope="col">
                      <span className="wm-hidden-text">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleWells.map((well) => (
                    <tr
                      key={well.id}
                      className={editing?.id === well.id ? 'wm-selected' : ''}
                      onClick={() => edit(well)}
                    >
                      <td>{well.wellCode}</td>
                      <td>{well.locationName}</td>
                      <td>
                        <button
                          type="button"
                          className="wm-record-button"
                          disabled={busy}
                          aria-pressed={editing?.id === well.id}
                          onClick={(event) => {
                            event.stopPropagation()
                            edit(well)
                          }}
                        >
                          {well.wellNumber}
                        </button>
                      </td>
                      <td>{well.villageName}</td>
                      <td>{well.ownerName}</td>
                      <td>
                        <RowActions
                          what={`Well ${well.wellNumber}`}
                          disabled={busy}
                          onEdit={() => edit(well)}
                          onDelete={() => void remove(well)}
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
                <label htmlFor="well-search-location">Location</label>
                <select
                  id="well-search-location"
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
                <label htmlFor="well-search">Search Well Number or Owner</label>
                <input
                  id="well-search"
                  type="search"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="Type to search..."
                  disabled={loading || Boolean(loadError)}
                />
              </div>
            </div>

            <p className="wm-note" role="status">
              Showing {visibleWells.length} of {wells.length} records.
            </p>
            <p className="wm-note">
              Click a row to edit it. A well held by a program, or one that
              already has data, cannot be deleted.
            </p>
          </div>
        </section>
      </div>
    </section>
  )
}
