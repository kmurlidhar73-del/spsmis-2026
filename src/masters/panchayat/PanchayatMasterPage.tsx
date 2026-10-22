import { useEffect, useState } from 'react'

type BlockRecord = {
  id: string
  name: string
  districtId: string
  districtName: string
  stateName: string
}

type SubDistrictRecord = {
  id: string
  name: string
  districtId: string
}

type PanchayatRecord = {
  id: string
  spsCode: string
  name: string
  districtId: string
  blockId: string
  subdistrictId: string
  remark: string
  blockName?: string
  subdistrictName?: string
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

type PanchayatMasterPageProps = {
  locationId: string
  locationName: string
  locationSpsCode: string
}

export default function PanchayatMasterPage({
  locationId,
  locationName,
  locationSpsCode,
}: PanchayatMasterPageProps) {
  const endpoint =
    `/api/locations/${encodeURIComponent(locationId)}/panchayats`
  const [blocks, setBlocks] = useState<BlockRecord[]>([])
  const [subdistricts, setSubdistricts] = useState<SubDistrictRecord[]>([])
  const [records, setRecords] = useState<PanchayatRecord[]>([])

  const [editing, setEditing] = useState<PanchayatRecord | null>(null)
  const [name, setName] = useState('')
  const [blockId, setBlockId] = useState('')
  const [subdistrictId, setSubdistrictId] = useState('')
  const [remark, setRemark] = useState('')

  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const selectedBlock = blocks.find((block) => block.id === blockId)

  const availableSubdistricts = subdistricts.filter(
    (subdistrict) =>
      subdistrict.districtId === selectedBlock?.districtId
  )

  const validSelection = availableSubdistricts.some(
    (subdistrict) => subdistrict.id === subdistrictId
  )

  useEffect(() => {
    const controller = new AbortController()

    async function loadData() {
      setLoading(true)
      setLoadFailed(false)

      try {
        const responses = await Promise.all([
          fetch('/api/blocks', { signal: controller.signal }),
          fetch('/api/subdistricts', { signal: controller.signal }),
          fetch(endpoint, { signal: controller.signal }),
        ])

        const [blockData, subdistrictData, panchayatData] =
          await Promise.all(responses.map(readResponse))

        if (!controller.signal.aborted) {
          setBlocks(blockData)
          setSubdistricts(subdistrictData)
          setRecords(panchayatData)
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
    }, [reloadKey, endpoint])

  function clearForm() {
    setEditing(null)
    setName('')
    setBlockId('')
    setSubdistrictId('')
    setRemark('')
  }

  async function saveRecord() {
    if (!name.trim() || !selectedBlock || !validSelection) {
      setMessage(
        'Enter Panchayat Name and select a Block and matching Sub-District.'
      )
      return
    }

    setSaving(true)
    setMessage('')

    try {
      const response = await fetch(
                editing
          ? `${endpoint}/${encodeURIComponent(editing.id)}`
          : endpoint,
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            blockId,
            subdistrictId,
            remark: remark.trim(),
          }),
        }
      )

      const saved: PanchayatRecord = await readResponse(response)

      const savedBlock = blocks.find(
        (block) => block.id === saved.blockId
      )
      const savedSubdistrict = subdistricts.find(
        (subdistrict) => subdistrict.id === saved.subdistrictId
      )

      const savedWithNames: PanchayatRecord = {
        ...saved,
        blockName: savedBlock?.name,
        subdistrictName: savedSubdistrict?.name,
        districtName: savedBlock?.districtName,
        stateName: savedBlock?.stateName,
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
          ? 'Panchayat changes saved to the database.'
          : 'Panchayat saved to the database.'
      )
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to save Panchayat.'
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
        <p>SPS MIS / Location / Masters</p>
        <h1>Panchayat Master</h1>
        <p>
          Location: <strong>{locationName}</strong>
          {' | '}Location SPS Code: <strong>{locationSpsCode}</strong>
        </p>

        <section style={panelStyle}>
          <h2 style={{ marginTop: 0 }}>
            {editing ? 'Edit Panchayat' : 'Add Panchayat'}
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
                value={editing?.spsCode ?? 'Generated when saved'}
                readOnly
                style={fieldStyle}
              />
            </label>

            <label>
              Panchayat Name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                disabled={saving}
                style={fieldStyle}
              />
            </label>

            <label>
              Block
              <select
                value={blockId}
                onChange={(event) => {
                  setBlockId(event.target.value)
                  setSubdistrictId('')
                }}
                required
                disabled={loading || loadFailed || saving}
                style={fieldStyle}
              >
                <option value="">Select a Block</option>
                {blocks.map((block) => (
                  <option key={block.id} value={block.id}>
                    {block.name} — {block.districtName} — {block.stateName}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Sub-District
              <select
                value={subdistrictId}
                onChange={(event) => setSubdistrictId(event.target.value)}
                required
                disabled={
                  loading || loadFailed || saving || !selectedBlock
                }
                style={fieldStyle}
              >
                <option value="">Select a Sub-District</option>
                {availableSubdistricts.map((subdistrict) => (
                  <option key={subdistrict.id} value={subdistrict.id}>
                    {subdistrict.name}
                  </option>
                ))}
              </select>
            </label>

            {selectedBlock && (
              <p style={{ margin: 0 }}>
                District: {selectedBlock.districtName}.
                Only Sub-Districts from this district are listed.
              </p>
            )}

            {!loading && !loadFailed && blocks.length === 0 && (
              <p>Add a Block in Block Master first.</p>
            )}

            {!loading &&
              !loadFailed &&
              selectedBlock &&
              availableSubdistricts.length === 0 && (
                <p>
                  Add a Sub-District for this district in
                  Sub-District Master first.
                </p>
              )}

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
          <h2 style={{ marginTop: 0 }}>Panchayats</h2>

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
            <p>No Panchayats added yet.</p>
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
                      'Panchayat Name',
                      'Block',
                      'Sub-District',
                      'District',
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
                      <td style={cellStyle}>{record.blockName}</td>
                      <td style={cellStyle}>{record.subdistrictName}</td>
                      <td style={cellStyle}>{record.districtName}</td>
                      <td style={cellStyle}>{record.remark}</td>
                      <td style={cellStyle}>
                        <button
                          type="button"
                          style={buttonStyle}
                          disabled={saving}
                          onClick={() => {
                            setEditing(record)
                            setName(record.name)
                            setBlockId(record.blockId)
                            setSubdistrictId(record.subdistrictId)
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