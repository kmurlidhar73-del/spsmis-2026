import { useEffect, useState } from 'react'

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
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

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
          setMessage(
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

  async function saveRecord() {
    if (!name.trim() || !censusCode.trim() || !stateId) {
      setMessage('Enter District Name, Census Code and select a State.')
      return
    }

    if (!/^\d+$/.test(censusCode.trim())) {
      setMessage('Census Code must contain digits only.')
      return
    }

    setSaving(true)
    setMessage('')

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

      setRecords((previous) => {
        const updated = editing
          ? previous.map((record) =>
              record.id === saved.id ? saved : record
            )
          : [...previous, saved]

        return updated.sort((a, b) =>
          (a.stateName ?? '').localeCompare(b.stateName ?? '') ||
          a.name.localeCompare(b.name)
        )
      })

      clearForm()
      setMessage(
        editing
          ? 'District changes saved to the database.'
          : 'District saved to the database.'
      )
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to save district.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main style={{
      minHeight: '100vh',
      padding: '32px 20px',
      background: '#F5F7F4',
      color: '#173A32',
      fontFamily: 'Arial, sans-serif',
    }}>
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        <p>SPS MIS / Administration / Shared Masters</p>
        <h1>District Master</h1>

        <p style={{ lineHeight: 1.6 }}>
          Each district is linked to a State Master record.
          The DT code format remains provisional.
        </p>

        <section style={panelStyle}>
          <h2 style={{ marginTop: 0 }}>
            {editing ? 'Edit district' : 'Add district'}
          </h2>

          <form
            style={{ display: 'grid', gap: '18px' }}
            onSubmit={(event) => {
              event.preventDefault()
              if (!saving && !loading && !loadFailed && states.length > 0) {
                void saveRecord()
              }
            }}
          >
            <label>
              Auto-generated District Code
              <input
                value={editing?.code ?? 'Generated when saved'}
                readOnly
                style={fieldStyle}
              />
            </label>

            <label>
              State
              <select
                value={stateId}
                onChange={(event) => setStateId(event.target.value)}
                required
                disabled={loading || loadFailed || saving}
                style={fieldStyle}
              >
                <option value="">Select a State</option>
                {states.map((state) => (
                  <option key={state.id} value={state.id}>
                    {state.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              District Name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                disabled={saving}
                style={fieldStyle}
              />
            </label>

            <label>
              Census Code
              <input
                value={censusCode}
                onChange={(event) => setCensusCode(event.target.value)}
                inputMode="numeric"
                required
                disabled={saving}
                style={fieldStyle}
              />
            </label>

            {!loading && !loadFailed && states.length === 0 && (
              <p>Add a state in State Master before adding districts.</p>
            )}

            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
            }}>
              <button
                type="submit"
                style={buttonStyle}
                disabled={
                  saving || loading || loadFailed || states.length === 0
                }
              >
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Save'}
              </button>

              <button
                type="button"
                style={buttonStyle}
                disabled={saving}
                onClick={() => {
                  clearForm()
                  setMessage('')
                }}
              >
                {editing ? 'Cancel edit' : 'Clear'}
              </button>
            </div>

            <p role="status" style={{ margin: 0 }}>{message}</p>
          </form>
        </section>

        <section style={{ ...panelStyle, marginTop: '24px' }}>
          <h2 style={{ marginTop: 0 }}>Districts</h2>

          {loading ? (
            <p>Loading records…</p>
          ) : loadFailed ? (
            <>
              <p>Unable to load records. Check the backend is running.</p>
              <button
                type="button"
                style={buttonStyle}
                onClick={() => {
                  setMessage('')
                  setReloadKey((value) => value + 1)
                }}
              >
                Retry
              </button>
            </>
          ) : records.length === 0 ? (
            <p>No districts added yet.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
              }}>
                <thead>
                  <tr>
                    {['Code', 'District Name', 'Census Code', 'State', 'Action']
                      .map((heading) => (
                        <th key={heading} style={cellStyle}>{heading}</th>
                      ))}
                  </tr>
                </thead>

                <tbody>
                  {records.map((record) => (
                    <tr key={record.id}>
                      <td style={cellStyle}>{record.code}</td>
                      <td style={cellStyle}>{record.name}</td>
                      <td style={cellStyle}>{record.censusCode}</td>
                      <td style={cellStyle}>{record.stateName}</td>
                      <td style={cellStyle}>
                        <button
                          type="button"
                          style={buttonStyle}
                          disabled={saving}
                          onClick={() => {
                            setEditing(record)
                            setName(record.name)
                            setCensusCode(record.censusCode)
                            setStateId(record.stateId)
                            setMessage('')
                          }}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}

const panelStyle = {
  background: '#FFFFFF',
  padding: '24px',
  border: '1px solid #DFE6DF',
  borderRadius: '12px',
}

const fieldStyle = {
  display: 'block',
  width: '100%',
  padding: '12px',
  marginTop: '8px',
  border: '1px solid #AAB9B0',
  borderRadius: '8px',
  background: '#FFFFFF',
  color: '#173A32',
}

const buttonStyle = {
  padding: '10px 16px',
  background: '#226C50',
  color: '#FFFFFF',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
}

const cellStyle = {
  padding: '12px',
  borderBottom: '1px solid #DFE6DF',
}