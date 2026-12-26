import { useEffect, useState } from 'react'
import { deleteRecord } from '../common/deleteRecord'

type StateRecord = {
  id: string
  name: string
}

type DistrictRecord = {
  id: string
  code: string
  name: string
  censusCode: string
  stateId: string
  stateName?: string
}

async function readResponse(response: Response) {
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.message || 'Request failed. Please try again.')
  }

  return response.json()
}

export default function DistrictMasterPage() {
  const [states, setStates] = useState<StateRecord[]>([])
  const [records, setRecords] = useState<DistrictRecord[]>([])
  const [name, setName] = useState('')
  const [censusCode, setCensusCode] = useState('')
  const [stateId, setStateId] = useState('')
  const [editing, setEditing] = useState<DistrictRecord | null>(null)
  const [searchName, setSearchName] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const busy = loading || loadFailed || saving
  const cannotSave = busy || states.length === 0

  function stateNameFor(record: DistrictRecord) {
    return states.find((state) => state.id === record.stateId)?.name
      ?? record.stateName
      ?? ''
  }

  const visibleRecords = records
    .filter((record) =>
      record.name
        .toLowerCase()
        .includes(searchName.trim().toLowerCase())
    )
    .sort((a, b) =>
      stateNameFor(a).localeCompare(stateNameFor(b)) ||
      a.name.localeCompare(b.name)
    )

  useEffect(() => {
    const controller = new AbortController()

    async function loadData() {
      setLoading(true)
      setLoadFailed(false)

      try {
        const [stateResponse, districtResponse] = await Promise.all([
          fetch('/api/states', { signal: controller.signal }),
          fetch('/api/districts', { signal: controller.signal }),
        ])

        const [stateData, districtData] = await Promise.all([
          readResponse(stateResponse),
          readResponse(districtResponse),
        ])

        if (!controller.signal.aborted) {
          setStates(stateData)
          setRecords(districtData)
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadFailed(true)
          setError(
            error instanceof Error
              ? error.message
              : 'Unable to load records.'
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadData()
    return () => controller.abort()
  }, [reloadKey])

  function clearForm() {
    setEditing(null)
    setName('')
    setCensusCode('')
    setStateId('')
  }

    async function deleteSelected() {
    if (busy || !editing) return

    const result = await deleteRecord(
      `/api/districts/${editing.id}`,
      `District ${editing.name}`
    )

    if (result.status === 'cancelled') return

    if (result.status === 'failed') {
      setError(result.message)
      return
    }

    setRecords((current) =>
      current.filter((record) => record.id !== editing.id)
    )
    clearForm()
    setMessage(result.message)
  }

  function clearNotice() {
    setMessage('')
    setError('')
  }

  function editRecord(record: DistrictRecord) {
    if (busy) return

    setEditing(record)
    setName(record.name)
    setCensusCode(record.censusCode)
    setStateId(record.stateId)
    clearNotice()
  }

  async function saveRecord() {
    if (cannotSave) return

    if (!name.trim() || !censusCode.trim() || !stateId) {
      setError('Enter District Name, Census Code and select a State.')
      return
    }

    if (!/^\d+$/.test(censusCode.trim())) {
      setError('Census Code must contain digits only.')
      return
    }

    if (!states.some((state) => state.id === stateId)) {
      setError('Select a valid State.')
      return
    }

    setSaving(true)
    clearNotice()

    try {
      const response = await fetch(
        editing ? `/api/districts/${editing.id}` : '/api/districts',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            censusCode: censusCode.trim(),
            stateId,
          }),
        }
      )

      const saved: DistrictRecord = await readResponse(response)

      saved.stateName = states.find(
        (state) => state.id === saved.stateId
      )?.name

      setRecords((previous) =>
        previous.some((record) => record.id === saved.id)
          ? previous.map((record) =>
              record.id === saved.id ? saved : record
            )
          : [...previous, saved]
      )

      clearForm()
      setMessage(
        editing
          ? 'District changes saved to the database.'
          : 'District saved to the database.'
      )
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to save district.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="district-master">
      <style>{`
        .district-master {
          min-height: 100vh;
          padding: 32px 20px;
          background: #F3F6FA;
          color: #142D4E;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }
        .district-master * {
          box-sizing: border-box;
        }
        .district-master .dm-container {
          max-width: 1100px;
          margin: 0 auto;
        }
        .district-master .dm-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
          gap: 20px;
          align-items: start;
        }
        .district-master .dm-panel {
          min-width: 0;
          background: #FFFFFF;
          border: 1px solid #C5D2E2;
          border-radius: 12px;
          overflow: hidden;
        }
        .district-master .dm-heading {
          margin: 0;
          padding: 16px 20px;
          background: #142D4E;
          color: #FFFFFF;
          font-size: 20px;
        }
        .district-master .dm-body {
          padding: 20px;
        }
        .district-master fieldset {
          min-width: 0;
          border: 0;
          padding: 0;
          margin: 0;
        }
        .district-master .dm-field {
          margin-bottom: 18px;
        }
        .district-master label {
          display: block;
          margin-bottom: 6px;
          font-weight: bold;
        }
        .district-master input,
        .district-master select {
          display: block;
          width: 100%;
          padding: 11px 12px;
          background: #FFFFFF;
          color: #142D4E;
          border: 1px solid #A8B9CE;
          border-radius: 7px;
          font: inherit;
        }
        .district-master input[readonly] {
          background: #EDF2F8;
        }
        .district-master .dm-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }
        .district-master .dm-button {
          padding: 10px 18px;
          background: #142D4E;
          color: #FFFFFF;
          border: 1px solid #142D4E;
          border-radius: 7px;
          cursor: pointer;
          font: inherit;
        }
        .district-master .dm-secondary {
          background: #FFFFFF;
          color: #142D4E;
        }
        .district-master button:disabled {
          cursor: wait;
          opacity: 0.6;
        }
        .district-master .dm-record-window {
          height: 420px;
          overflow: auto;
        }
        .district-master table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          text-align: left;
        }
        .district-master th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #E7EEF7;
        }
        .district-master th,
        .district-master td {
          padding: 11px 16px;
          border-bottom: 1px solid #DCE4EE;
          vertical-align: top;
          overflow-wrap: anywhere;
        }
        .district-master .dm-selected td {
          background: #E1EBF8;
        }
        .district-master .dm-record-button {
          display: block;
          width: 100%;
          padding: 0;
          background: transparent;
          color: #142D4E;
          border: 0;
          text-align: left;
          cursor: pointer;
          font: inherit;
        }
        .district-master .dm-record-button:hover {
          text-decoration: underline;
        }
        .district-master .dm-search {
          padding: 16px 20px;
          border-top: 1px solid #C5D2E2;
          background: #EDF2F8;
        }
        .district-master .dm-note {
          margin: 8px 0 0;
          color: #4D6078;
          font-size: 14px;
        }
        .district-master .dm-empty {
          padding: 20px;
        }
        .district-master :is(button, input, select):focus-visible {
          outline: 3px solid #729BD0;
          outline-offset: 2px;
        }
        @media (max-width: 850px) {
          .district-master .dm-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <div className="dm-container">
        <p>SPS MIS / Administration / Shared Masters</p>
        <h1>District Master</h1>

        <div className="dm-layout">
          <form
            className="dm-panel"
            onSubmit={(event) => {
              event.preventDefault()
              void saveRecord()
            }}
          >
            <h2 className="dm-heading">
              {editing ? 'Edit District' : 'Add District'}
            </h2>

            <div className="dm-body">
              <fieldset disabled={cannotSave}>
                <div className="dm-field">
                  <label htmlFor="district-auto-code">
                    Auto-generated District Code
                  </label>
                  <input
                    id="district-auto-code"
                    value={editing?.code ?? ''}
                    placeholder="Generated when saved"
                    readOnly
                  />
                </div>

                <div className="dm-field">
                  <label htmlFor="district-state">State *</label>
                  <select
                    id="district-state"
                    value={stateId}
                    onChange={(event) => setStateId(event.target.value)}
                    required
                  >
                    <option value="">
                      {loading ? 'Loading States...' : 'Select a State'}
                    </option>
                    {states.map((state) => (
                      <option key={state.id} value={state.id}>
                        {state.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="dm-field">
                  <label htmlFor="district-name">District Name *</label>
                  <input
                    id="district-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </div>

                <div className="dm-field">
                  <label htmlFor="district-census-code">
                    Census Code *
                  </label>
                  <input
                    id="district-census-code"
                    value={censusCode}
                    onChange={(event) => setCensusCode(event.target.value)}
                    inputMode="numeric"
                    pattern="[0-9]+"
                    maxLength={3}
                    title="3 digits (zeros in front count)"
                    placeholder="e.g. 001"

                    required
                  />
                </div>

                <div className="dm-actions">
                  <button type="submit" className="dm-button">
                    {saving
                      ? 'Saving...'
                      : editing
                        ? 'Save Changes'
                        : 'Save'}
                  </button>

                  <button
                    type="button"
                    className="dm-button dm-secondary"
                    onClick={() => {
                      clearForm()
                      clearNotice()
                    }}
                  >
                    {editing ? 'Cancel Edit' : 'Clear'}
                  </button>
                  {editing && (
                    <button
                      type="button"
                      className="dm-button dm-secondary"
                      disabled={busy}
                      onClick={() => void deleteSelected()}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </fieldset>

              {!loading && !loadFailed && states.length === 0 && (
                <p>Add a State in State Master before adding Districts.</p>
              )}

              {error && (
                <p role="alert" className="form-alert">
                  {error}
                </p>
              )}
              <p role="status" className="form-ok">
                {message}
              </p>
            </div>
          </form>

          <section
            className="dm-panel"
            aria-labelledby="district-records-heading"
          >
            <h2 id="district-records-heading" className="dm-heading">
              Saved Districts
            </h2>

            <div
              className="dm-record-window"
              role="region"
              aria-label="Saved District records"
              tabIndex={0}
            >
              {loading ? (
                <p className="dm-empty">Loading Districts...</p>
              ) : loadFailed ? (
                <div className="dm-empty">
                  <p>Unable to load records. Check the backend is running.</p>
                  <button
                    type="button"
                    className="dm-button"
                    onClick={() => {
                      clearNotice()
                      setReloadKey((value) => value + 1)
                    }}
                  >
                    Retry
                  </button>
                </div>
              ) : visibleRecords.length === 0 ? (
                <p className="dm-empty">
                  {records.length === 0
                    ? 'No Districts added yet.'
                    : 'No Districts match your search.'}
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Census Code</th>
                      <th scope="col">District Name</th>
                      <th scope="col">State</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleRecords.map((record) => (
                      <tr
                        key={record.id}
                        className={
                          editing?.id === record.id ? 'dm-selected' : ''
                        }
                      >
                        <td>{record.censusCode}</td>
                        <td>
                          <button
                            type="button"
                            className="dm-record-button"
                            disabled={busy}
                            onClick={() => editRecord(record)}
                            aria-label={`Edit ${record.name}, ${stateNameFor(record)}`}
                            aria-pressed={editing?.id === record.id}
                          >
                            {record.name}
                          </button>
                        </td>
                        <td>{stateNameFor(record)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="dm-search">
              <label htmlFor="district-search">Search District Name</label>
              <input
                id="district-search"
                type="search"
                value={searchName}
                onChange={(event) => setSearchName(event.target.value)}
                placeholder="Type a District Name..."
                disabled={loading || loadFailed}
              />
              <p className="dm-note" role="status">
                Showing {visibleRecords.length} of {records.length} records.
              </p>
              <p className="dm-note">
                Click a District Name to edit its details.
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}