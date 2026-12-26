import { useEffect, useState } from 'react'
import { deleteRecord } from '../common/deleteRecord'

type StateRecord = {
  id: string
  code: string
  name: string
  censusCode: string
}

async function readResponse(response: Response) {
  if (!response.ok) {
    const body = await response.json().catch(() => null)

    throw new Error(
      typeof body?.message === 'string'
        ? body.message
        : 'Request failed. Please try again.'
    )
  }

  return response.json()
}

export default function StateMasterPage() {
  const [records, setRecords] = useState<StateRecord[]>([])
  const [name, setName] = useState('')
  const [censusCode, setCensusCode] = useState('')
  const [editing, setEditing] = useState<StateRecord | null>(null)
  const [searchName, setSearchName] = useState('')

  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const busy = loading || loadFailed || saving

  const visibleRecords = records
    .filter((record) =>
      record.name
        .toLowerCase()
        .includes(searchName.trim().toLowerCase())
    )
    .sort((first, second) => first.name.localeCompare(second.name))

  useEffect(() => {
    const controller = new AbortController()

    async function loadStates() {
      setLoading(true)
      setLoadFailed(false)
      setError('')

      try {
        const response = await fetch('/api/states', {
          signal: controller.signal,
        })

        const data: StateRecord[] = await readResponse(response)

        if (!controller.signal.aborted) {
          setRecords(data)
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadFailed(true)
          setError(
            error instanceof Error
              ? error.message
              : 'Unable to load States.'
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadStates()

    return () => controller.abort()
  }, [reloadKey])

  function resetFields() {
    setEditing(null)
    setName('')
    setCensusCode('')
  }

  function clearForm() {
    resetFields()
    setError('')
    setMessage('')
  }

    async function deleteSelected() {
    if (busy || !editing) return

    const result = await deleteRecord(
      `/api/states/${editing.id}`,
      `State ${editing.name}`
    )

    if (result.status === 'cancelled') return

    if (result.status === 'failed') {
      setMessage(result.message)
      return
    }

    setRecords((current) =>
      current.filter((record) => record.id !== editing.id)
    )
    clearForm()
    setMessage(result.message)
  }

  function editRecord(record: StateRecord) {
    if (busy) return

    setEditing(record)
    setName(record.name)
    setCensusCode(record.censusCode)
    setError('')
    setMessage('')
  }

  async function saveRecord() {
    if (busy) return

    setError('')
    setMessage('')

    const cleanName = name.trim()
    const cleanCensusCode = censusCode.trim()

    if (!cleanName || !cleanCensusCode) {
      setError('Enter both State Name and Census Code.')
      return
    }

    if (!/^\d+$/.test(cleanCensusCode)) {
      setError('Census Code must contain digits only.')
      return
    }

    const wasEditing = editing !== null

    setSaving(true)

    try {
      const response = await fetch(
        editing ? `/api/states/${editing.id}` : '/api/states',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            censusCode: cleanCensusCode,
          }),
        }
      )

      const saved: StateRecord = await readResponse(response)

      setRecords((previous) => {
        const updated = previous.some((record) => record.id === saved.id)
          ? previous.map((record) =>
              record.id === saved.id ? saved : record
            )
          : [...previous, saved]

        return updated.sort((a, b) => a.name.localeCompare(b.name))
      })

      resetFields()

      setMessage(
        wasEditing
          ? 'State changes saved to the database.'
          : 'State saved to the database.'
      )
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to save State. Please try again.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="state-master">
      <style>{`
        .state-master {
          --stm-navy: #142D4E;
          --stm-teal: #087F8C;
          --stm-background: #F4F7FB;
          --stm-surface: #FFFFFF;
          --stm-pale-blue: #E8EFF8;
          --stm-text: #243449;
          --stm-muted: #64748B;
          --stm-border: #D8E1EC;
          --stm-error: #B42318;

          min-height: 100vh;
          padding: 32px 24px;
          background: var(--stm-background);
          color: var(--stm-text);
          font-family: Arial, sans-serif;
          font-size: 15px;
          line-height: 1.5;
        }

        .state-master,
        .state-master * {
          box-sizing: border-box;
        }

        .state-master .stm-container {
          max-width: 1200px;
          margin: 0 auto;
        }

        .state-master .stm-breadcrumb {
          margin: 0 0 12px;
          color: var(--stm-muted);
          font-size: 13px;
        }

        .state-master .stm-page-heading {
          margin: 0;
          color: var(--stm-navy);
          font-size: 30px;
          line-height: 1.25;
        }

        .state-master .stm-description {
          margin: 10px 0 26px;
          color: var(--stm-muted);
        }

        .state-master .stm-layout {
          display: grid;
          grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
          gap: 24px;
          align-items: start;
        }

        .state-master .stm-panel {
          min-width: 0;
          overflow: hidden;
          background: var(--stm-surface);
          border: 1px solid var(--stm-border);
          border-radius: 10px;
          box-shadow: 0 3px 14px rgba(20, 45, 78, 0.04);
        }

        .state-master .stm-panel-header {
          padding: 18px 22px;
          background: var(--stm-navy);
          color: #FFFFFF;
        }

        .state-master .stm-panel-title {
          margin: 0;
          font-size: 18px;
          line-height: 1.4;
        }

        .state-master .stm-panel-description {
          margin: 5px 0 0;
          color: #D5E2F1;
          font-size: 13px;
        }

        .state-master .stm-form-body {
          padding: 24px 22px;
        }

        .state-master fieldset {
          min-width: 0;
          margin: 0;
          padding: 0;
          border: 0;
        }

        .state-master .stm-field {
          margin-bottom: 20px;
        }

        .state-master label {
          display: block;
          margin-bottom: 7px;
          color: var(--stm-text);
          font-size: 14px;
          font-weight: bold;
        }

        .state-master .stm-required {
          color: var(--stm-error);
        }

        .state-master input {
          display: block;
          width: 100%;
          min-height: 44px;
          padding: 11px 12px;
          border: 1px solid var(--stm-border);
          border-radius: 7px;
          background: var(--stm-surface);
          color: var(--stm-text);
          font: inherit;
        }

        .state-master input::placeholder {
          color: var(--stm-muted);
          opacity: 1;
        }

        .state-master input[readonly] {
          background: #F0F4F9;
          color: #52657D;
        }

        .state-master .stm-field-note {
          margin: 6px 0 0;
          color: var(--stm-muted);
          font-size: 12px;
        }

        .state-master .stm-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          padding-top: 4px;
        }

        .state-master .stm-button {
          min-height: 44px;
          padding: 10px 18px;
          border: 1px solid var(--stm-teal);
          border-radius: 7px;
          background: var(--stm-teal);
          color: #FFFFFF;
          font: inherit;
          font-weight: bold;
          cursor: pointer;
        }

        .state-master .stm-button:hover:not(:disabled) {
          background: #066B76;
          border-color: #066B76;
        }

        .state-master .stm-secondary {
          background: #FFFFFF;
          border-color: #B9C8DA;
          color: var(--stm-navy);
        }

        .state-master .stm-secondary:hover:not(:disabled) {
          background: var(--stm-pale-blue);
          border-color: #B9C8DA;
        }

        .state-master button:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .state-master .stm-required-note {
          margin: 16px 0 0;
          color: var(--stm-muted);
          font-size: 12px;
        }

        .state-master .stm-feedback {
          margin: 16px 0 0;
          padding: 12px;
          border-radius: 7px;
          font-size: 14px;
        }

        .state-master .stm-error {
          background: #FEF3F2;
          color: var(--stm-error);
          border: 1px solid #FECDCA;
        }

        .state-master .stm-success {
          background: #EAF7F8;
          color: #08636C;
          border: 1px solid #B8E0E4;
        }

        .state-master .stm-record-window {
          height: 420px;
          overflow: auto;
        }

        .state-master table {
          width: 100%;
          border-spacing: 0;
          border-collapse: separate;
          table-layout: fixed;
          text-align: left;
        }

        .state-master .stm-code-column {
          width: 38%;
        }

        .state-master th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: var(--stm-pale-blue);
          color: var(--stm-navy);
          font-size: 13px;
        }

        .state-master th,
        .state-master td {
          padding: 13px 18px;
          border-bottom: 1px solid var(--stm-border);
          vertical-align: top;
          overflow-wrap: anywhere;
        }

        .state-master td {
          font-size: 14px;
        }

        .state-master tbody tr:hover td {
          background: #F4F8FC;
        }

        .state-master .stm-selected td,
        .state-master .stm-selected:hover td {
          background: var(--stm-pale-blue);
        }

        .state-master .stm-selected td:first-child {
          box-shadow: inset 3px 0 0 var(--stm-teal);
        }

        .state-master .stm-record-button {
          display: block;
          width: 100%;
          margin: 0;
          padding: 0;
          border: 0;
          background: transparent;
          color: var(--stm-navy);
          text-align: left;
          font: inherit;
          font-weight: bold;
          cursor: pointer;
        }

        .state-master .stm-record-button:hover:not(:disabled) {
          color: var(--stm-teal);
          text-decoration: underline;
        }

        .state-master .stm-empty {
          padding: 22px;
          color: var(--stm-muted);
        }

        .state-master .stm-search {
          padding: 18px 22px;
          border-top: 1px solid var(--stm-border);
          background: #F8FAFD;
        }

        .state-master .stm-search-input {
          position: relative;
        }

        .state-master .stm-search-icon {
          position: absolute;
          top: 50%;
          left: 13px;
          width: 18px;
          height: 18px;
          color: var(--stm-muted);
          transform: translateY(-50%);
          pointer-events: none;
        }

        .state-master .stm-search-input input {
          padding-left: 40px;
        }

        .state-master .stm-note {
          margin: 9px 0 0;
          color: var(--stm-muted);
          font-size: 12px;
        }

        .state-master :is(button, input, .stm-record-window):focus-visible {
          outline: 3px solid #8FCBD2;
          outline-offset: 3px;
        }

        @media (max-width: 850px) {
          .state-master {
            padding: 24px 16px;
          }

          .state-master .stm-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <div className="stm-container">
        <p className="stm-breadcrumb">
          Administration / Shared Masters / State
        </p>

        <h1 className="stm-page-heading">State Master</h1>

        <p className="stm-description">
          Manage State names and Census Codes.
        </p>

        <div className="stm-layout">
          <form
            className="stm-panel"
            onSubmit={(event) => {
              event.preventDefault()
              void saveRecord()
            }}
          >
            <header className="stm-panel-header">
              <h2 className="stm-panel-title">
                {editing ? 'Edit State' : 'Add State'}
              </h2>

              <p className="stm-panel-description">
                {editing
                  ? 'Update the selected State record.'
                  : 'Enter details to create a State record.'}
              </p>
            </header>

            <div className="stm-form-body">
              <fieldset disabled={busy}>
                <div className="stm-field">
                  <label htmlFor="state-auto-code">
                    Auto-generated State Code
                  </label>

                  <input
                    id="state-auto-code"
                    value={editing?.code ?? ''}
                    placeholder="Generated when saved"
                    readOnly
                  />

                  <p className="stm-field-note">
                    Assigned automatically by SPS MIS.
                  </p>
                </div>

                <div className="stm-field">
                  <label htmlFor="state-name">
                    State Name <span className="stm-required">*</span>
                  </label>

                  <input
                    id="state-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Enter State Name"
                    required
                  />
                </div>

                <div className="stm-field">
                  <label htmlFor="state-census-code">
                    Census Code <span className="stm-required">*</span>
                  </label>

                  <input
                    id="state-census-code"
                    value={censusCode}
                    onChange={(event) => setCensusCode(event.target.value)}
                    placeholder="Enter Census Code"
                    inputMode="numeric"
                    pattern="[0-9]+"
                    maxLength={2}
                    title="2 digits (zeros in front count)"
                    required
                  />
                </div>

                <div className="stm-actions">
                  <button type="submit" className="stm-button">
                    {saving
                      ? 'Saving...'
                      : editing
                        ? 'Save Changes'
                        : 'Save'}
                  </button>

                  <button
                    type="button"
                    className="stm-button stm-secondary"
                    onClick={clearForm}
                  >
                    {editing ? 'Cancel Edit' : 'Clear'}
                  </button>
                  {editing && (
                    <button
                      type="button"
                      className="stm-button stm-secondary"
                      disabled={busy}
                      onClick={() => void deleteSelected()}
                    >
                      Delete
                    </button>
                  )}
                </div>

                <p className="stm-required-note">
                  * Required fields
                </p>
              </fieldset>

              {error && (
                <p role="alert" className="stm-feedback stm-error">
                  {error}
                </p>
              )}

              <div role="status" aria-live="polite">
                {message && (
                  <p className="stm-feedback stm-success">
                    {message}
                  </p>
                )}
              </div>
            </div>
          </form>

          <section
            className="stm-panel"
            aria-labelledby="state-records-heading"
          >
            <header className="stm-panel-header">
              <h2
                id="state-records-heading"
                className="stm-panel-title"
              >
                Saved States
              </h2>

              <p className="stm-panel-description">
                Select a State Name to edit its details.
              </p>
            </header>

            <div
              className="stm-record-window"
              role="region"
              aria-label="Saved State records"
              tabIndex={0}
            >
              {loading ? (
                <p className="stm-empty">Loading States...</p>
              ) : loadFailed ? (
                <div className="stm-empty">
                  <p>
                    Could not load States. Check that the backend is running.
                  </p>

                  <button
                    type="button"
                    className="stm-button"
                    onClick={() => {
                      setMessage('')
                      setError('')
                      setReloadKey((value) => value + 1)
                    }}
                  >
                    Retry
                  </button>
                </div>
              ) : visibleRecords.length === 0 ? (
                <p className="stm-empty">
                  {records.length === 0
                    ? 'No States added yet.'
                    : 'No States match your search.'}
                </p>
              ) : (
                <table>
                  <colgroup>
                    <col className="stm-code-column" />
                    <col />
                  </colgroup>

                  <thead>
                    <tr>
                      <th scope="col">State Census Code</th>
                      <th scope="col">State Name</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleRecords.map((record) => (
                      <tr
                        key={record.id}
                        className={
                          editing?.id === record.id
                            ? 'stm-selected'
                            : ''
                        }
                      >
                        <td>{record.censusCode}</td>

                        <td>
                          <button
                            type="button"
                            className="stm-record-button"
                            disabled={busy}
                            onClick={() => editRecord(record)}
                            aria-label={`Edit ${record.name}`}
                            aria-pressed={editing?.id === record.id}
                          >
                            {record.name}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="stm-search">
              <label htmlFor="state-search">
                Search State Name
              </label>

              <div className="stm-search-input">
                <svg
                  className="stm-search-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="10.5" cy="10.5" r="6.5" />
                  <path d="m16 16 4.5 4.5" />
                </svg>

                <input
                  id="state-search"
                  type="search"
                  value={searchName}
                  onChange={(event) => setSearchName(event.target.value)}
                  placeholder="Type a State Name..."
                  disabled={loading || loadFailed}
                />
              </div>

              <p className="stm-note" role="status">
                {loading
                  ? 'Loading records...'
                  : loadFailed
                    ? 'Records unavailable.'
                    : `Showing ${visibleRecords.length} of ${records.length} records.`}
              </p>

              <p className="stm-note">
                Click a State Name to edit its details.
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}