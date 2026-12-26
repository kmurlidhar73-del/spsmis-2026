import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

type District = {
  id: string
  name: string
  stateName?: string
}

type SorRecord = {
  id: string
  spsCode: string
  appliedDate: string
  districtId: string
  districtName: string
  stateName: string
  remark: string
  copiedFromSorId: string | null
  copiedFromSorCode: string | null
  taskCount: number
}

type SaveResult = {
  id: string
  spsCode: string
  message?: string
}

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      body?.message || 'Request failed. Please try again.'
    )
  }

  if (body === null) {
    throw new Error('The server returned an invalid response.')
  }

  return body as T
}

function displayDate(value: string) {
  const parts = value.split('-')

  return parts.length === 3
    ? `${parts[2]}-${parts[1]}-${parts[0]}`
    : value
}

export default function SorEntryMasterPage() {
  const [districts, setDistricts] = useState<District[]>([])
  const [records, setRecords] = useState<SorRecord[]>([])
  const [editing, setEditing] = useState<SorRecord | null>(null)

  const [appliedDate, setAppliedDate] = useState('')
  const [districtId, setDistrictId] = useState('')
  const [remark, setRemark] = useState('')

  const [searchCode, setSearchCode] = useState('')
  const [searchDistrict, setSearchDistrict] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const busy = loading || saving

  useEffect(() => {
    const controller = new AbortController()

    async function loadData() {
      setLoading(true)
      setLoadError('')

      try {
        const [districtData, sorData] = await Promise.all([
          fetch('/api/districts', {
            signal: controller.signal,
          }).then((response) =>
            readResponse<District[]>(response)
          ),
          fetch('/api/watershed/sor-entries', {
            signal: controller.signal,
          }).then((response) =>
            readResponse<SorRecord[]>(response)
          ),
        ])

        if (!controller.signal.aborted) {
          setDistricts(districtData)
          setRecords(sorData)
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Unable to load SOR records.'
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
    setAppliedDate('')
    setDistrictId('')
    setRemark('')
  }

  function openRecord(record: SorRecord) {
    setEditing(record)
    setAppliedDate(record.appliedDate)
    setDistrictId(record.districtId)
    setRemark(record.remark)
    clearNotice()
  }

  function clearNotice() {
    setMessage('')
    setError('')
  }

  async function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (busy || loadError) return

    if (!appliedDate || !districtId) {
      setError('Enter Applied Date and select a District.')
      return
    }

    setSaving(true)
    clearNotice()

    try {
      const saved = await readResponse<SaveResult>(
        await fetch(
          editing
            ? `/api/watershed/sor-entries/${editing.id}`
            : '/api/watershed/sor-entries',
          {
            method: editing ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              appliedDate,
              districtId,
              remark: remark.trim(),
            }),
          }
        )
      )

      clearForm()

      const successMessage =
        `${saved.spsCode}: ` +
        (saved.message || 'SOR saved successfully.')

      setMessage(successMessage)

      // Saving has already succeeded. A refresh failure must not
      // encourage the user to submit the same new SOR again.
      try {
        const latest = await readResponse<SorRecord[]>(
          await fetch('/api/watershed/sor-entries')
        )

        setRecords(latest)
      } catch {
        setLoadError(
          'The SOR was saved, but the record list could not refresh. Click Retry.'
        )
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to save the SOR.'
      )
    } finally {
      setSaving(false)
    }
  }

  const filteredRecords = records.filter((record) => {
    return (
      record.spsCode
        .toLowerCase()
        .includes(searchCode.trim().toLowerCase()) &&
      record.districtName
        .toLowerCase()
        .includes(searchDistrict.trim().toLowerCase())
    )
  })

  return (
    <section
      className="sor-entry-master"
      aria-labelledby="sor-entry-heading"
    >
      <style>{`
        .sor-entry-master {
          color: #173A32;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }

        .sor-entry-master,
        .sor-entry-master * {
          box-sizing: border-box;
        }

        .sor-entry-master .se-layout {
          display: grid;
          grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
          gap: 24px;
          align-items: start;
        }

        .sor-entry-master .se-panel {
          min-width: 0;
          overflow: hidden;
          background: #FFFFFF;
          border: 1px solid #B8D3C2;
          border-radius: 10px;
        }

        .sor-entry-master .se-heading {
          margin: 0;
          padding: 16px 20px;
          background: #226C50;
          color: #E1ECE7;
          font-size: 20px;
        }

        .sor-entry-master .se-body {
          padding: 20px;
        }

        .sor-entry-master .se-field {
          margin-bottom: 18px;
        }

        .sor-entry-master label {
          display: block;
          font-weight: bold;
          margin-bottom: 6px;
        }

        .sor-entry-master input,
        .sor-entry-master select,
        .sor-entry-master textarea {
          display: block;
          width: 100%;
          padding: 10px 12px;
          border: 1px solid #AAB9B0;
          border-radius: 7px;
          background: #FFFFFF;
          color: #173A32;
          font: inherit;
        }

        .sor-entry-master textarea {
          min-height: 90px;
          resize: vertical;
        }

        .sor-entry-master input[readonly],
        .sor-entry-master select:disabled {
          background: #F0F4F1;
        }

        .sor-entry-master :focus-visible {
          outline: 2px solid #226C50;
          outline-offset: 2px;
        }

        .sor-entry-master .se-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .sor-entry-master .se-button {
          padding: 10px 16px;
          border: 1px solid #226C50;
          border-radius: 7px;
          background: #226C50;
          color: #FFFFFF;
          font: inherit;
          cursor: pointer;
        }

        .sor-entry-master .se-secondary {
          background: #FFFFFF;
          color: #226C50;
        }

        .sor-entry-master button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .sor-entry-master .se-note {
          color: #52665C;
          font-size: 13px;
        }

        .sor-entry-master .se-records {
          max-height: 480px;
          overflow: auto;
        }

        .sor-entry-master table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }

        .sor-entry-master th,
        .sor-entry-master td {
          padding: 12px;
          border-bottom: 1px solid #DFE6DF;
          vertical-align: top;
        }

        .sor-entry-master th {
          position: sticky;
          top: 0;
          background: #E8F2EB;
          white-space: nowrap;
        }

        .sor-entry-master .se-selected {
          background: #E8F2EB;
        }

        .sor-entry-master .se-record-link {
          padding: 0;
          border: 0;
          background: transparent;
          color: #226C50;
          font: inherit;
          font-weight: bold;
          text-align: left;
          text-decoration: underline;
          cursor: pointer;
        }

        .sor-entry-master .se-search {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
          padding: 20px;
          border-top: 1px solid #B8D3C2;
        }

        @media (max-width: 850px) {
          .sor-entry-master .se-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }

        @media (max-width: 500px) {
          .sor-entry-master .se-search {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <p>SPS MIS / Admin / Watershed / Masters</p>
      <h1 id="sor-entry-heading">SOR Entry Master</h1>

      <p>
        Maintain SOR books and their Applied Dates. District identifies
        the office from which the SOR book was obtained.
      </p>

      {loadError && (
        <div role="alert" style={{ marginBottom: '20px' }}>
          <p>{loadError}</p>
          <button
            type="button"
            className="se-button"
            disabled={busy}
            onClick={() => setReloadKey((value) => value + 1)}
          >
            Retry
          </button>
        </div>
      )}

      <div className="se-layout">
        <form className="se-panel" onSubmit={saveRecord}>
          <h2 className="se-heading">
            {editing ? 'Edit SOR Entry' : 'Add SOR Entry'}
          </h2>

          <div className="se-body">
            <div className="se-field">
              <label htmlFor="se-code">SOR Number / SPS Code</label>
              <input
                id="se-code"
                value={editing?.spsCode ?? 'Generated when saved'}
                readOnly
              />
            </div>

            <div className="se-field">
              <label htmlFor="se-date">Applied Date *</label>
              <input
                id="se-date"
                type="date"
                value={appliedDate}
                onChange={(event) =>
                  setAppliedDate(event.target.value)
                }
                required
                disabled={busy}
              />
            </div>

            <div className="se-field">
              <label htmlFor="se-district">District *</label>
              <select
                id="se-district"
                value={districtId}
                onChange={(event) =>
                  setDistrictId(event.target.value)
                }
                required
                disabled={busy || Boolean(editing)}
              >
                <option value="">
                  {loading ? 'Loading Districts...' : 'Select District'}
                </option>

                {districts.map((district) => (
                  <option key={district.id} value={district.id}>
                    {district.name}
                    {district.stateName
                      ? ` — ${district.stateName}`
                      : ''}
                  </option>
                ))}
              </select>

              {editing && (
                <p className="se-note">
                  District stays fixed after saving.
                </p>
              )}
            </div>

            <div className="se-field">
              <label htmlFor="se-remark">Remark</label>
              <textarea
                id="se-remark"
                value={remark}
                onChange={(event) => setRemark(event.target.value)}
                disabled={busy}
              />
            </div>

            {!editing && (
              <p className="se-note">
                When saved, tasks are copied from this District’s
                latest SOR with all rates left empty. For a District
                without a previous SOR, the task list starts empty.
              </p>
            )}

            {editing?.copiedFromSorCode && (
              <p className="se-note">
                Tasks originally copied from:{' '}
                <strong>{editing.copiedFromSorCode}</strong>
              </p>
            )}

            <div className="se-actions">
              <button
                type="submit"
                className="se-button"
                disabled={busy || Boolean(loadError)}
              >
                {saving
                  ? 'Saving...'
                  : editing
                    ? 'Save Changes'
                    : 'Save SOR'}
              </button>

              <button
                type="button"
                className="se-button se-secondary"
                disabled={saving}
                onClick={() => {
                  clearForm()
                  clearNotice()
                }}
              >
                {editing ? 'Cancel Edit' : 'Clear'}
              </button>
            </div>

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

        <section className="se-panel" aria-labelledby="se-records-heading">
          <h2 id="se-records-heading" className="se-heading">
            Saved SOR Entries
          </h2>

          <div className="se-records">
            {loading ? (
              <p className="se-body">Loading SOR records...</p>
            ) : filteredRecords.length === 0 ? (
              <p className="se-body">
                {records.length === 0
                  ? 'No SOR entries added yet.'
                  : 'No matching SOR entries.'}
              </p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th scope="col">SOR Number</th>
                    <th scope="col">Applied Date</th>
                    <th scope="col">District</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredRecords.map((record) => (
                    <tr
                      key={record.id}
                      className={
                        editing?.id === record.id
                          ? 'se-selected'
                          : undefined
                      }
                    >
                      <td>
                        <button
                          type="button"
                          className="se-record-link"
                          disabled={busy}
                          onClick={() => openRecord(record)}
                        >
                          {record.spsCode}
                        </button>
                      </td>
                      <td>{displayDate(record.appliedDate)}</td>
                      <td>{record.districtName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="se-search">
            <div>
              <label htmlFor="se-search-code">Search SOR Number</label>
              <input
                id="se-search-code"
                type="search"
                value={searchCode}
                onChange={(event) =>
                  setSearchCode(event.target.value)
                }
              />
            </div>

            <div>
              <label htmlFor="se-search-district">Search District</label>
              <input
                id="se-search-district"
                type="search"
                value={searchDistrict}
                onChange={(event) =>
                  setSearchDistrict(event.target.value)
                }
              />
            </div>
          </div>

          <div className="se-body" style={{ paddingTop: 0 }}>
            <p className="se-note">
              Showing {filteredRecords.length} of {records.length} records.
            </p>
            <p className="se-note">
              Click a SOR Number to edit its details.
            </p>
          </div>
        </section>
      </div>
    </section>
  )
}