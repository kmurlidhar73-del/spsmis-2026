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
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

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

  async function saveRecord() {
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
        const updated = editing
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
    <main style={{
      minHeight: '100vh',
      padding: '32px 20px',
      background: '#F5F7F4',
      color: '#173A32',
      fontFamily: 'Arial, sans-serif',
    }}>
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        <p>SPS MIS / Administration / Shared Masters</p>
        <h1>State Master</h1>

        <p style={{ lineHeight: 1.6 }}>
          Records are stored in your local SPS MIS database.
          The ST code format remains provisional.
        </p>

        <section style={panelStyle}>
          <h2 style={{ marginTop: 0 }}>
            {editing ? 'Edit state' : 'Add state'}
          </h2>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (!saving && !loading && !loadFailed) {
                void saveRecord()
              }
            }}
            style={{ display: 'grid', gap: '18px' }}
          >
            <label>
              Auto-generated Code
              <input
                value={editing?.code ?? 'Generated when saved'}
                readOnly
                style={fieldStyle}
              />
            </label>

            <label>
              State Name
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

            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
            }}>
              <button
                type="submit"
                disabled={saving || loading || loadFailed}
                style={buttonStyle}
              >
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Save'}
              </button>

              <button
                type="button"
                disabled={saving}
                style={buttonStyle}
                onClick={() => {
                  clearForm()
                  setMessage('')
                }}
              >
                {editing ? 'Cancel edit' : 'Clear'}
              </button>
            </div>

            <p role="status" style={{ margin: 0 }}>
              {message}
            </p>
          </form>
        </section>

        <section style={{ ...panelStyle, marginTop: '24px' }}>
          <h2 style={{ marginTop: 0 }}>States</h2>

          {loading ? (
            <p>Loading states…</p>
          ) : loadFailed ? (
            <>
              <p>Could not load states. Check that the backend is running.</p>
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
            <p>No states added yet.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
              }}>
                <thead>
                  <tr>
                    <th style={cellStyle}>Code</th>
                    <th style={cellStyle}>State Name</th>
                    <th style={cellStyle}>Census Code</th>
                    <th style={cellStyle}>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {records.map((record) => (
                    <tr key={record.id}>
                      <td style={cellStyle}>{record.code}</td>
                      <td style={cellStyle}>{record.name}</td>
                      <td style={cellStyle}>{record.censusCode}</td>
                      <td style={cellStyle}>
                        <button
                          type="button"
                          disabled={saving}
                          style={buttonStyle}
                          onClick={() => {
                            setEditing(record)
                            setName(record.name)
                            setCensusCode(record.censusCode)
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