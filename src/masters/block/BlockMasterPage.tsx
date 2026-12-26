import { useEffect, useState } from 'react'
import { deleteRecord } from '../common/deleteRecord'

type District = {
  id: string
  name: string
  stateName: string
}

type Block = {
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

    throw new Error(
      typeof body?.message === 'string'
        ? body.message
        : 'Request failed. Please try again.'
    )
  }

  return response.json()
}

export default function BlockMasterPage() {
  const [districts, setDistricts] = useState<District[]>([])
  const [records, setRecords] = useState<Block[]>([])
  const [editing, setEditing] = useState<Block | null>(null)

  const [name, setName] = useState('')
  const [censusCode, setCensusCode] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [remark, setRemark] = useState('')
  const [searchName, setSearchName] = useState('')

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const busy = loading || loadFailed || saving
  const cannotSave = busy || districts.length === 0

  function districtNameFor(record: Block) {
    return districts.find((district) => district.id === record.districtId)
      ?.name ?? record.districtName ?? ''
  }

  const visibleRecords = records
    .filter((record) =>
      record.name
        .toLowerCase()
        .includes(searchName.trim().toLowerCase())
    )
    .sort((a, b) =>
      districtNameFor(a).localeCompare(districtNameFor(b)) ||
      a.name.localeCompare(b.name)
    )

  useEffect(() => {
    const controller = new AbortController()

    async function loadData() {
      setLoading(true)
      setLoadFailed(false)

      try {
        const [districtResponse, blockResponse] = await Promise.all([
          fetch('/api/districts', { signal: controller.signal }),
          fetch('/api/blocks', { signal: controller.signal }),
        ])

        const [districtData, blockData] = await Promise.all([
          readResponse(districtResponse),
          readResponse(blockResponse),
        ])

        if (!controller.signal.aborted) {
          setDistricts(districtData)
          setRecords(blockData)
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadFailed(true)
          setError(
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

    async function deleteSelected() {
    if (busy || !editing) return

    const result = await deleteRecord(
      `/api/blocks/${editing.id}`,
      `Block ${editing.name}`
    )

    if (result.status === 'cancelled') return

    if (result.status === 'failed') {
      setError(result.message)
      return
    }

    setRecords((current) =>
      current.filter((record) => record.id !== editing.id)
    )
    clearForm()
    setMessage(result.message)
  }

  function clearNotice() {
    setMessage('')
    setError('')
  }

  function editRecord(record: Block) {
    if (busy) return

    setEditing(record)
    setName(record.name)
    setCensusCode(record.censusCode)
    setDistrictId(record.districtId)
    setRemark(record.remark)
    clearNotice()
  }

  async function saveRecord() {
    if (cannotSave) return

    if (!name.trim() || !censusCode.trim() || !districtId) {
      setError('Enter Block Name, Census Code and select a District.')
      return
    }

    if (!/^\d+$/.test(censusCode.trim())) {
      setError('Census Code must contain digits only.')
      return
    }

    if (!districts.some((district) => district.id === districtId)) {
      setError('Select a valid District.')
      return
    }

    setSaving(true)
    clearNotice()

    try {
      const response = await fetch(
        editing ? `/api/blocks/${editing.id}` : '/api/blocks',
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

      const saved: Block = await readResponse(response)

      const district = districts.find(
        (item) => item.id === saved.districtId
      )

      const savedWithNames: Block = {
        ...saved,
        districtName: district?.name,
        stateName: district?.stateName,
      }

      setRecords((previous) =>
        previous.some((record) => record.id === saved.id)
          ? previous.map((record) =>
              record.id === saved.id ? savedWithNames : record
            )
          : [...previous, savedWithNames]
      )

      clearForm()

      setMessage(
        editing
          ? 'Block changes saved to the database.'
          : 'Block saved to the database.'
      )
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to save Block.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="block-master">
      <style>{`
        .block-master {
          min-height: 100vh;
          padding: 32px 20px;
          background: #F5F7F4;
          color: #173A32;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }

        .block-master,
        .block-master * {
          box-sizing: border-box;
        }

        .block-master .bm-container {
          max-width: 1100px;
          margin: 0 auto;
        }

        .block-master .bm-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
          gap: 20px;
          align-items: start;
        }

        .block-master .bm-panel {
          min-width: 0;
          background: #FFFFFF;
          border: 1px solid #B8D3C2;
          border-radius: 12px;
          overflow: hidden;
        }
.block-master .bm-heading {
  margin: 0;
  padding: 16px 20px;
  background: #226C50;
  color: #E1ECE7;
  border-bottom: 1px solid #226C50;
  font-size: 20px;
}

        .block-master .bm-body {
          padding: 20px;
        }

        .block-master fieldset {
          min-width: 0;
          border: 0;
          padding: 0;
          margin: 0;
        }

        .block-master .bm-field {
          margin-bottom: 18px;
        }

        .block-master label {
          display: block;
          margin-bottom: 6px;
          font-weight: bold;
        }

        .block-master input,
        .block-master select,
        .block-master textarea {
          display: block;
          width: 100%;
          padding: 11px 12px;
          background: #FFFFFF;
          color: #173A32;
          border: 1px solid #AAB9B0;
          border-radius: 7px;
          font: inherit;
        }

        .block-master input[readonly] {
          background: #F0F5F1;
        }

        .block-master textarea {
          resize: vertical;
        }

        .block-master .bm-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .block-master .bm-button {
          padding: 10px 18px;
          background: #226C50;
          color: #FFFFFF;
          border: 1px solid #226C50;
          border-radius: 7px;
          cursor: pointer;
          font: inherit;
        }

        .block-master .bm-secondary {
          background: #FFFFFF;
          color: #173A32;
        }

        .block-master button:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }

        .block-master .bm-record-window {
          height: 420px;
          overflow: auto;
        }

        .block-master table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          text-align: left;
        }

        .block-master th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #F0F5F1;
        }

        .block-master th,
        .block-master td {
          padding: 11px 16px;
          border-bottom: 1px solid #DFE6DF;
          vertical-align: top;
          overflow-wrap: anywhere;
        }

        .block-master .bm-selected td {
          background: #E8F2EB;
        }

        .block-master .bm-record-button {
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

        .block-master .bm-record-button:hover:not(:disabled) {
          text-decoration: underline;
        }

        .block-master .bm-search {
          padding: 16px 20px;
          border-top: 1px solid #B8D3C2;
          background: #F5F7F4;
        }

        .block-master .bm-note {
          margin: 8px 0 0;
          color: #52665C;
          font-size: 14px;
        }

        .block-master .bm-empty {
          padding: 20px;
        }

        .block-master :is(button, input, select, textarea):focus-visible {
          outline: 3px solid #8BBBA2;
          outline-offset: 2px;
        }

        @media (max-width: 850px) {
          .block-master .bm-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <div className="bm-container">
        <p>SPS MIS / Administration / Shared Masters</p>
        <h1>Block Master</h1>

        <div className="bm-layout">
          <form
            className="bm-panel"
            onSubmit={(event) => {
              event.preventDefault()
              void saveRecord()
            }}
          >
            <h2 className="bm-heading">
              {editing ? 'Edit Block' : 'Add Block'}
            </h2>

            <div className="bm-body">
              <fieldset disabled={cannotSave}>
                <div className="bm-field">
                  <label htmlFor="block-sps-code">SPS Code</label>
                  <input
                    id="block-sps-code"
                    value={editing?.spsCode ?? ''}
                    placeholder="Generated when saved"
                    readOnly
                  />
                </div>

                <div className="bm-field">
                  <label htmlFor="block-name">Block Name *</label>
                  <input
                    id="block-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </div>

                <div className="bm-field">
                  <label htmlFor="block-census-code">Census Code *</label>
                  <input
                    id="block-census-code"
                    value={censusCode}
                    onChange={(event) => setCensusCode(event.target.value)}
                    inputMode="numeric"
                    pattern="[0-9]+"
                    required
                  />
                </div>

                <div className="bm-field">
                  <label htmlFor="block-district">District *</label>
                  <select
                    id="block-district"
                    value={districtId}
                    onChange={(event) => setDistrictId(event.target.value)}
                    required
                  >
                    <option value="">
                      {loading ? 'Loading Districts...' : 'Select a District'}
                    </option>

                    {districts.map((district) => (
                      <option key={district.id} value={district.id}>
                        {district.name} — {district.stateName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bm-field">
                  <label htmlFor="block-remark">Remark</label>
                  <textarea
                    id="block-remark"
                    value={remark}
                    onChange={(event) => setRemark(event.target.value)}
                    rows={3}
                  />
                </div>

                <div className="bm-actions">
                  <button type="submit" className="bm-button">
                    {saving
                      ? 'Saving...'
                      : editing
                        ? 'Save Changes'
                        : 'Save'}
                  </button>

                  <button
                    type="button"
                    className="bm-button bm-secondary"
                    onClick={() => {
                      clearForm()
                      clearNotice()
                    }}
                  >
                    {editing ? 'Cancel Edit' : 'Clear'}
                  </button>
                  {editing && (
                    <button
                      type="button"
                      className="bm-button bm-secondary"
                      disabled={busy}
                      onClick={() => void deleteSelected()}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </fieldset>

              {!loading && !loadFailed && districts.length === 0 && (
                <p>Add a District in District Master first.</p>
              )}

              {error && (
                <p role="alert" className="form-alert">
                  {error}
                </p>
              )}
              <p role="status" className="form-ok">
                {message}
              </p>
            </div>
          </form>

          <section
            className="bm-panel"
            aria-labelledby="block-records-heading"
          >
            <h2 id="block-records-heading" className="bm-heading">
              Saved Blocks
            </h2>

            <div
              className="bm-record-window"
              role="region"
              aria-label="Saved Block records"
              tabIndex={0}
            >
              {loading ? (
                <p className="bm-empty">Loading Blocks...</p>
              ) : loadFailed ? (
                <div className="bm-empty">
                  <p>Unable to load records. Check the backend is running.</p>

                  <button
                    type="button"
                    className="bm-button"
                    onClick={() => {
                      clearNotice()
                      setReloadKey((value) => value + 1)
                    }}
                  >
                    Retry
                  </button>
                </div>
              ) : visibleRecords.length === 0 ? (
                <p className="bm-empty">
                  {records.length === 0
                    ? 'No Blocks added yet.'
                    : 'No Blocks match your search.'}
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Census Code</th>
                      <th scope="col">Block Name</th>
                      <th scope="col">District</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleRecords.map((record) => (
                      <tr
                        key={record.id}
                        className={
                          editing?.id === record.id ? 'bm-selected' : ''
                        }
                      >
                        <td>{record.censusCode}</td>

                        <td>
                          <button
                            type="button"
                            className="bm-record-button"
                            disabled={busy}
                            onClick={() => editRecord(record)}
                            aria-label={`Edit ${record.name}, ${districtNameFor(record)}`}
                            aria-pressed={editing?.id === record.id}
                          >
                            {record.name}
                          </button>
                        </td>

                        <td>{districtNameFor(record)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="bm-search">
              <label htmlFor="block-search">Search Block Name</label>

              <input
                id="block-search"
                type="search"
                value={searchName}
                onChange={(event) => setSearchName(event.target.value)}
                placeholder="Type a Block Name..."
                disabled={loading || loadFailed}
              />

              <p className="bm-note" role="status">
                {loading
                  ? 'Loading records...'
                  : loadFailed
                    ? 'Records unavailable.'
                    : `Showing ${visibleRecords.length} of ${records.length} records.`}
              </p>

              <p className="bm-note">
                Click a Block Name to edit its details.
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}