import { useEffect, useState } from 'react'

type District = {
  id: string
  name: string
  stateName: string
}

type Block = {
  id: string
  name: string
  districtId: string
}

type LocationRecord = {
  id: string
  spsCode: string
  name: string
  districtId: string
  blockId: string
  startDate: string | null
  remark: string
  districtName?: string
  blockName?: string
}

async function readResponse(response: Response) {
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.message || 'Request failed. Please try again.')
  }

  return response.json()
}

export default function LocationMasterPage() {
  const [districts, setDistricts] = useState<District[]>([])
  const [blocks, setBlocks] = useState<Block[]>([])
  const [records, setRecords] = useState<LocationRecord[]>([])
  const [editing, setEditing] = useState<LocationRecord | null>(null)

  const [spsCode, setSpsCode] = useState('')
  const [name, setName] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [blockId, setBlockId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [remark, setRemark] = useState('')

  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const availableBlocks = blocks.filter(
    (block) => block.districtId === districtId
  )

  const validSelection = availableBlocks.some(
    (block) => block.id === blockId
  )

  useEffect(() => {
    const controller = new AbortController()

    async function loadData() {
      setLoading(true)
      setLoadFailed(false)

      try {
        const responses = await Promise.all([
          fetch('/api/districts', { signal: controller.signal }),
          fetch('/api/blocks', { signal: controller.signal }),
          fetch('/api/locations', { signal: controller.signal }),
        ])

        const [districtData, blockData, locationData] =
          await Promise.all(responses.map(readResponse))

        if (!controller.signal.aborted) {
          setDistricts(districtData)
          setBlocks(blockData)
          setRecords(locationData)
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
    setSpsCode('')
    setName('')
    setDistrictId('')
    setBlockId('')
    setStartDate('')
    setRemark('')
  }

  async function saveRecord() {
    if (!/^[0-9]{2}$/.test(spsCode)) {
      setMessage('SPS Code must contain exactly two digits.')
      return
    }

    if (!name.trim() || !validSelection) {
      setMessage('Enter Location Name and select its District and Block.')
      return
    }

    setSaving(true)
    setMessage('')

    try {
      const response = await fetch(
        editing ? `/api/locations/${editing.id}` : '/api/locations',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            spsCode,
            name: name.trim(),
            districtId,
            blockId,
            startDate: startDate || null,
            remark: remark.trim(),
          }),
        }
      )

      const saved: LocationRecord = await readResponse(response)

      const savedWithNames: LocationRecord = {
        ...saved,
        districtName: districts.find(
          (district) => district.id === saved.districtId
        )?.name,
        blockName: blocks.find(
          (block) => block.id === saved.blockId
        )?.name,
      }

      setRecords((previous) => {
        const updated = editing
          ? previous.map((record) =>
              record.id === saved.id ? savedWithNames : record
            )
          : [...previous, savedWithNames]

        return updated.sort((a, b) =>
          a.spsCode.localeCompare(b.spsCode)
        )
      })

      clearForm()
      setMessage(
        editing
          ? 'Location changes saved to the database.'
          : 'Location saved to the database.'
      )
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to save Location.'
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
        <h1>Location Master</h1>

        <section style={panelStyle}>
          <h2 style={{ marginTop: 0 }}>
            {editing ? 'Edit Location' : 'Add Location'}
          </h2>

          <form
            style={{ display: 'grid', gap: '18px' }}
            onSubmit={(event) => {
              event.preventDefault()
              if (!saving && !loading && !loadFailed) {
                void saveRecord()
              }
            }}
          >
            <label>
              SPS Code
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{2}"
                maxLength={2}
                placeholder="Example: 01"
                value={spsCode}
                onChange={(event) => setSpsCode(event.target.value)}
                required
                disabled={saving}
                style={fieldStyle}
              />
            </label>

            <label>
              Location Name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                disabled={saving}
                style={fieldStyle}
              />
            </label>

            <label>
              District
              <select
                value={districtId}
                onChange={(event) => {
                  setDistrictId(event.target.value)
                  setBlockId('')
                }}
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
              Block
              <select
                value={blockId}
                onChange={(event) => setBlockId(event.target.value)}
                required
                disabled={
                  loading || loadFailed || saving || !districtId
                }
                style={fieldStyle}
              >
                <option value="">Select a Block</option>
                {availableBlocks.map((block) => (
                  <option key={block.id} value={block.id}>
                    {block.name}
                  </option>
                ))}
              </select>
            </label>

            {!loading && !loadFailed && districts.length === 0 && (
              <p>Add a District in District Master first.</p>
            )}

            {!loading &&
              !loadFailed &&
              districtId &&
              availableBlocks.length === 0 && (
                <p>Add a Block for the selected District first.</p>
              )}

            <label>
              Location Start Date
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                disabled={saving}
                style={fieldStyle}
              />
            </label>

            <label>
              Remark
              <textarea
                rows={3}
                value={remark}
                onChange={(event) => setRemark(event.target.value)}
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
                style={buttonStyle}
                disabled={
                  saving || loading || loadFailed || !validSelection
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
          <h2 style={{ marginTop: 0 }}>Locations</h2>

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
            <p>No Locations added yet.</p>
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
                      'Location Name',
                      'District',
                      'Block',
                      'Location Start Date',
                      'Remark',
                      'Action',
                    ].map((heading) => (
                      <th key={heading} style={cellStyle}>{heading}</th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {records.map((record) => (
                    <tr key={record.id}>
                      <td style={cellStyle}>{record.spsCode}</td>
                      <td style={cellStyle}>{record.name}</td>
                      <td style={cellStyle}>{record.districtName}</td>
                      <td style={cellStyle}>{record.blockName}</td>
                      <td style={cellStyle}>{record.startDate ?? '—'}</td>
                      <td style={cellStyle}>{record.remark}</td>
                      <td style={cellStyle}>
                        <button
                          type="button"
                          style={buttonStyle}
                          disabled={saving}
                          onClick={() => {
                            setEditing(record)
                            setSpsCode(record.spsCode)
                            setName(record.name)
                            setDistrictId(record.districtId)
                            setBlockId(record.blockId)
                            setStartDate(record.startDate ?? '')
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