import { useEffect, useState } from 'react'

type StateRecord = {
  id: string
  code: string
  name: string
  censusCode: string
}

async function readResponse(response: Response) {
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.message || 'Request failed. Please try again.')
  }

  return response.json()
}

export default function StateMasterPage() {
  const [records, setRecords] = useState<StateRecord[]>([])
  const [name, setName] = useState('')
  const [censusCode, setCensusCode] = useState('')
  const [editing, setEditing] = useState<StateRecord | null>(null)
  const [searchName, setSearchName] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const busy = saving || loading || loadFailed

  const visibleRecords = records
    .filter((record) =>
      record.name
        .toLowerCase()
        .includes(searchName.trim().toLowerCase())
    )
    .sort((a, b) => a.name.localeCompare(b.name))

  useEffect(() => {
    const controller = new AbortController()

    async function loadStates() {
      setLoading(true)
      setLoadFailed(false)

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
          setMessage(
            error instanceof Error
              ? error.message
              : 'Unable to load states.'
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

  function clearForm() {
    setName('')
    setCensusCode('')
    setEditing(null)
  }

  function editRecord(record: StateRecord) {
    if (busy) return

    setEditing(record)
    setName(record.name)
    setCensusCode(record.censusCode)
    setMessage('')
  }

  async function saveRecord() {
    if (busy) return

    const cleanName = name.trim()
    const cleanCensusCode = censusCode.trim()

    if (!cleanName || !cleanCensusCode) {
      setMessage('Enter both State Name and Census Code.')
      return
    }

    if (!/^\d+$/.test(cleanCensusCode)) {
      setMessage('Census Code must contain digits only.')
      return
    }

    setSaving(true)
    setMessage('')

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

      clearForm()
      setMessage(
        editing
          ? 'State changes saved to the database.'
          : 'State saved to the database.'
      )
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to save. Please try again.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="state-master">
      <style>{`
        .state-master {
          min-height: 100vh;
          padding: 32px 20px;
          background: #F5F7F4;
          color: #173A32;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }
        .state-master * {
          box-sizing: border-box;
        }
        .state-master .stm-container {
          max-width: 1100px;
          margin: 0 auto;
        }
        .state-master .stm-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
          gap: 20px;
          align-items: start;
        }
        .state-master .stm-panel {
          min-width: 0;
          background: #FFFFFF;
          border: 1px solid #B8D3C2;
          border-radius: 12px;
          overflow: hidden;
        }
        .state-master .stm-heading {
          margin: 0;
          padding: 16px 20px;
          background: #E8F2EB;
          border-bottom: 1px solid #B8D3C2;
          font-size: 20px;
        }
        .state-master .stm-body {
          padding: 20px;
        }
        .state-master fieldset {
          min-width: 0;
          border: 0;
          padding: 0;
          margin: 0;
        }
        .state-master .stm-field {
          margin-bottom: 18px;
        }
        .state-master label {
          display: block;
          margin-bottom: 6px;
          font-weight: bold;
        }
        .state-master input {
          display: block;
          width: 100%;
          padding: 11px 12px;
          background: #FFFFFF;
          color: #173A32;
          border: 1px solid #AAB9B0;
          border-radius: 7px;
          font: inherit;
        }
        .state-master input[readonly] {
          background: #F0F5F1;
        }
        .state-master .stm-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }
        .state-master .stm-button {
          padding: 10px 18px;
          background: #226C50;
          color: #FFFFFF;
          border: 1px solid #226C50;
          border-radius: 7px;
          cursor: pointer;
          font: inherit;
        }
        .state-master .stm-secondary {
          background: #FFFFFF;
          color: #173A32;
        }
        .state-master button:disabled {
          cursor: wait;
          opacity: 0.6;
        }
        .state-master .stm-record-window {
          height: 420px;
          overflow: auto;
        }
        .state-master table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          text-align: left;
        }
        .state-master th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #F0F5F1;
        }
        .state-master th,
        .state-master td {
          padding: 11px 16px;
          border-bottom: 1px solid #DFE6DF;
          vertical-align: top;
          overflow-wrap: anywhere;
        }
        .state-master .stm-selected td {
          background: #E8F2EB;
        }
        .state-master .stm-record-button {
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
        .state-master .stm-record-button:hover {
          text-decoration: underline;
        }
        .state-master .stm-search {
          padding: 16px 20px;
          border-top: 1px solid #B8D3C2;
          background: #F5F7F4;
        }
        .state-master .stm-note {
          margin: 8px 0 0;
          color: #52665C;
          font-size: 14px;
        }
        .state-master .stm-empty {
          padding: 20px;
        }
        .state-master :is(button, input):focus-visible {
          outline: 3px solid #8BBBA2;
          outline-offset: 2px;
        }
        @media (max-width: 850px) {
          .state-master .stm-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <div className="stm-container">
        <p>SPS MIS / Administration / Shared Masters</p>
        <h1>State Master</h1>

        <div className="stm-layout">
          <form
            className="stm-panel"
            onSubmit={(event) => {
              event.preventDefault()
              void saveRecord()
            }}
          >
            <h2 className="stm-heading">
              {editing ? 'Edit State' : 'Add State'}
            </h2>

            <div className="stm-body">
              <fieldset disabled={busy}>
                <div className="stm-field">
                  <label htmlFor="state-auto-code">
                    Auto-generated Code
                  </label>
                  <input
                    id="state-auto-code"
                    value={editing?.code ?? ''}
                    placeholder="Generated when saved"
                    readOnly
                  />
                </div>

                <div className="stm-field">
                  <label htmlFor="state-name">State Name *</label>
                  <input
                    id="state-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </div>

                <div className="stm-field">
                  <label htmlFor="state-census-code">
                    State Census Code *
                  </label>
                  <input
                    id="state-census-code"
                    value={censusCode}
                    onChange={(event) => setCensusCode(event.target.value)}
                    inputMode="numeric"
                    pattern="[0-9]+"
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
                    onClick={() => {
                      clearForm()
                      setMessage('')
                    }}
                  >
                    {editing ? 'Cancel Edit' : 'Clear'}
                  </button>
                </div>
              </fieldset>

              <p role="status">{message}</p>
            </div>
          </form>

          <section
            className="stm-panel"
            aria-labelledby="state-records-heading"
          >
            <h2 id="state-records-heading" className="stm-heading">
              Saved States
            </h2>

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
                          editing?.id === record.id ? 'stm-selected' : ''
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
              <label htmlFor="state-search">Search State Name</label>
              <input
                id="state-search"
                type="search"
                value={searchName}
                onChange={(event) => setSearchName(event.target.value)}
                placeholder="Type a State Name..."
                disabled={loading || loadFailed}
              />
              <p className="stm-note" role="status">
                Showing {visibleRecords.length} of {records.length} records.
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