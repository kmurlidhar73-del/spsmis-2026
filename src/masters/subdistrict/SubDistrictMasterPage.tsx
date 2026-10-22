import { useEffect, useState } from 'react'

type District = {
  id: string
  name: string
  stateName: string
}

type SubDistrict = {
  id: string
  spsCode: string
  name: string
  censusCode: string
  districtId: string
  remark: string
  districtName?: string
  stateName?: string
}

async function readResponse(response: Response) {
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.message || 'Request failed. Please try again.')
  }

  return response.json()
}

export default function SubDistrictMasterPage() {
  const [districts, setDistricts] = useState<District[]>([])
  const [records, setRecords] = useState<SubDistrict[]>([])
  const [editing, setEditing] = useState<SubDistrict | null>(null)
  const [name, setName] = useState('')
  const [censusCode, setCensusCode] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [remark, setRemark] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadData() {
      setLoading(true)
      setLoadFailed(false)

      try {
        const [districtResponse, SubDistrictResponse] = await Promise.all([
          fetch('/api/districts', { signal: controller.signal }),
          fetch('/api/subdistricts', { signal: controller.signal }),
        ])

        const [districtData, SubDistrictData] = await Promise.all([
          readResponse(districtResponse),
          readResponse(SubDistrictResponse),
        ])

        if (!controller.signal.aborted) {
          setDistricts(districtData)
          setRecords(SubDistrictData)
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
    setDistrictId('')
    setRemark('')
  }

  async function saveRecord() {
    if (!name.trim() || !censusCode.trim() || !districtId) {
      setMessage('Enter Name, Census Code and select a District.')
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
        editing ? `/api/subdistricts/${editing.id}` : '/api/subdistricts',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            censusCode: censusCode.trim(),
            districtId,
            remark: remark.trim(),
          }),
        }
      )

      const saved: SubDistrict = await readResponse(response)
      const district = districts.find(
        (item) => item.id === saved.districtId
      )

      const savedWithNames: SubDistrict = {
        ...saved,
        districtName: district?.name,
        stateName: district?.stateName,
      }

      setRecords((previous) => {
        const updated = editing
          ? previous.map((record) =>
              record.id === saved.id ? savedWithNames : record
            )
          : [...previous, savedWithNames]

        return updated.sort((a, b) =>
          (a.stateName ?? '').localeCompare(b.stateName ?? '') ||
          (a.districtName ?? '').localeCompare(b.districtName ?? '') ||
          a.name.localeCompare(b.name)
        )
      })

      clearForm()
      setMessage(
        editing
          ? 'SubDistrict changes saved to the database.'
          : 'SubDistrict saved to the database.'
      )
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to save SubDistrict.'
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
      <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
        <p>SPS MIS / Administration / Shared Masters</p>
        <h1>SubDistrict Master</h1>

        <section style={panelStyle}>
          <h2 style={{ marginTop: 0 }}>
            {editing ? 'Edit SubDistrict' : 'Add SubDistrict'}
          </h2>

          <form
            style={{ display: 'grid', gap: '18px' }}
            onSubmit={(event) => {
              event.preventDefault()

              if (
                !saving &&
                !loading &&
                !loadFailed &&
                districts.length > 0
              ) {
                void saveRecord()
              }
            }}
          >
            <label>
              SPS Code
              <input
                value={editing?.spsCode ?? 'Generated when saved'}
                readOnly
                style={fieldStyle}
              />
            </label>

            <label>
              Name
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

            <label>
              District
              <select
                value={districtId}
                onChange={(event) => setDistrictId(event.target.value)}
                required
                disabled={loading || loadFailed || saving}
                style={fieldStyle}
              >
                <option value="">Select a District</option>

                {districts.map((district) => (
                  <option key={district.id} value={district.id}>
                    {district.name} — {district.stateName}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Remark
              <textarea
                value={remark}
                onChange={(event) => setRemark(event.target.value)}
                rows={3}
                disabled={saving}
                style={fieldStyle}
              />
            </label>

            {!loading && !loadFailed && districts.length === 0 && (
              <p>Add a District in District Master first.</p>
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
                  saving ||
                  loading ||
                  loadFailed ||
                  districts.length === 0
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
          <h2 style={{ marginTop: 0 }}>Sub-Districts</h2>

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
            <p>No Sub-Districts added yet.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
              }}>
                <thead>
                  <tr>
                    {[
                      'SPS Code',
                      'Name',
                      'Census Code',
                      'District',
                      'Remark',
                      'Action',
                    ].map((heading) => (
                      <th key={heading} style={cellStyle}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {records.map((record) => (
                    <tr key={record.id}>
                      <td style={cellStyle}>{record.spsCode}</td>
                      <td style={cellStyle}>{record.name}</td>
                      <td style={cellStyle}>{record.censusCode}</td>
                      <td style={cellStyle}>
                        {record.districtName} — {record.stateName}
                      </td>
                      <td style={cellStyle}>{record.remark}</td>
                      <td style={cellStyle}>
                        <button
                          type="button"
                          style={buttonStyle}
                          disabled={saving}
                          onClick={() => {
                            setEditing(record)
                            setName(record.name)
                            setCensusCode(record.censusCode)
                            setDistrictId(record.districtId)
                            setRemark(record.remark)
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
  display: 'SubDistrict',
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