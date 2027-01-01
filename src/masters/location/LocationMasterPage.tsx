import { useEffect, useState } from 'react'
import LocationPrograms from './LocationPrograms'
import { deleteRecord } from '../common/deleteRecord'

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
  shortName?: string | null
  districtId: string
  blockId: string
  startDate: string | null
  federationId: string | null
  remark: string
  districtName?: string
  blockName?: string
  federationName?: string | null
}

type Federation = {
  id: string
  name: string
  districtId: string
  blockId: string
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

export default function LocationMasterPage() {
  const [districts, setDistricts] = useState<District[]>([])
  const [blocks, setBlocks] = useState<Block[]>([])
  const [federations, setFederations] = useState<Federation[]>([])
  const [records, setRecords] = useState<LocationRecord[]>([])
  const [editing, setEditing] = useState<LocationRecord | null>(null)

  const [spsCode, setSpsCode] = useState('')
  const [name, setName] = useState('')
  const [shortName, setShortName] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [blockId, setBlockId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [federationId, setFederationId] = useState('')
  const [remark, setRemark] = useState('')
  const [searchName, setSearchName] = useState('')

  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const busy = loading || loadFailed || saving

  const availableBlocks = blocks.filter(
    (block) => block.districtId === districtId
  )

  // Only the Federations of the chosen District and Block.
  const availableFederations = federations.filter(
    (federation) =>
      federation.districtId === districtId && federation.blockId === blockId
  )

  const validSelection =
    districts.some((district) => district.id === districtId) &&
    availableBlocks.some((block) => block.id === blockId) &&
    availableFederations.some((federation) => federation.id === federationId)

  const visibleRecords = records
    .filter((record) =>
      record.name
        .toLowerCase()
        .includes(searchName.trim().toLowerCase())
    )
    .sort((a, b) => a.spsCode.localeCompare(b.spsCode))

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
          fetch('/api/federations', { signal: controller.signal }),
        ])

        const [districtData, blockData, locationData, federationData] =
          await Promise.all(responses.map(readResponse))

        if (!controller.signal.aborted) {
          setDistricts(districtData)
          setBlocks(blockData)
          setRecords(locationData)
          setFederations(federationData)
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
    setSpsCode('')
    setName('')
    setShortName('')
    setDistrictId('')
    setBlockId('')
    setStartDate('')
    setFederationId('')
    setRemark('')
  }

    async function deleteSelected() {
    if (busy || !editing) return

    const result = await deleteRecord(
      `/api/locations/${editing.id}`,
      `Location ${editing.name}`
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

  function editRecord(record: LocationRecord) {
    if (busy) return

    setEditing(record)
    setSpsCode(record.spsCode)
    setName(record.name)
    setShortName(record.shortName ?? '')
    setDistrictId(record.districtId)
    setBlockId(record.blockId)
    setStartDate(record.startDate ?? '')
    setFederationId(record.federationId ?? '')
    setRemark(record.remark)
    clearNotice()
  }

  async function saveRecord() {
    if (busy) return

    if (!/^[0-9]{2}$/.test(spsCode)) {
      setError('SPS Code must contain exactly two digits.')
      return
    }

    if (!name.trim() || !districtId || !blockId) {
      setError('Enter Location Name and select its District and Block.')
      return
    }

    if (!validSelection) {
      setError(
        availableFederations.length === 0
          ? 'Add a Federation for this Block in the Federation Master first.'
          : 'Select the Federation of this Location.'
      )
      return
    }

    if (!/^[A-Z0-9]{2,6}$/.test(shortName.trim().toUpperCase())) {
      setError('Enter a Short Name of 2 to 6 letters or digits (for example BPS).')
      return
    }

    setSaving(true)
    clearNotice()

    try {
      const response = await fetch(
        editing ? `/api/locations/${editing.id}` : '/api/locations',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            spsCode,
            name: name.trim(),
            shortName: shortName.trim().toUpperCase(),
            districtId,
            blockId,
            startDate: startDate || null,
            federationId,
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
        federationName:
          federations.find(
            (federation) => federation.id === saved.federationId
          )?.name ?? null,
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
          ? 'Location changes saved to the database.'
          : 'Location saved to the database.'
      )
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to save Location.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="location-master">
      <style>{`
        .location-master {
          min-height: 100vh;
          padding: 32px 20px;
          background: #F5F7F4;
          color: #173A32;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }

        .location-master,
        .location-master * {
          box-sizing: border-box;
        }

        .location-master .lm-container {
          max-width: 1100px;
          margin: 0 auto;
        }

        .location-master .lm-layout {
          display: grid;
          grid-template-columns: minmax(0, 0.60fr) minmax(0, 1.2fr);
          gap: 20px;
          align-items: start;
        }

        .location-master .lm-panel {
          min-width: 0;
          background: #FFFFFF;
          border: 1px solid #B8D3C2;
          border-radius: 12px;
          overflow: hidden;
        }

        .location-master .lm-heading {
          margin: 0;
          padding: 16px 20px;
          background: #226C50;
          color: #E1ECE7;
          border-bottom: 1px solid #226C50;
          font-size: 20px;
        }

        .location-master .lm-body {
          padding: 20px;
        }

        .location-master fieldset {
          min-width: 0;
          border: 0;
          padding: 0;
          margin: 0;
        }

        .location-master .lm-field {
          margin-bottom: 18px;
        }

        .location-master label {
          display: block;
          margin-bottom: 6px;
          font-weight: bold;
        }

        .location-master input,
        .location-master select,
        .location-master textarea {
          display: block;
          width: 100%;
          padding: 11px 12px;
          background: #FFFFFF;
          color: #173A32;
          border: 1px solid #AAB9B0;
          border-radius: 7px;
          font: inherit;
        }

        .location-master textarea {
          resize: vertical;
        }

        .location-master .lm-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .location-master .lm-button {
          padding: 10px 18px;
          background: #226C50;
          color: #E1ECE7;
          border: 1px solid #226C50;
          border-radius: 7px;
          cursor: pointer;
          font: inherit;
        }

        .location-master .lm-secondary {
          background: #FFFFFF;
          color: #173A32;
        }

        .location-master button:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }

        .location-master .lm-record-window {
          height: 420px;
          overflow: auto;
        }

        .location-master table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          text-align: left;
        }

        .location-master th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #F0F5F1;
        }

        .location-master th:first-child,
        .location-master td:first-child {
          white-space: nowrap;
        }

        .location-master th,
        .location-master td {
          padding: 11px 16px;
          border-bottom: 1px solid #DFE6DF;
          vertical-align: top;
          overflow-wrap: anywhere;
        }

        .location-master .lm-selected td {
          background: #E8F2EB;
        }

        .location-master .lm-record-button {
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

        .location-master .lm-record-button:hover:not(:disabled) {
          text-decoration: underline;
        }

        .location-master .lm-search {
          padding: 16px 20px;
          border-top: 1px solid #B8D3C2;
          background: #F5F7F4;
        }

        .location-master .lm-note {
          margin: 8px 0 0;
          color: #52665C;
          font-size: 14px;
        }

        .location-master .lm-empty {
          padding: 20px;
        }

        .location-master :is(button, input, select, textarea):focus-visible {
          outline: 3px solid #8BBBA2;
          outline-offset: 2px;
        }

        @media (max-width: 850px) {
          .location-master .lm-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <div className="lm-container">
        <p>SPS MIS / Administration / Shared Masters</p>
        <h1>Location Master</h1>

        <div className="lm-layout">
          <form
            className="lm-panel"
            onSubmit={(event) => {
              event.preventDefault()
              void saveRecord()
            }}
          >
            <h2 className="lm-heading">
              {editing ? 'Edit Location' : 'Add Location'}
            </h2>

            <div className="lm-body">
              <fieldset disabled={busy}>
                <div className="lm-field">
                  <label htmlFor="location-sps-code">SPS Code *</label>
                  <input
                    id="location-sps-code"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{2}"
                    maxLength={2}
                    placeholder="Example: 01"
                    value={spsCode}
                    onChange={(event) => setSpsCode(event.target.value)}
                    required
                  />
                </div>

                <div className="lm-field">
                  <label htmlFor="location-name">Location Name *</label>
                  <input
                    id="location-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </div>

                <div className="lm-field">
                  <label htmlFor="location-short-name">Short Name *</label>
                  <input
                    id="location-short-name"
                    value={shortName}
                    onChange={(event) =>
                      setShortName(event.target.value.toUpperCase())
                    }
                    maxLength={6}
                    placeholder="Example: BPS"
                    required
                  />
                </div>

                <div className="lm-field">
                  <label htmlFor="location-district">District *</label>
                  <select
                    id="location-district"
                    value={districtId}
                    onChange={(event) => {
                      setDistrictId(event.target.value)
                      setBlockId('')
                      setFederationId('')
                    }}
                    required
                  >
                    <option value="">Select a District</option>
                    {districts.map((district) => (
                      <option key={district.id} value={district.id}>
                        {district.name} — {district.stateName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lm-field">
                  <label htmlFor="location-block">Block *</label>
                  <select
                    id="location-block"
                    value={blockId}
                    onChange={(event) => {
                      setBlockId(event.target.value)
                      setFederationId('')
                    }}
                    disabled={!districtId}
                    required
                  >
                    <option value="">Select a Block</option>
                    {availableBlocks.map((block) => (
                      <option key={block.id} value={block.id}>
                        {block.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lm-field">
                  <label htmlFor="location-federation">Federation *</label>
                  <select
                    id="location-federation"
                    value={federationId}
                    onChange={(event) => setFederationId(event.target.value)}
                    disabled={!blockId}
                    required
                  >
                    <option value="">
                      {blockId
                        ? 'Select a Federation'
                        : 'Select the Block first'}
                    </option>
                    {availableFederations.map((federation) => (
                      <option key={federation.id} value={federation.id}>
                        {federation.name}
                      </option>
                    ))}
                  </select>
                </div>

                {!loading && !loadFailed && districts.length === 0 && (
                  <p>Add a District in District Master first.</p>
                )}

                {!loading &&
                  !loadFailed &&
                  districtId &&
                  availableBlocks.length === 0 && (
                    <p>Add a Block for the selected District first.</p>
                  )}

                {!loading &&
                  !loadFailed &&
                  blockId &&
                  availableFederations.length === 0 && (
                    <p>
                      Add a Federation for this Block in the Federation Master
                      first.
                    </p>
                  )}

                <div className="lm-field">
                  <label htmlFor="location-start-date">
                    Location Start Date
                  </label>
                  <input
                    id="location-start-date"
                    type="date"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                  />
                </div>

                <div className="lm-field">
                  <label htmlFor="location-remark">Remark</label>
                  <textarea
                    id="location-remark"
                    rows={3}
                    value={remark}
                    onChange={(event) => setRemark(event.target.value)}
                  />
                </div>

                <div className="lm-actions">
                  <button
                    type="submit"
                    className="lm-button"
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
                    className="lm-button lm-secondary"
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
                      className="lm-button lm-secondary"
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

              {editing && <LocationPrograms locationId={editing.id} />}
            </div>
          </form>

          <section
            className="lm-panel"
            aria-labelledby="location-records-heading"
          >
            <h2 id="location-records-heading" className="lm-heading">
              Saved Locations
            </h2>

            <div
              className="lm-record-window"
              role="region"
              aria-label="Saved Location records"
              tabIndex={0}
            >
              {loading ? (
                <p className="lm-empty">Loading Locations...</p>
              ) : loadFailed ? (
                <div className="lm-empty">
                  <p>Unable to load records. Check the backend is running.</p>

                  <button
                    type="button"
                    className="lm-button"
                    onClick={() => {
                      clearNotice()
                      setReloadKey((value) => value + 1)
                    }}
                  >
                    Retry
                  </button>
                </div>
              ) : visibleRecords.length === 0 ? (
                <p className="lm-empty">
                  {records.length === 0
                    ? 'No Locations added yet.'
                    : 'No Locations match your search.'}
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Code</th>
                      <th scope="col">Name</th>
                      <th scope="col">Short Name</th>
                      <th scope="col">Federation</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleRecords.map((record) => (
                      <tr
                        key={record.id}
                        className={
                          editing?.id === record.id ? 'lm-selected' : ''
                        }
                      >
                        <td>{record.spsCode}</td>

                        <td>
                          <button
                            type="button"
                            className="lm-record-button"
                            disabled={busy}
                            onClick={() => editRecord(record)}
                            aria-label={`Edit ${record.name}`}
                            aria-pressed={editing?.id === record.id}
                          >
                            {record.name}
                          </button>
                        </td>

                        <td>{record.shortName ?? '—'}</td>

                        <td>{record.federationName ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="lm-search">
              <label htmlFor="location-search">Search Name</label>

              <input
                id="location-search"
                type="search"
                value={searchName}
                onChange={(event) => setSearchName(event.target.value)}
                placeholder="Type a Location Name..."
                disabled={loading || loadFailed}
              />

              <p className="lm-note" role="status">
                {loading
                  ? 'Loading records...'
                  : loadFailed
                    ? 'Records unavailable.'
                    : `Showing ${visibleRecords.length} of ${records.length} records.`}
              </p>

              <p className="lm-note">
                Click a Name to edit its details.
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}