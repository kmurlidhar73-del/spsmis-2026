import { useEffect, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'

type Funder = {
  id: string
  spsCode: string
  name: string
  shortName: string
}

async function readResponse(response: Response) {
  const data = await response.json().catch(() => null)

  if (!response.ok || data === null) {
    throw new Error(data?.message || 'Unable to complete the request.')
  }

  return data
}

export default function FunderMasterPage() {
  const [records, setRecords] = useState<Funder[]>([])
  const [name, setName] = useState('')
  const [shortName, setShortName] = useState('')
  const [editing, setEditing] = useState<Funder | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const response = await fetch('/api/funders', {
          signal: controller.signal,
        })
        const data: Funder[] = await readResponse(response)

        if (!controller.signal.aborted) {
          setRecords(data)
        }
      } catch (error) {
        if (controller.signal.aborted) return

        setLoadFailed(true)
        setError(
          error instanceof Error ? error.message : 'Unable to load Funders.'
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [])

  function clearForm() {
    setName('')
    setShortName('')
    setEditing(null)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || loading || loadFailed) return

    if (!name.trim() || !shortName.trim()) {
      setError('Enter Funder Name and Funder Short Name.')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        editing
          ? `/api/funders/${encodeURIComponent(editing.id)}`
          : '/api/funders',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            shortName: shortName.trim(),
          }),
        }
      )

      const saved: Funder = await readResponse(response)

      setRecords((current) =>
        [
          ...current.filter((record) => record.id !== saved.id),
          saved,
        ].sort((a, b) => a.name.localeCompare(b.name))
      )

      clearForm()
      setMessage(`Funder saved successfully. SPS Code: ${saved.spsCode}`)
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to save Funder.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#F5F7F4',
        color: '#173A32',
        fontFamily: 'Arial, sans-serif',
        padding: '32px 20px',
      }}
    >
      <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
        <p>SPS MIS / Administration / Shared Masters</p>
        <h1>Funder Master</h1>

        {loading && <p role="status">Loading Funders...</p>}
        {error && <p role="alert" style={{ color: '#A12222' }}>{error}</p>}
        {message && <p role="status">{message}</p>}
        {loadFailed && <p>Check the backend, then refresh this page.</p>}

        <form onSubmit={save} style={panelStyle}>
          <h2>{editing ? 'Edit Funder' : 'Add Funder'}</h2>

          <fieldset
            disabled={loading || loadFailed || saving}
            style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '20px',
              }}
            >
              <label>
                SPS Code
                <input
                  readOnly
                  value={editing?.spsCode || 'Generated automatically on save'}
                  style={fieldStyle}
                />
              </label>

              <label>
                Funder Name *
                <input
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  style={fieldStyle}
                />
              </label>

              <label>
                Funder Short Name *
                <input
                  required
                  value={shortName}
                  onChange={(event) => setShortName(event.target.value)}
                  style={fieldStyle}
                />
              </label>
            </div>

            <div
              style={{
                display: 'flex',
                gap: '12px',
                marginTop: '24px',
              }}
            >
              <button type="submit" style={buttonStyle}>
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save'}
              </button>

              <button
                type="button"
                style={buttonStyle}
                onClick={() => {
                  clearForm()
                  setError('')
                  setMessage('')
                }}
              >
                {editing ? 'Cancel Edit' : 'Clear'}
              </button>
            </div>
          </fieldset>
        </form>

        <h2>Saved Funders</h2>

        {!loading && !loadFailed && records.length === 0 && (
          <p>No Funders have been added yet.</p>
        )}

        {records.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                background: '#FFFFFF',
              }}
            >
              <thead>
                <tr>
                  {['SPS Code', 'Funder Name', 'Funder Short Name', 'Action']
                    .map((heading) => (
                      <th key={heading} style={cellStyle}>{heading}</th>
                    ))}
                </tr>
              </thead>

              <tbody>
                {records.map((record) => (
                  <tr key={record.id}>
                    <td style={cellStyle}>{record.spsCode}</td>
                    <td style={cellStyle}>{record.name}</td>
                    <td style={cellStyle}>{record.shortName}</td>
                    <td style={cellStyle}>
                      <button
                        type="button"
                        disabled={saving}
                        style={buttonStyle}
                        onClick={() => {
                          setEditing(record)
                          setName(record.name)
                          setShortName(record.shortName)
                          setError('')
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
      </div>
    </main>
  )
}

const panelStyle: CSSProperties = {
  background: '#FFFFFF',
  padding: '24px',
  border: '1px solid #DFE6DF',
  borderRadius: '12px',
}

const fieldStyle: CSSProperties = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  padding: '12px',
  marginTop: '8px',
  border: '1px solid #AAB9B0',
  borderRadius: '8px',
  background: '#FFFFFF',
  color: '#173A32',
  fontSize: '16px',
}

const buttonStyle: CSSProperties = {
  padding: '10px 16px',
  background: '#226C50',
  color: '#FFFFFF',
  border: 0,
  borderRadius: '8px',
  cursor: 'pointer',
}

const cellStyle: CSSProperties = {
  padding: '12px',
  borderBottom: '1px solid #DFE6DF',
  textAlign: 'left',
}