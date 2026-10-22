import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'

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
  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.message || 'Unable to complete the request.')
  }

  return data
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
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const endpoint =
    `/api/locations/${encodeURIComponent(locationId)}/villages`

  const selectedPanchayat = panchayats.find(
    (panchayat) => panchayat.id === form.panchayatId
  )

  useEffect(() => {
    const controller = new AbortController()

    setLoading(true)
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
            fetch(
            `/api/locations/${encodeURIComponent(locationId)}/panchayats`,
            { signal: controller.signal }
          )
            .then(readResponse),
        ])

        if (controller.signal.aborted) return

        setVillages(villageData)
        setPanchayats(panchayatData)
      } catch (error) {
        if (controller.signal.aborted) return

        setError(
          error instanceof Error ? error.message : 'Unable to load data.'
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [endpoint])

  function resetForm() {
    setForm(emptyForm)
    setEditingId('')
    setEditingCode('')
  }

  function editVillage(village: Village) {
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

  async function saveVillage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        editingId
          ? `${endpoint}/${encodeURIComponent(editingId)}`
          : endpoint,
        {
          method: editingId ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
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

  if (loading) {
    return <p role="status">Loading Village Master...</p>
  }

  return (
    <section aria-labelledby="village-heading">
      <h2 id="village-heading">Village Master</h2>
      <p>
        Location: <strong>{locationName}</strong>
        {' | '}Location SPS Code: <strong>{locationSpsCode}</strong>
      </p>

      {error && <p role="alert" style={{ color: '#A12222' }}>{error}</p>}
      {message && <p role="status">{message}</p>}

      <form onSubmit={saveVillage} style={panelStyle}>
        <fieldset
          disabled={saving}
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
          <div style={gridStyle}>
            <label>
              Village SPS Code
              <input
                readOnly
                value={editingCode || 'Generated automatically on save'}
                style={fieldStyle}
              />
            </label>

            <label>
              Village Name *
              <input
                required
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                style={fieldStyle}
              />
            </label>

            <label>
              Census Code *
              <input
                required
                inputMode="numeric"
                pattern="[0-9]+"
                value={form.censusCode}
                onChange={(event) =>
                  setForm({ ...form, censusCode: event.target.value })
                }
                style={fieldStyle}
              />
            </label>

            <label>
              Panchayat *
              <select
                required
                value={form.panchayatId}
                onChange={(event) =>
                  setForm({ ...form, panchayatId: event.target.value })
                }
                style={fieldStyle}
              >
                <option value="">Select Panchayat</option>
                {panchayats.map((panchayat) => (
                  <option key={panchayat.id} value={panchayat.id}>
                    {panchayat.name} — {panchayat.blockName}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Sub-District
              <input
                readOnly
                value={selectedPanchayat?.subdistrictName || ''}
                style={fieldStyle}
              />
            </label>

            <label>
              Latitude
              <input
                type="number"
                min="-90"
                max="90"
                step="0.000001"
                value={form.latitude}
                onChange={(event) =>
                  setForm({ ...form, latitude: event.target.value })
                }
                style={fieldStyle}
              />
            </label>

            <label>
              Longitude
              <input
                type="number"
                min="-180"
                max="180"
                step="0.000001"
                value={form.longitude}
                onChange={(event) =>
                  setForm({ ...form, longitude: event.target.value })
                }
                style={fieldStyle}
              />
            </label>
          </div>

          <label style={{ display: 'block', marginTop: '20px' }}>
            Remark
            <textarea
              rows={3}
              value={form.remark}
              onChange={(event) =>
                setForm({ ...form, remark: event.target.value })
              }
              style={fieldStyle}
            />
          </label>

          <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
            <button type="submit" style={buttonStyle}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Save Village'}
            </button>
            <button
              type="button"
              onClick={resetForm}
              style={buttonStyle}
            >
              {editingId ? 'Cancel Edit' : 'Clear'}
            </button>
          </div>
        </fieldset>
      </form>

      <h3>Saved Villages</h3>

      {villages.length === 0 ? (
        <p>No villages have been added to this Location yet.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={cellStyle}>SPS Code</th>
                <th style={cellStyle}>Village Name</th>
                <th style={cellStyle}>Census Code</th>
                <th style={cellStyle}>Panchayat</th>
                <th style={cellStyle}>Action</th>
              </tr>
            </thead>
            <tbody>
              {villages.map((village) => (
                <tr key={village.id}>
                  <td style={cellStyle}>{village.spsCode}</td>
                  <td style={cellStyle}>{village.name}</td>
                  <td style={cellStyle}>{village.censusCode}</td>
                  <td style={cellStyle}>
                    {panchayats.find(
                      (panchayat) => panchayat.id === village.panchayatId
                    )?.name || 'Unavailable'}
                  </td>
                  <td style={cellStyle}>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => editVillage(village)}
                      style={buttonStyle}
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
  )
}

const panelStyle: CSSProperties = {
  padding: '24px',
  background: '#FFFFFF',
  border: '1px solid #DFE6DF',
  borderRadius: '12px',
}

const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: '20px',
}

const fieldStyle: CSSProperties = {
  display: 'block',
  width: '100%',
  marginTop: '8px',
  padding: '12px',
  border: '1px solid #AAB9B0',
  borderRadius: '8px',
  fontSize: '16px',
  background: '#FFFFFF',
  color: '#173A32',
  boxSizing: 'border-box',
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