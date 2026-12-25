import { useEffect, useState } from 'react'

type Program = {
  id: string
  code: string
  name: string
  status: string
}

async function readJson(response: Response) {
  const text = await response.text()
  let data: unknown = null

  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }

  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'message' in data
        ? String((data as { message: unknown }).message)
        : 'The request failed.'

    throw new Error(message)
  }

  return data
}

const boxStyle = {
  marginTop: '20px',
  border: '1px solid #B8D3C2',
  borderRadius: '8px',
  padding: '12px',
} as const

const buttonStyle = {
  padding: '6px 12px',
  background: '#226C50',
  color: '#E1ECE7',
  border: '1px solid #226C50',
  borderRadius: '6px',
  cursor: 'pointer',
  font: 'inherit',
} as const

const overlayStyle = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(23, 58, 50, 0.45)',
  zIndex: 1000,
  display: 'grid',
  placeItems: 'center',
} as const

const windowStyle = {
  width: 'min(560px, 94vw)',
  maxHeight: '80vh',
  display: 'flex',
  flexDirection: 'column',
  background: '#FFFFFF',
  border: '1px solid #226C50',
  borderRadius: '10px',
  overflow: 'hidden',
} as const

// Programs that run at ONE Location. Shown under the Location form
// once the Location is saved (a new Location is saved first).
export default function LocationPrograms({
  locationId,
}: {
  locationId: string
}) {
  const [all, setAll] = useState<Program[]>([])
  const [mapped, setMapped] = useState<Program[]>([])
  const [picking, setPicking] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    try {
      const [programs, current] = await Promise.all([
        fetch('/api/programs').then(readJson),
        fetch(`/api/locations/${locationId}/programs`).then(readJson),
      ])

      setAll(programs as Program[])
      setMapped(current as Program[])
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Load failed.')
    }
  }

  useEffect(() => {
    setMessage('')
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationId])

  async function add(program: Program) {
    setBusy(true)
    setMessage('')

    try {
      await fetch(`/api/locations/${locationId}/programs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ programId: program.id }),
      }).then(readJson)

      setPicking(false)
      await load()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Add failed.')
    } finally {
      setBusy(false)
    }
  }

  async function remove(program: Program) {
    if (!window.confirm(`Remove ${program.name} from this Location?`)) return

    setBusy(true)
    setMessage('')

    try {
      await fetch(
        `/api/locations/${locationId}/programs/${program.id}`,
        { method: 'DELETE' }
      ).then(readJson)

      await load()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Remove failed.')
    } finally {
      setBusy(false)
    }
  }

  const mappedIds = new Set(mapped.map((item) => item.id))
  const available = all.filter((item) => !mappedIds.has(item.id))

  return (
    <div style={boxStyle}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '8px',
        }}
      >
        <strong>Programs at this Location</strong>
        <button
          type="button"
          style={buttonStyle}
          disabled={busy || available.length === 0}
          onClick={() => setPicking(true)}
        >
          + ADD Program
        </button>
      </div>

      {mapped.length === 0 ? (
        <p>No Program is mapped to this Location yet.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {mapped.map((program) => (
            <li
              key={program.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '6px 0',
                borderTop: '1px solid #E1ECE7',
              }}
            >
              <span>{program.name}</span>
              <button
                type="button"
                style={{ ...buttonStyle, background: '#FFFFFF', color: '#226C50' }}
                disabled={busy}
                onClick={() => void remove(program)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      {message && <p role="alert">{message}</p>}

      {picking && (
        <div style={overlayStyle}>
          <div style={windowStyle}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px',
                background: '#226C50',
                color: '#E1ECE7',
              }}
            >
              <strong>Program Master</strong>
              <button
                type="button"
                style={{ ...buttonStyle, background: '#FFFFFF', color: '#226C50' }}
                onClick={() => setPicking(false)}
              >
                Close
              </button>
            </div>

            <div style={{ overflow: 'auto', padding: '12px' }}>
              {available.length === 0 ? (
                <p>All Programs are already mapped to this Location.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left', padding: '6px' }}>
                        Program
                      </th>
                      <th style={{ textAlign: 'left', padding: '6px' }}>
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {available.map((program) => (
                      <tr key={program.id}>
                        <td style={{ padding: '6px', borderTop: '1px solid #E1ECE7' }}>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void add(program)}
                            style={{
                              background: 'none',
                              border: 0,
                              padding: 0,
                              color: '#226C50',
                              textDecoration: 'underline',
                              cursor: 'pointer',
                              font: 'inherit',
                            }}
                          >
                            {program.name}
                          </button>
                        </td>
                        <td style={{ padding: '6px', borderTop: '1px solid #E1ECE7' }}>
                          {program.status === 'Active' ? 'Running' : 'Future'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
