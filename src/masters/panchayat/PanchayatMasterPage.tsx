import { useEffect, useState } from 'react'
import { deleteRecord } from '../common/deleteRecord'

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

type PanchayatMasterPageProps = {
  locationId: string
  locationName: string
  locationSpsCode: string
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
  const [searchName, setSearchName] = useState('')

  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const busy = loading || loadFailed || saving

  const selectedBlock = blocks.find((block) => block.id === blockId)

  const availableSubdistricts = subdistricts.filter(
    (subdistrict) =>
      subdistrict.districtId === selectedBlock?.districtId
  )

  const validSelection =
    Boolean(selectedBlock) &&
    availableSubdistricts.some(
      (subdistrict) => subdistrict.id === subdistrictId
    )

  function blockNameFor(record: PanchayatRecord) {
    return (
      blocks.find((block) => block.id === record.blockId)?.name ??
      record.blockName ??
      ''
    )
  }

  const visibleRecords = records
    .filter((record) =>
      record.name
        .toLowerCase()
        .includes(searchName.trim().toLowerCase())
    )
    .sort((a, b) => a.name.localeCompare(b.name))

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
  }, [reloadKey, endpoint])

  function clearForm() {
    setEditing(null)
    setName('')
    setBlockId('')
    setSubdistrictId('')
    setRemark('')
  }

    async function deleteSelected() {
    if (busy || !editing) return

    const result = await deleteRecord(
      `${endpoint}/${encodeURIComponent(editing.id)}`,
      `Panchayat ${editing.name}`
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

  function editRecord(record: PanchayatRecord) {
    if (busy) return

    setEditing(record)
    setName(record.name)
    setBlockId(record.blockId)
    setSubdistrictId(record.subdistrictId)
    setRemark(record.remark)
    clearNotice()
  }

  async function saveRecord() {
    if (busy) return

    if (!name.trim() || !selectedBlock || !validSelection) {
      setError('Enter Panchayat Name and select a Block and matching Sub-District.')
      return
    }

    setSaving(true)
    clearNotice()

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
          ? 'Panchayat changes saved to the database.'
          : 'Panchayat saved to the database.'
      )
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to save Panchayat.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panchayat-master">
      <style>{`
        .panchayat-master {
          padding: 24px 0;
          background: #F5F7F4;
          color: #173A32;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }

        .panchayat-master,
        .panchayat-master * {
          box-sizing: border-box;
        }

        .panchayat-master .pm-container {
          max-width: 1100px;
          margin: 0 auto;
        }

        .panchayat-master .pm-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
          gap: 20px;
          align-items: start;
        }

        .panchayat-master .pm-panel {
          min-width: 0;
          background: #FFFFFF;
          border: 1px solid #B8D3C2;
          border-radius: 12px;
          overflow: hidden;
        }

        .panchayat-master .pm-heading {
          margin: 0;
          padding: 16px 20px;
          background: #226C50;
          color: #E1ECE7;
          border-bottom: 1px solid #226C50;
          font-size: 20px;
        }

        .panchayat-master .pm-body {
          padding: 20px;
        }

        .panchayat-master fieldset {
          min-width: 0;
          border: 0;
          padding: 0;
          margin: 0;
        }

        .panchayat-master .pm-field {
          margin-bottom: 18px;
        }

        .panchayat-master label {
          display: block;
          margin-bottom: 6px;
          font-weight: bold;
        }

        .panchayat-master input,
        .panchayat-master select,
        .panchayat-master textarea {
          display: block;
          width: 100%;
          padding: 11px 12px;
          background: #FFFFFF;
          color: #173A32;
          border: 1px solid #AAB9B0;
          border-radius: 7px;
          font: inherit;
        }

        .panchayat-master input[readonly] {
          background: #F0F5F1;
        }

        .panchayat-master textarea {
          resize: vertical;
        }

        .panchayat-master .pm-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .panchayat-master .pm-button {
          padding: 10px 18px;
          background: #226C50;
          color: #E1ECE7;
          border: 1px solid #226C50;
          border-radius: 7px;
          cursor: pointer;
          font: inherit;
        }

        .panchayat-master .pm-secondary {
          background: #FFFFFF;
          color: #173A32;
        }

        .panchayat-master button:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }

        .panchayat-master .pm-record-window {
          height: 420px;
          overflow: auto;
        }

        .panchayat-master table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          text-align: left;
        }

        .panchayat-master th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #F0F5F1;
        }

        .panchayat-master th,
        .panchayat-master td {
          padding: 11px 16px;
          border-bottom: 1px solid #DFE6DF;
          vertical-align: top;
          overflow-wrap: anywhere;
        }

        .panchayat-master .pm-selected td {
          background: #E8F2EB;
        }

        .panchayat-master .pm-record-button {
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

        .panchayat-master .pm-record-button:hover:not(:disabled) {
          text-decoration: underline;
        }

        .panchayat-master .pm-search {
          padding: 16px 20px;
          border-top: 1px solid #B8D3C2;
          background: #F5F7F4;
        }

        .panchayat-master .pm-note {
          margin: 8px 0 0;
          color: #52665C;
          font-size: 14px;
        }

        .panchayat-master .pm-empty {
          padding: 20px;
        }

        .panchayat-master :is(button, input, select, textarea):focus-visible {
          outline: 3px solid #8BBBA2;
          outline-offset: 2px;
        }

        @media (max-width: 850px) {
          .panchayat-master .pm-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <div className="pm-container">
        <p>SPS MIS / Location / Masters</p>
        <h1>Panchayat Master</h1>

        <p>
          Location: <strong>{locationName}</strong>
          {' | '}Location SPS Code: <strong>{locationSpsCode}</strong>
        </p>

        <div className="pm-layout">
          <form
            className="pm-panel"
            onSubmit={(event) => {
              event.preventDefault()
              void saveRecord()
            }}
          >
            <h2 className="pm-heading">
              {editing ? 'Edit Panchayat' : 'Add Panchayat'}
            </h2>

            <div className="pm-body">
              <fieldset disabled={busy}>
                <div className="pm-field">
                  <label htmlFor="panchayat-sps-code">SPS Code</label>
                  <input
                    id="panchayat-sps-code"
                    value={editing?.spsCode ?? ''}
                    placeholder="Generated when saved"
                    readOnly
                  />
                </div>

                <div className="pm-field">
                  <label htmlFor="panchayat-name">Panchayat Name *</label>
                  <input
                    id="panchayat-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </div>

                <div className="pm-field">
                  <label htmlFor="panchayat-block">Block *</label>
                  <select
                    id="panchayat-block"
                    value={blockId}
                    onChange={(event) => {
                      setBlockId(event.target.value)
                      setSubdistrictId('')
                    }}
                    required
                  >
                    <option value="">Select a Block</option>

                    {blocks.map((block) => (
                      <option key={block.id} value={block.id}>
                        {block.name} — {block.districtName} — {block.stateName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pm-field">
                  <label htmlFor="panchayat-subdistrict">
                    Sub-District *
                  </label>
                  <select
                    id="panchayat-subdistrict"
                    value={subdistrictId}
                    onChange={(event) => setSubdistrictId(event.target.value)}
                    disabled={!selectedBlock}
                    required
                  >
                    <option value="">Select a Sub-District</option>

                    {availableSubdistricts.map((subdistrict) => (
                      <option key={subdistrict.id} value={subdistrict.id}>
                        {subdistrict.name}
                      </option>
                    ))}
                  </select>

                  {selectedBlock && (
                    <p className="pm-note">
                      District: {selectedBlock.districtName}.
                      Only Sub-Districts from this district are listed.
                    </p>
                  )}
                </div>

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

                <div className="pm-field">
                  <label htmlFor="panchayat-remark">Remark</label>
                  <textarea
                    id="panchayat-remark"
                    value={remark}
                    onChange={(event) => setRemark(event.target.value)}
                    rows={3}
                  />
                </div>

                <div className="pm-actions">
                  <button
                    type="submit"
                    className="pm-button"
                    disabled={!validSelection}
                  >
                    {saving
                      ? 'Saving...'
                      : editing
                        ? 'Save Changes'
                        : 'Save'}
                  </button>

                  <button
                    type="button"
                    className="pm-button pm-secondary"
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
                      className="pm-button pm-secondary"
                      disabled={busy}
                      onClick={() => void deleteSelected()}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </fieldset>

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
            className="pm-panel"
            aria-labelledby="panchayat-records-heading"
          >
            <h2 id="panchayat-records-heading" className="pm-heading">
              Saved Panchayats
            </h2>

            <div
              className="pm-record-window"
              role="region"
              aria-label="Saved Panchayat records"
              tabIndex={0}
            >
              {loading ? (
                <p className="pm-empty">Loading Panchayats...</p>
              ) : loadFailed ? (
                <div className="pm-empty">
                  <p>Unable to load records. Check the backend is running.</p>

                  <button
                    type="button"
                    className="pm-button"
                    onClick={() => {
                      clearNotice()
                      setReloadKey((value) => value + 1)
                    }}
                  >
                    Retry
                  </button>
                </div>
              ) : visibleRecords.length === 0 ? (
                <p className="pm-empty">
                  {records.length === 0
                    ? 'No Panchayats added yet.'
                    : 'No Panchayats match your search.'}
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Code</th>
                      <th scope="col">Name</th>
                      <th scope="col">Block</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleRecords.map((record) => (
                      <tr
                        key={record.id}
                        className={
                          editing?.id === record.id ? 'pm-selected' : ''
                        }
                      >
                        <td>{record.spsCode}</td>

                        <td>
                          <button
                            type="button"
                            className="pm-record-button"
                            disabled={busy}
                            onClick={() => editRecord(record)}
                            aria-label={`Edit ${record.name}, ${blockNameFor(record)}`}
                            aria-pressed={editing?.id === record.id}
                          >
                            {record.name}
                          </button>
                        </td>

                        <td>{blockNameFor(record)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="pm-search">
              <label htmlFor="panchayat-search">Search Name</label>

              <input
                id="panchayat-search"
                type="search"
                value={searchName}
                onChange={(event) => setSearchName(event.target.value)}
                placeholder="Type a Panchayat Name..."
                disabled={loading || loadFailed}
              />

              <p className="pm-note" role="status">
                {loading
                  ? 'Loading records...'
                  : loadFailed
                    ? 'Records unavailable.'
                    : `Showing ${visibleRecords.length} of ${records.length} records.`}
              </p>

              <p className="pm-note">
                Click a Name to edit its details.
              </p>
            </div>
          </section>
        </div>
      </div>
    </section>
  )
}