import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
}

type Panchayat = {
  id: string
  name: string
  subdistrictName: string
  blockName: string
}

type Village = {
  id: string
  spsCode: string
  name: string
  censusCode: string
  panchayatId: string
  latitude: string | number | null
  longitude: string | number | null
  remark: string
}

const emptyForm = {
  name: '',
  censusCode: '',
  panchayatId: '',
  latitude: '',
  longitude: '',
  remark: '',
}

async function readResponse(response: Response) {
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new Error(
      typeof data?.message === 'string'
        ? data.message
        : 'Unable to complete the request.'
    )
  }

  return response.json()
}

export default function VillageMasterPage({
  locationId,
  locationName,
  locationSpsCode,
}: Props) {
  const [villages, setVillages] = useState<Village[]>([])
  const [panchayats, setPanchayats] = useState<Panchayat[]>([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState('')
  const [editingCode, setEditingCode] = useState('')
  const [searchCensusCode, setSearchCensusCode] = useState('')
  const [searchName, setSearchName] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const endpoint =
    `/api/locations/${encodeURIComponent(locationId)}/villages`
  const panchayatEndpoint =
    `/api/locations/${encodeURIComponent(locationId)}/panchayats`

  const busy = loading || loadFailed || saving
  const selectedPanchayat = panchayats.find(
    (panchayat) => panchayat.id === form.panchayatId
  )

  const visibleVillages = villages
    .filter(
      (village) =>
        village.censusCode.includes(searchCensusCode.trim()) &&
        village.name
          .toLowerCase()
          .includes(searchName.trim().toLowerCase())
    )
    .sort((a, b) => a.name.localeCompare(b.name))

  useEffect(() => {
    const controller = new AbortController()

    setLoading(true)
    setLoadFailed(false)
    setError('')
    setMessage('')
    setForm(emptyForm)
    setEditingId('')
    setEditingCode('')
    setVillages([])
    setPanchayats([])

    async function load() {
      try {
        const [villageData, panchayatData] = await Promise.all([
          fetch(endpoint, { signal: controller.signal })
            .then(readResponse),
          fetch(panchayatEndpoint, { signal: controller.signal })
            .then(readResponse),
        ])

        if (controller.signal.aborted) return
        setVillages(villageData)
        setPanchayats(panchayatData)
      } catch (error) {
        if (controller.signal.aborted) return
        setLoadFailed(true)
        setError(
          error instanceof Error ? error.message : 'Unable to load data.'
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [endpoint, panchayatEndpoint, reloadKey])

  function resetForm() {
    setForm(emptyForm)
    setEditingId('')
    setEditingCode('')
  }

  function editVillage(village: Village) {
    if (busy) return

    setEditingId(village.id)
    setEditingCode(village.spsCode)
    setForm({
      name: village.name,
      censusCode: village.censusCode,
      panchayatId: village.panchayatId,
      latitude: String(village.latitude ?? ''),
      longitude: String(village.longitude ?? ''),
      remark: village.remark,
    })
    setError('')
    setMessage('')
  }

  async function deleteVillage() {
    if (busy || !editingId) return

    if (
      !window.confirm(
        `Delete village ${form.name} (${form.censusCode})? This cannot be undone.`
      )
    ) {
      return
    }

    setError('')
    setMessage('')
    setSaving(true)

    try {
      const response = await fetch(
        `${endpoint}/${encodeURIComponent(editingId)}`,
        { method: 'DELETE' }
      )

      await readResponse(response)

      setVillages((current) =>
        current.filter((village) => village.id !== editingId)
      )
      resetForm()
      setMessage('Village deleted.')
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to delete Village.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function saveVillage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    setError('')
    setMessage('')

    if (
      !form.name.trim() ||
      !/^\d+$/.test(form.censusCode.trim()) ||
      !selectedPanchayat
    ) {
      setError(
        'Enter Village Name, a digits-only Census Code and select a Panchayat.'
      )
      return
    }

    setSaving(true)

    try {
      const response = await fetch(
        editingId
          ? `${endpoint}/${encodeURIComponent(editingId)}`
          : endpoint,
        {
          method: editingId ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...form,
            name: form.name.trim(),
            censusCode: form.censusCode.trim(),
            remark: form.remark.trim(),
          }),
        }
      )

      const saved: Village = await readResponse(response)

      setVillages((current) =>
        [
          ...current.filter((village) => village.id !== saved.id),
          saved,
        ].sort((a, b) => a.name.localeCompare(b.name))
      )

      resetForm()
      setMessage(`Village saved successfully. SPS Code: ${saved.spsCode}`)
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to save Village.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="village-master" aria-labelledby="village-heading">
      <style>{`
        .village-master {
          padding: 24px 0;
          background: #F5F7F4;
          color: #173A32;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }
        .village-master,
        .village-master * {
          box-sizing: border-box;
        }
        .village-master .vm-container {
          max-width: 1100px;
          margin: 0 auto;
        }
        .village-master .vm-layout {
          display: grid;
          grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
          gap: 20px;
          align-items: start;
        }
        .village-master .vm-panel {
          min-width: 0;
          background: #FFFFFF;
          border: 1px solid #B8D3C2;
          border-radius: 12px;
          overflow: hidden;
        }
        .village-master .vm-heading {
          margin: 0;
          padding: 16px 20px;
          background: #226C50;
          color: #E1ECE7;
          border-bottom: 1px solid #226C50;
          font-size: 20px;
        }
        .village-master .vm-body {
          padding: 20px;
        }
        .village-master fieldset {
          min-width: 0;
          border: 0;
          padding: 0;
          margin: 0;
        }
        .village-master .vm-fields-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px 16px;
          margin-bottom: 20px;
        }
        .village-master .vm-field {
          min-width: 0;
        }
        .village-master .vm-wide {
          grid-column: 1 / -1;
        }
        .village-master label {
          display: block;
          margin-bottom: 6px;
          font-weight: bold;
        }
        .village-master input,
        .village-master select,
        .village-master textarea {
          display: block;
          width: 100%;
          min-width: 0;
          padding: 11px 12px;
          background: #FFFFFF;
          color: #173A32;
          border: 1px solid #AAB9B0;
          border-radius: 7px;
          font: inherit;
        }
        .village-master input[readonly] {
          background: #F0F5F1;
        }
        .village-master textarea {
          resize: vertical;
        }
        .village-master .vm-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }
        .village-master .vm-button {
          padding: 10px 18px;
          background: #226C50;
          color: #E1ECE7;
          border: 1px solid #226C50;
          border-radius: 7px;
          cursor: pointer;
          font: inherit;
        }
        .village-master .vm-secondary {
          background: #FFFFFF;
          color: #173A32;
        }
        .village-master button:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }
        .village-master .vm-record-window {
          height: 420px;
          overflow: auto;
        }
        .village-master table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          text-align: left;
        }
        .village-master th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #F0F5F1;
        }
        .village-master th,
        .village-master td {
          padding: 11px 14px;
          border-bottom: 1px solid #DFE6DF;
          vertical-align: top;
          overflow-wrap: anywhere;
        }
        .village-master .vm-selected td {
          background: #E8F2EB;
        }
        .village-master .vm-record-button {
          display: block;
          width: 100%;
          padding: 0;
          background: transparent;
          color: #173A32;
          border: 0;
          text-align: left;
          cursor: pointer;
          font: inherit;
        }
        .village-master .vm-record-button:hover:not(:disabled) {
          text-decoration: underline;
        }
        .village-master .vm-search {
          padding: 16px 20px;
          border-top: 1px solid #B8D3C2;
          background: #F5F7F4;
        }
        .village-master .vm-search-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }
        .village-master .vm-note {
          margin: 8px 0 0;
          color: #52665C;
          font-size: 14px;
        }
        .village-master .vm-empty {
          padding: 20px;
        }
        .village-master .vm-error {
          color: #A12222;
        }
        .village-master :is(button, input, select, textarea):focus-visible {
          outline: 3px solid #8BBBA2;
          outline-offset: 2px;
        }
        @media (max-width: 850px) {
          .village-master .vm-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        @media (max-width: 600px) {
          .village-master .vm-fields-grid,
          .village-master .vm-search-grid {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <div className="vm-container">
        <p>SPS MIS / Location / Masters</p>
        <h2 id="village-heading">Village Master</h2>
        <p>
          Location: <strong>{locationName}</strong>
          {' | '}Location SPS Code: <strong>{locationSpsCode}</strong>
        </p>

        <div className="vm-layout">
          <form onSubmit={saveVillage} className="vm-panel">
            <h3 className="vm-heading">
              {editingId ? 'Edit Village' : 'Add Village'}
            </h3>

            <div className="vm-body">
              <fieldset disabled={busy}>
                <div className="vm-fields-grid">
                  <div className="vm-field">
                    <label htmlFor="village-sps-code">Village SPS Code</label>
                    <input
                      id="village-sps-code"
                      readOnly
                      value={editingCode}
                      placeholder="Generated on save"
                    />
                  </div>

                  <div className="vm-field">
                    <label htmlFor="village-census-code">Census Code *</label>
                    <input
                      id="village-census-code"
                      required
                      inputMode="numeric"
                      pattern="[0-9]+"
                      maxLength={6}
                      title="6 digits (zeros in front count)"
                      placeholder="e.g. 000001"

                      value={form.censusCode}
                      onChange={(event) =>
                        setForm({ ...form, censusCode: event.target.value })
                      }
                    />
                  </div>

                  <div className="vm-field vm-wide">
                    <label htmlFor="village-name">Village Name *</label>
                    <input
                      id="village-name"
                      required
                      value={form.name}
                      onChange={(event) =>
                        setForm({ ...form, name: event.target.value })
                      }
                    />
                  </div>

                  <div className="vm-field">
                    <label htmlFor="village-panchayat">Panchayat *</label>
                    <select
                      id="village-panchayat"
                      required
                      value={form.panchayatId}
                      onChange={(event) =>
                        setForm({ ...form, panchayatId: event.target.value })
                      }
                    >
                      <option value="">Select Panchayat</option>
                      {panchayats.map((panchayat) => (
                        <option key={panchayat.id} value={panchayat.id}>
                          {panchayat.name} — {panchayat.blockName}
                        </option>
                      ))}
                    </select>
                    {!loading && !loadFailed && panchayats.length === 0 && (
                      <p className="vm-note">
                        Add a Panchayat in this Location first.
                      </p>
                    )}
                  </div>

                  <div className="vm-field">
                  <label htmlFor="village-subdistrict">Sub-District</label>
                    <input
                      id="village-subdistrict"
                      readOnly
                      value={selectedPanchayat?.subdistrictName ?? ''}
                    />
                  </div>

                  <div className="vm-field">
                    <label htmlFor="village-latitude">Latitude</label>
                    <input
                      id="village-latitude"
                      type="number"
                      min="-90"
                      max="90"
                      step="0.000001"
                      value={form.latitude}
                      onChange={(event) =>
                        setForm({ ...form, latitude: event.target.value })
                      }
                    />
                  </div>

                  <div className="vm-field">
                    <label htmlFor="village-longitude">Longitude</label>
                    <input
                      id="village-longitude"
                      type="number"
                      min="-180"
                      max="180"
                      step="0.000001"
                      value={form.longitude}
                      onChange={(event) =>
                        setForm({ ...form, longitude: event.target.value })
                      }
                    />
                  </div>

                  <div className="vm-field vm-wide">
                    <label htmlFor="village-remark">Remark</label>
                    <textarea
                      id="village-remark"
                      rows={3}
                      value={form.remark}
                      onChange={(event) =>
                        setForm({ ...form, remark: event.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="vm-actions">
                  <button
                    type="submit"
                    className="vm-button"
                    disabled={!selectedPanchayat}
                  >
                    {saving
                      ? 'Saving...'
                      : editingId
                        ? 'Save Changes'
                        : 'Save Village'}
                  </button>
                  <button
                    type="button"
                    className="vm-button vm-secondary"
                    onClick={() => {
                      resetForm()
                      setError('')
                      setMessage('')
                    }}
                  >
                    {editingId ? 'Cancel Edit' : 'Clear'}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      className="vm-button vm-secondary"
                      disabled={busy}
                      onClick={() => void deleteVillage()}
                    >
                      Delete Village
                    </button>
                  )}
                </div>
              </fieldset>

              {error && <p role="alert" className="vm-error">{error}</p>}
              <p role="status">{message}</p>
            </div>
          </form>

          <section
            className="vm-panel"
            aria-labelledby="village-records-heading"
          >
            <h3 id="village-records-heading" className="vm-heading">
              Saved Villages
            </h3>

            <div
              className="vm-record-window"
              role="region"
              aria-label="Saved Village records"
              tabIndex={0}
            >
              {loading ? (
                <p className="vm-empty">Loading Villages...</p>
              ) : loadFailed ? (
                <div className="vm-empty">
                  <p>Unable to load records. Check the backend is running.</p>
                  <button
                    type="button"
                    className="vm-button"
                    onClick={() => setReloadKey((value) => value + 1)}
                  >
                    Retry
                  </button>
                </div>
              ) : visibleVillages.length === 0 ? (
                <p className="vm-empty">
                  {villages.length === 0
                    ? 'No Villages added to this Location yet.'
                    : 'No Villages match your search.'}
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Census Code</th>
                      <th scope="col">Name</th>
                      <th scope="col">Panchayat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleVillages.map((village) => (
                      <tr
                        key={village.id}
                        className={
                          editingId === village.id ? 'vm-selected' : ''
                        }
                      >
                        <td>{village.censusCode}</td>
                        <td>
                          <button
                            type="button"
                            className="vm-record-button"
                            disabled={busy}
                            onClick={() => editVillage(village)}
                            aria-label={`Edit ${village.name}`}
                            aria-pressed={editingId === village.id}
                          >
                            {village.name}
                          </button>
                        </td>
                        <td>
                          {panchayats.find(
                            (panchayat) => panchayat.id === village.panchayatId
                          )?.name ?? 'Unavailable'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="vm-search">
              <div className="vm-search-grid">
                <div>
                  <label htmlFor="village-search-census">
                    Search Census Code
                  </label>
                  <input
                    id="village-search-census"
                    type="search"
                    inputMode="numeric"
                    value={searchCensusCode}
                    onChange={(event) =>
                      setSearchCensusCode(event.target.value)
                    }
                    placeholder="Type Census Code..."
                    disabled={loading || loadFailed}
                  />
                </div>
                <div>
                  <label htmlFor="village-search-name">Search Name</label>
                  <input
                    id="village-search-name"
                    type="search"
                    value={searchName}
                    onChange={(event) => setSearchName(event.target.value)}
                    placeholder="Type Village Name..."
                    disabled={loading || loadFailed}
                  />
                </div>
              </div>

              <p className="vm-note" role="status">
                {loading
                  ? 'Loading records...'
                  : loadFailed
                    ? 'Records unavailable.'
                    : `Showing ${visibleVillages.length} of ${villages.length} records.`}
              </p>
              <p className="vm-note">
                Click a Name to edit its details.
              </p>
            </div>
          </section>
        </div>
      </div>
    </section>
  )
}