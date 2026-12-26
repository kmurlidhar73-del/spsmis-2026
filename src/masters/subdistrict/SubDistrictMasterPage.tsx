import { useEffect, useState } from 'react'
import { deleteRecord } from '../common/deleteRecord'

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

    throw new Error(
      typeof body?.message === 'string'
        ? body.message
        : 'Request failed. Please try again.'
    )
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
  const [searchName, setSearchName] = useState('')

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const busy = loading || loadFailed || saving
  const cannotSave = busy || districts.length === 0

  function districtNameFor(record: SubDistrict) {
    return (
      districts.find((district) => district.id === record.districtId)
        ?.name ??
      record.districtName ??
      ''
    )
  }

  const visibleRecords = records
    .filter((record) =>
      record.name
        .toLowerCase()
        .includes(searchName.trim().toLowerCase())
    )
    .sort(
      (a, b) =>
        districtNameFor(a).localeCompare(districtNameFor(b)) ||
        a.name.localeCompare(b.name)
    )

  useEffect(() => {
    const controller = new AbortController()

    async function loadData() {
      setLoading(true)
      setLoadFailed(false)

      try {
        const [districtResponse, subdistrictResponse] = await Promise.all([
          fetch('/api/districts', { signal: controller.signal }),
          fetch('/api/subdistricts', { signal: controller.signal }),
        ])

        const [districtData, subdistrictData] = await Promise.all([
          readResponse(districtResponse),
          readResponse(subdistrictResponse),
        ])

        if (!controller.signal.aborted) {
          setDistricts(districtData)
          setRecords(subdistrictData)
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
      `/api/subdistricts/${editing.id}`,
      `Sub-District ${editing.name}`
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

  function editRecord(record: SubDistrict) {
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
      setError('Enter Name, Census Code and select a District.')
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
          ? 'Sub-District changes saved to the database.'
          : 'Sub-District saved to the database.'
      )
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to save Sub-District.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="subdistrict-master">
      <style>{`
        .subdistrict-master {
          min-height: 100vh;
          padding: 32px 20px;
          background: #F5F7F4;
          color: #173A32;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }

        .subdistrict-master,
        .subdistrict-master * {
          box-sizing: border-box;
        }

        .subdistrict-master .sdm-container {
          max-width: 1100px;
          margin: 0 auto;
        }

        .subdistrict-master .sdm-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
          gap: 20px;
          align-items: start;
        }

        .subdistrict-master .sdm-panel {
          min-width: 0;
          background: #FFFFFF;
          border: 1px solid #B8D3C2;
          border-radius: 12px;
          overflow: hidden;
        }

        .subdistrict-master .sdm-heading {
          margin: 0;
          padding: 16px 20px;
          background: #226C50;
          color: #E1ECE7;
          border-bottom: 1px solid #226C50;
          font-size: 20px;
        }

        .subdistrict-master .sdm-body {
          padding: 20px;
        }

        .subdistrict-master fieldset {
          min-width: 0;
          border: 0;
          padding: 0;
          margin: 0;
        }

        .subdistrict-master .sdm-field {
          margin-bottom: 18px;
        }

        .subdistrict-master label {
          display: block;
          margin-bottom: 6px;
          font-weight: bold;
        }

        .subdistrict-master input,
        .subdistrict-master select,
        .subdistrict-master textarea {
          display: block;
          width: 100%;
          padding: 11px 12px;
          background: #FFFFFF;
          color: #173A32;
          border: 1px solid #AAB9B0;
          border-radius: 7px;
          font: inherit;
        }

        .subdistrict-master input[readonly] {
          background: #F0F5F1;
        }

        .subdistrict-master textarea {
          resize: vertical;
        }

        .subdistrict-master .sdm-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .subdistrict-master .sdm-button {
          padding: 10px 18px;
          background: #226C50;
          color: #E1ECE7;
          border: 1px solid #226C50;
          border-radius: 7px;
          cursor: pointer;
          font: inherit;
        }

        .subdistrict-master .sdm-secondary {
          background: #FFFFFF;
          color: #173A32;
        }

        .subdistrict-master button:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }

        .subdistrict-master .sdm-record-window {
          height: 420px;
          overflow: auto;
        }

        .subdistrict-master table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          text-align: left;
        }

        .subdistrict-master th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #F0F5F1;
        }

        .subdistrict-master th,
        .subdistrict-master td {
          padding: 11px 16px;
          border-bottom: 1px solid #DFE6DF;
          vertical-align: top;
          overflow-wrap: anywhere;
        }

        .subdistrict-master .sdm-selected td {
          background: #E8F2EB;
        }

        .subdistrict-master .sdm-record-button {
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

        .subdistrict-master .sdm-record-button:hover:not(:disabled) {
          text-decoration: underline;
        }

        .subdistrict-master .sdm-search {
          padding: 16px 20px;
          border-top: 1px solid #B8D3C2;
          background: #F5F7F4;
        }

        .subdistrict-master .sdm-note {
          margin: 8px 0 0;
          color: #52665C;
          font-size: 14px;
        }

        .subdistrict-master .sdm-empty {
          padding: 20px;
        }

        .subdistrict-master :is(button, input, select, textarea):focus-visible {
          outline: 3px solid #8BBBA2;
          outline-offset: 2px;
        }

        @media (max-width: 850px) {
          .subdistrict-master .sdm-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <div className="sdm-container">
        <p>SPS MIS / Administration / Shared Masters</p>
        <h1>Sub-District Master</h1>

        <div className="sdm-layout">
          <form
            className="sdm-panel"
            onSubmit={(event) => {
              event.preventDefault()
              void saveRecord()
            }}
          >
            <h2 className="sdm-heading">
              {editing ? 'Edit Sub-District' : 'Add Sub-District'}
            </h2>

            <div className="sdm-body">
              <fieldset disabled={cannotSave}>
                <div className="sdm-field">
                  <label htmlFor="subdistrict-sps-code">SPS Code</label>
                  <input
                    id="subdistrict-sps-code"
                    value={editing?.spsCode ?? ''}
                    placeholder="Generated when saved"
                    readOnly
                  />
                </div>

                <div className="sdm-field">
                  <label htmlFor="subdistrict-name">Name *</label>
                  <input
                    id="subdistrict-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </div>

                <div className="sdm-field">
                  <label htmlFor="subdistrict-census-code">
                    Census Code *
                  </label>
                  <input
                    id="subdistrict-census-code"
                    value={censusCode}
                    onChange={(event) => setCensusCode(event.target.value)}
                    inputMode="numeric"
                    pattern="[0-9]+"
                    maxLength={5}
                    title="5 digits (zeros in front count)"
                    placeholder="e.g. 00001"

                    required
                  />
                </div>

                <div className="sdm-field">
                  <label htmlFor="subdistrict-district">District *</label>
                  <select
                    id="subdistrict-district"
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

                <div className="sdm-field">
                  <label htmlFor="subdistrict-remark">Remark</label>
                  <textarea
                    id="subdistrict-remark"
                    value={remark}
                    onChange={(event) => setRemark(event.target.value)}
                    rows={3}
                  />
                </div>

                <div className="sdm-actions">
                  <button type="submit" className="sdm-button">
                    {saving
                      ? 'Saving...'
                      : editing
                        ? 'Save Changes'
                        : 'Save'}
                  </button>

                  <button
                    type="button"
                    className="sdm-button sdm-secondary"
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
                      className="sdm-button sdm-secondary"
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
            className="sdm-panel"
            aria-labelledby="subdistrict-records-heading"
          >
            <h2 id="subdistrict-records-heading" className="sdm-heading">
              Saved Sub-Districts
            </h2>

            <div
              className="sdm-record-window"
              role="region"
              aria-label="Saved Sub-District records"
              tabIndex={0}
            >
              {loading ? (
                <p className="sdm-empty">Loading Sub-Districts...</p>
              ) : loadFailed ? (
                <div className="sdm-empty">
                  <p>Unable to load records. Check the backend is running.</p>

                  <button
                    type="button"
                    className="sdm-button"
                    onClick={() => {
                      clearNotice()
                      setReloadKey((value) => value + 1)
                    }}
                  >
                    Retry
                  </button>
                </div>
              ) : visibleRecords.length === 0 ? (
                <p className="sdm-empty">
                  {records.length === 0
                    ? 'No Sub-Districts added yet.'
                    : 'No Sub-Districts match your search.'}
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Census Code</th>
                      <th scope="col">Name</th>
                      <th scope="col">District</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleRecords.map((record) => (
                      <tr
                        key={record.id}
                        className={
                          editing?.id === record.id ? 'sdm-selected' : ''
                        }
                      >
                        <td>{record.censusCode}</td>

                        <td>
                          <button
                            type="button"
                            className="sdm-record-button"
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

            <div className="sdm-search">
              <label htmlFor="subdistrict-search">Search Name</label>

              <input
                id="subdistrict-search"
                type="search"
                value={searchName}
                onChange={(event) => setSearchName(event.target.value)}
                placeholder="Type a Sub-District Name..."
                disabled={loading || loadFailed}
              />

              <p className="sdm-note" role="status">
                {loading
                  ? 'Loading records...'
                  : loadFailed
                    ? 'Records unavailable.'
                    : `Showing ${visibleRecords.length} of ${records.length} records.`}
              </p>

              <p className="sdm-note">
                Click a Name to edit its details.
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}