import { useEffect, useState } from 'react'
import { deleteRecord } from '../common/deleteRecord'

// Federation Master: the level between Block and Location.
//   State > District > Block > Federation > Location
// A Federation sits in a District, a Block and a Sub-District of that
// District. The Super Admin adds it; a Location is linked to its
// Federation in the Location Master.

type District = { id: string; name: string; stateName: string }
type Block = { id: string; name: string; districtId: string }
type SubDistrict = { id: string; name: string; districtId: string }

type Federation = {
  id: string
  spsCode: string
  name: string
  shortName: string | null
  districtId: string
  blockId: string
  subdistrictId: string
  registrationNumber: string | null
  registrationDate: string | null
  remark: string
  districtName?: string
  stateName?: string
  blockName?: string
  subdistrictName?: string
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

// yyyy-mm-dd <-> dd-mm-yyyy
function isoToDmy(iso: string | null | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return ''

  return `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`
}

// Puts the dashes in while the person types digits.
function typedDate(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8)

  if (digits.length > 4) {
    return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`
  }

  if (digits.length > 2) return `${digits.slice(0, 2)}-${digits.slice(2)}`

  return digits
}

// Blank gives ''. A real date (1900 or later, not in the future) gives
// yyyy-mm-dd. Anything else gives null.
function dmyToIso(text: string): string | null {
  const clean = text.trim()

  if (clean === '') return ''

  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(clean)

  if (!match) return null

  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  const date = new Date(year, month - 1, day)

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    year < 1900 ||
    date.getTime() > Date.now()
  ) {
    return null
  }

  return `${match[3]}-${match[2]}-${match[1]}`
}

export default function FederationMasterPage() {
  const [districts, setDistricts] = useState<District[]>([])
  const [blocks, setBlocks] = useState<Block[]>([])
  const [subdistricts, setSubdistricts] = useState<SubDistrict[]>([])
  const [records, setRecords] = useState<Federation[]>([])
  const [editing, setEditing] = useState<Federation | null>(null)

  const [districtId, setDistrictId] = useState('')
  const [blockId, setBlockId] = useState('')
  const [subdistrictId, setSubdistrictId] = useState('')
  const [name, setName] = useState('')
  const [shortName, setShortName] = useState('')
  const [registrationNumber, setRegistrationNumber] = useState('')
  const [registrationDate, setRegistrationDate] = useState('')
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

  const district = districts.find((item) => item.id === districtId)
  const availableBlocks = blocks.filter((item) => item.districtId === districtId)
  const availableSubdistricts = subdistricts.filter(
    (item) => item.districtId === districtId
  )

  const visibleRecords = records
    .filter((record) =>
      record.name.toLowerCase().includes(searchName.trim().toLowerCase())
    )
    .sort((a, b) => a.spsCode.localeCompare(b.spsCode))

  useEffect(() => {
    const controller = new AbortController()

    async function loadData() {
      setLoading(true)
      setLoadFailed(false)

      try {
        const options = { signal: controller.signal }
        const [districtData, blockData, subdistrictData, federationData] =
          await Promise.all([
            fetch('/api/districts', options).then(readResponse),
            fetch('/api/blocks', options).then(readResponse),
            fetch('/api/subdistricts', options).then(readResponse),
            fetch('/api/federations', options).then(readResponse),
          ])

        if (!controller.signal.aborted) {
          setDistricts(districtData)
          setBlocks(blockData)
          setSubdistricts(subdistrictData)
          setRecords(federationData)
        }
      } catch (failure) {
        if (!controller.signal.aborted) {
          setLoadFailed(true)
          setError(
            failure instanceof Error ? failure.message : 'Unable to load records.'
          )
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadData()

    return () => controller.abort()
  }, [reloadKey])

  function clearForm() {
    setEditing(null)
    setDistrictId('')
    setBlockId('')
    setSubdistrictId('')
    setName('')
    setShortName('')
    setRegistrationNumber('')
    setRegistrationDate('')
    setRemark('')
  }

  function clearNotice() {
    setMessage('')
    setError('')
  }

  function editRecord(record: Federation) {
    if (busy) return

    setEditing(record)
    setDistrictId(record.districtId)
    setBlockId(record.blockId)
    setSubdistrictId(record.subdistrictId)
    setName(record.name)
    setShortName(record.shortName ?? '')
    setRegistrationNumber(record.registrationNumber ?? '')
    setRegistrationDate(isoToDmy(record.registrationDate))
    setRemark(record.remark)
    clearNotice()
  }

  async function deleteSelected() {
    if (busy || !editing) return

    const result = await deleteRecord(
      `/api/federations/${editing.id}`,
      `Federation ${editing.name}`
    )

    if (result.status === 'cancelled') return

    if (result.status === 'failed') {
      setError(result.message)
      return
    }

    setRecords((current) => current.filter((record) => record.id !== editing.id))
    clearForm()
    setMessage(result.message)
  }

  async function saveRecord() {
    if (cannotSave) return

    clearNotice()

    if (!districtId || !blockId || !subdistrictId) {
      setError('Select the District, Block and Sub-District.')
      return
    }

    if (!name.trim()) {
      setError('Enter the Federation Name.')
      return
    }

    if (shortName.trim() && !/^[A-Za-z0-9]{2,6}$/.test(shortName.trim())) {
      setError('The Short Name must be 2 to 6 letters or digits (for example BPF).')
      return
    }

    const iso = dmyToIso(registrationDate)

    if (iso === null) {
      setError(
        'Registration Date: type a real date as dd-mm-yyyy (not in the future).'
      )
      return
    }

    setSaving(true)

    try {
      const response = await fetch(
        editing ? `/api/federations/${editing.id}` : '/api/federations',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            shortName: shortName.trim(),
            districtId,
            blockId,
            subdistrictId,
            registrationNumber: registrationNumber.trim(),
            registrationDate: iso,
            remark: remark.trim(),
          }),
        }
      )

      const saved: Federation = await readResponse(response)

      setRecords((previous) =>
        previous.some((record) => record.id === saved.id)
          ? previous.map((record) => (record.id === saved.id ? saved : record))
          : [...previous, saved]
      )

      clearForm()
      setMessage(
        editing
          ? 'Federation changes saved to the database.'
          : 'Federation saved to the database.'
      )
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'Unable to save Federation.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="federation-master">
      <style>{`
        .federation-master {
          min-height: 100vh;
          padding: 32px 20px;
          background: #F5F7F4;
          color: #173A32;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }

        .federation-master,
        .federation-master * {
          box-sizing: border-box;
        }

        .federation-master .fdm-container {
          max-width: 1280px;
          margin: 0 auto;
        }

        .federation-master .fdm-layout {
          display: grid;
          grid-template-columns: minmax(336px, 410px) minmax(0, 1fr);
          gap: 20px;
          align-items: start;
        }

        .federation-master .fdm-panel {
          min-width: 0;
          background: #FFFFFF;
          border: 1px solid #B8D3C2;
          border-radius: 12px;
          overflow: hidden;
        }

        .federation-master .fdm-heading {
          margin: 0;
          padding: 16px 20px;
          background: #226C50;
          color: #E1ECE7;
          border-bottom: 1px solid #226C50;
          font-size: 20px;
        }

        .federation-master .fdm-body {
          padding: 20px;
        }

        .federation-master fieldset {
          min-width: 0;
          border: 0;
          padding: 0;
          margin: 0;
        }

        .federation-master .fdm-field {
          margin-bottom: 18px;
        }

        .federation-master label {
          display: block;
          margin-bottom: 6px;
          font-weight: bold;
        }

        .federation-master input,
        .federation-master select,
        .federation-master textarea {
          display: block;
          width: 100%;
          padding: 11px 12px;
          background: #FFFFFF;
          color: #173A32;
          border: 1px solid #AAB9B0;
          border-radius: 7px;
          font: inherit;
        }

        .federation-master input[readonly] {
          background: #F0F5F1;
        }

        .federation-master textarea {
          resize: vertical;
        }

        .federation-master .fdm-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .federation-master .fdm-button {
          padding: 10px 18px;
          background: #226C50;
          color: #E1ECE7;
          border: 1px solid #226C50;
          border-radius: 7px;
          cursor: pointer;
          font: inherit;
        }

        .federation-master .fdm-secondary {
          background: #FFFFFF;
          color: #173A32;
        }

        .federation-master button:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }

        .federation-master .fdm-record-window {
          height: 420px;
          overflow: auto;
        }

        .federation-master table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }

        .federation-master th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #F0F5F1;
        }

        .federation-master th,
        .federation-master td {
          padding: 10px 12px;
          border: 1px solid #C9D8CD;
          vertical-align: top;
          white-space: nowrap;
        }

        .federation-master td:nth-child(2) {
          white-space: normal;
          min-width: 160px;
        }

        .federation-master .fdm-selected td {
          background: #E8F2EB;
        }

        .federation-master .fdm-record-button {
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

        .federation-master .fdm-record-button:hover:not(:disabled) {
          text-decoration: underline;
        }

        .federation-master .fdm-search {
          padding: 16px 20px;
          border-top: 1px solid #B8D3C2;
          background: #F5F7F4;
        }

        .federation-master .fdm-note {
          margin: 8px 0 0;
          color: #52665C;
          font-size: 14px;
        }

        .federation-master .fdm-empty {
          padding: 20px;
        }

        .federation-master :is(button, input, select, textarea):focus-visible {
          outline: 3px solid #8BBBA2;
          outline-offset: 2px;
        }

        @media (max-width: 850px) {
          .federation-master .fdm-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <div className="fdm-container">
        <p>SPS MIS / Administration / Shared Masters</p>
        <h1>Federation Master</h1>

        <div className="fdm-layout">
          <form
            className="fdm-panel"
            onSubmit={(event) => {
              event.preventDefault()
              void saveRecord()
            }}
          >
            <h2 className="fdm-heading">
              {editing ? 'Edit Federation' : 'Add Federation'}
            </h2>

            <div className="fdm-body">
              <fieldset disabled={cannotSave}>
                <div className="fdm-field">
                  <label htmlFor="federation-code">Code</label>
                  <input
                    id="federation-code"
                    value={editing?.spsCode ?? ''}
                    placeholder="Generated when saved"
                    readOnly
                  />
                </div>

                <div className="fdm-field">
                  <label htmlFor="federation-state">State</label>
                  <input
                    id="federation-state"
                    value={district?.stateName ?? ''}
                    placeholder="Shown when you select the District"
                    readOnly
                  />
                </div>

                <div className="fdm-field">
                  <label htmlFor="federation-district">District *</label>
                  <select
                    id="federation-district"
                    value={districtId}
                    onChange={(event) => {
                      setDistrictId(event.target.value)
                      setBlockId('')
                      setSubdistrictId('')
                    }}
                    required
                  >
                    <option value="">
                      {loading ? 'Loading Districts...' : 'Select a District'}
                    </option>
                    {districts.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} — {item.stateName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="fdm-field">
                  <label htmlFor="federation-block">Block *</label>
                  <select
                    id="federation-block"
                    value={blockId}
                    onChange={(event) => setBlockId(event.target.value)}
                    disabled={!districtId}
                    required
                  >
                    <option value="">
                      {districtId ? 'Select a Block' : 'Select the District first'}
                    </option>
                    {availableBlocks.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="fdm-field">
                  <label htmlFor="federation-subdistrict">Sub-District *</label>
                  <select
                    id="federation-subdistrict"
                    value={subdistrictId}
                    onChange={(event) => setSubdistrictId(event.target.value)}
                    disabled={!districtId}
                    required
                  >
                    <option value="">
                      {districtId
                        ? 'Select a Sub-District'
                        : 'Select the District first'}
                    </option>
                    {availableSubdistricts.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="fdm-field">
                  <label htmlFor="federation-name">Federation Name *</label>
                  <input
                    id="federation-name"
                    value={name}
                    maxLength={200}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </div>

                <div className="fdm-field">
                  <label htmlFor="federation-short">Short Name</label>
                  <input
                    id="federation-short"
                    value={shortName}
                    maxLength={6}
                    placeholder="2 to 6 letters or digits (optional)"
                    onChange={(event) =>
                      setShortName(event.target.value.toUpperCase())
                    }
                  />
                </div>

                <div className="fdm-field">
                  <label htmlFor="federation-regno">Registration Number</label>
                  <input
                    id="federation-regno"
                    value={registrationNumber}
                    maxLength={60}
                    onChange={(event) => setRegistrationNumber(event.target.value)}
                  />
                </div>

                <div className="fdm-field">
                  <label htmlFor="federation-regdate">Registration Date</label>
                  <input
                    id="federation-regdate"
                    inputMode="numeric"
                    placeholder="dd-mm-yyyy"
                    maxLength={10}
                    value={registrationDate}
                    onChange={(event) =>
                      setRegistrationDate(typedDate(event.target.value))
                    }
                  />
                </div>

                <div className="fdm-field">
                  <label htmlFor="federation-remark">Remark</label>
                  <textarea
                    id="federation-remark"
                    value={remark}
                    onChange={(event) => setRemark(event.target.value)}
                    rows={3}
                  />
                </div>

                <div className="fdm-actions">
                  <button type="submit" className="fdm-button">
                    {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save'}
                  </button>

                  <button
                    type="button"
                    className="fdm-button fdm-secondary"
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
                      className="fdm-button fdm-secondary"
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

          <section className="fdm-panel" aria-labelledby="federation-records-heading">
            <h2 id="federation-records-heading" className="fdm-heading">
              Saved Federations
            </h2>

            <div
              className="fdm-record-window"
              role="region"
              aria-label="Saved Federation records"
              tabIndex={0}
            >
              {loading ? (
                <p className="fdm-empty">Loading Federations...</p>
              ) : loadFailed ? (
                <div className="fdm-empty">
                  <p>Unable to load records. Check the backend is running.</p>

                  <button
                    type="button"
                    className="fdm-button"
                    onClick={() => {
                      clearNotice()
                      setReloadKey((value) => value + 1)
                    }}
                  >
                    Retry
                  </button>
                </div>
              ) : visibleRecords.length === 0 ? (
                <p className="fdm-empty">
                  {records.length === 0
                    ? 'No Federations added yet.'
                    : 'No Federations match your search.'}
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Code</th>
                      <th scope="col">Name</th>
                      <th scope="col">Registration Number</th>
                      <th scope="col">Registration Date</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleRecords.map((record) => (
                      <tr
                        key={record.id}
                        className={editing?.id === record.id ? 'fdm-selected' : ''}
                      >
                        <td>{record.spsCode}</td>
                        <td>
                          <button
                            type="button"
                            className="fdm-record-button"
                            disabled={busy}
                            onClick={() => editRecord(record)}
                            aria-label={`Edit ${record.name}`}
                            aria-pressed={editing?.id === record.id}
                          >
                            {record.name}
                          </button>
                        </td>
                        <td>{record.registrationNumber ?? ''}</td>
                        <td>{isoToDmy(record.registrationDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="fdm-search">
              <label htmlFor="federation-search">Search Name</label>

              <input
                id="federation-search"
                type="search"
                value={searchName}
                onChange={(event) => setSearchName(event.target.value)}
                placeholder="Type a Federation Name..."
                disabled={loading || loadFailed}
              />

              <p className="fdm-note" role="status">
                {loading
                  ? 'Loading records...'
                  : loadFailed
                    ? 'Records unavailable.'
                    : `Showing ${visibleRecords.length} of ${records.length} records.`}
              </p>

              <p className="fdm-note">Click a Name to edit its details.</p>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
