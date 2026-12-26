
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { deleteRecord } from '../common/deleteRecord'

type Location = {
  id: string
  name: string
  spsCode: string
}

type StaffRecord = {
  id: string
  staffCode: string
  staffName: string
  locationId: string
  locationSpsCode: string
  locationName?: string
  dateOfJoining: string
  designation: string
  email?: string | null
  qualification: string | null
  status: 'Active' | 'Inactive'
  remarks: string | null
}

const staffApi = '/api/staff'
const locationsApi = '/api/locations'

async function readResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(
      typeof body?.message === 'string'
        ? body.message
        : 'Request failed. Please try again.'
    )
  }

  return response.json() as Promise<T>
}

export default function StaffMasterPage() {
  const [locations, setLocations] = useState<Location[]>([])
  const [records, setRecords] = useState<StaffRecord[]>([])
  const [editing, setEditing] = useState<StaffRecord | null>(null)

  const [staffName, setStaffName] = useState('')
  const [locationId, setLocationId] = useState('')
  const [dateOfJoining, setDateOfJoining] = useState('')
  const [designation, setDesignation] = useState('')
  const [email, setEmail] = useState('')
  const [qualification, setQualification] = useState('')
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active')
  const [remarks, setRemarks] = useState('')

  const [searchText, setSearchText] = useState('')
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const busy = loading || saving || Boolean(loadError)

  const visibleRecords = useMemo(() => {
    const search = searchText.trim().toLowerCase()

    return records
      .filter((record) =>
        [
          record.staffCode,
          record.staffName,
          record.designation,
          record.email ?? '',
          record.locationName ?? '',
        ].some((value) => value.toLowerCase().includes(search))
      )
      .filter((record) =>
        statusFilter === 'All' || record.status === statusFilter
      )
      .sort((a, b) =>
        a.staffCode.localeCompare(b.staffCode, undefined, { numeric: true })
      )
  }, [records, searchText, statusFilter])

  useEffect(() => {
    const controller = new AbortController()

    async function loadData() {
      setLoading(true)
      setLoadError('')

      try {
        const [locationResponse, staffResponse] = await Promise.all([
          fetch(locationsApi, { signal: controller.signal }),
          fetch(staffApi, { signal: controller.signal }),
        ])

        const [locationData, staffData] = await Promise.all([
          readResponse<Location[]>(locationResponse),
          readResponse<StaffRecord[]>(staffResponse),
        ])

        if (!controller.signal.aborted) {
          setLocations(locationData)

          const recordsWithLocationNames = staffData.map((record) => ({
            ...record,
            locationName:
              locationData.find(
                (location) => location.id === record.locationId
              )?.name ?? record.locationName,
          }))

          setRecords(recordsWithLocationNames)
        }
      } catch (loadErrorValue) {
        if (!controller.signal.aborted) {
          setLoadError(
            loadErrorValue instanceof Error
              ? loadErrorValue.message
              : 'Unable to load Staff records.'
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
  }, [])

  async function deleteSelected() {
    if (busy || !editing) return

    const result = await deleteRecord(
      `/api/staff/${editing.id}`,
      `Staff ${editing.staffName}`
    )

    if (result.status === 'cancelled') return

    if (result.status === 'failed') {
      setMessage(result.message)
      return
    }

    setRecords((current) =>
      current.filter((record) => record.id !== editing.id)
    )
    clearForm()
    setMessage(result.message)
  }

  function clearForm() {
    setEditing(null)
    setStaffName('')
    setLocationId('')
    setDateOfJoining('')
    setDesignation('')
    setEmail('')
    setQualification('')
    setStatus('Active')
    setRemarks('')
    setError('')
  }

  function editRecord(record: StaffRecord) {
    if (busy) return

    setEditing(record)
    setStaffName(record.staffName)
    setLocationId(record.locationId)
    setDateOfJoining(record.dateOfJoining.slice(0, 10))
    setDesignation(record.designation)
    setEmail(record.email ?? '')
    setQualification(record.qualification ?? '')
    setStatus(record.status)
    setRemarks(record.remarks ?? '')
    setError('')
    setMessage('')

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (busy) return

    if (
      !staffName.trim() ||
      !locationId ||
      !dateOfJoining ||
      !designation.trim() ||
      !email.trim()
    ) {
      setError('Complete all required fields before saving.')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        editing ? `${staffApi}/${editing.id}` : staffApi,
        {
          method: editing ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            staffName: staffName.trim(),
            locationId,
            dateOfJoining,
            designation: designation.trim(),
            email: email.trim(),
            qualification: qualification.trim() || null,
            status,
            remarks: remarks.trim() || null,
          }),
        }
      )

      const saved = await readResponse<StaffRecord>(response)

      const savedRecord: StaffRecord = {
        ...saved,
        locationName:
          locations.find(
            (location) => location.id === saved.locationId
          )?.name ?? saved.locationName,
      }

      setRecords((previous) =>
        previous.some((record) => record.id === savedRecord.id)
          ? previous.map((record) =>
              record.id === savedRecord.id ? savedRecord : record
            )
          : [...previous, savedRecord]
      )

      clearForm()

      setMessage(
        editing
          ? 'Staff record updated successfully.'
          : 'Staff record saved successfully.'
      )
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Unable to save Staff record.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="staff-master">
      <style>{`
        .staff-master {
          min-height: 100vh;
          padding: 32px 20px;
          background: #F5F7F4;
          color: #173A32;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }

        .staff-master, .staff-master * {
          box-sizing: border-box;
        }

        .staff-master .staff-container {
          max-width: 1100px;
          margin: 0 auto;
        }

        .staff-master .staff-layout {
          display: grid;
          grid-template-columns: minmax(300px, 0.9fr) minmax(0, 1.3fr);
          gap: 20px;
          align-items: start;
        }

        .staff-master .staff-panel {
          min-width: 0;
          background: #FFFFFF;
          border: 1px solid #DFE6DF;
          border-radius: 12px;
          overflow: hidden;
        }

        .staff-master .staff-panel-heading {
          margin: 0;
          padding: 18px 20px;
          background: #E8F2EB;
          border-bottom: 1px solid #B8D3C2;
          font-size: 19px;
        }

        .staff-master .staff-form {
          display: grid;
          gap: 13px;
          padding: 20px;
        }

        .staff-master label {
          display: block;
          margin-bottom: 5px;
          font-weight: 600;
          font-size: 14px;
        }

        .staff-master input,
        .staff-master select,
        .staff-master textarea {
          width: 100%;
          min-width: 0;
          padding: 10px 11px;
          border: 1px solid #AAB9B0;
          border-radius: 7px;
          background: #FFFFFF;
          color: #173A32;
          font: inherit;
        }

        .staff-master textarea {
          min-height: 76px;
          resize: vertical;
        }

        .staff-master .staff-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 4px;
        }

        .staff-master button {
          padding: 10px 15px;
          border: 1px solid #226C50;
          border-radius: 7px;
          background: #226C50;
          color: #FFFFFF;
          font: inherit;
          cursor: pointer;
        }

        .staff-master button.secondary {
          background: #FFFFFF;
          color: #173A32;
        }

        .staff-master button:disabled {
          opacity: 0.6;
          cursor: wait;
        }

        .staff-master .staff-toolbar {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 150px;
          gap: 10px;
          padding: 16px 20px;
          background: #F5F7F4;
          border-bottom: 1px solid #DFE6DF;
        }

        .staff-master .staff-table-wrap {
          max-height: 520px;
          overflow: auto;
        }

        .staff-master table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }

        .staff-master th,
        .staff-master td {
          padding: 11px 13px;
          border-bottom: 1px solid #DFE6DF;
          vertical-align: top;
          overflow-wrap: anywhere;
        }

        .staff-master th {
          position: sticky;
          top: 0;
          background: #F0F5F1;
          z-index: 1;
        }

        .staff-master .staff-record-button {
          display: block;
          width: 100%;
          padding: 0;
          border: 0;
          background: transparent;
          color: #173A32;
          text-align: left;
          font: inherit;
        }

        .staff-master .staff-muted {
          color: #52665C;
          font-size: 13px;
        }

        .staff-master .staff-error {
          color: #A12622;
        }

        .staff-master .staff-success {
          color: #226C50;
        }

        .staff-master :is(button, input, select, textarea):focus-visible {
          outline: 3px solid #8BBBA2;
          outline-offset: 2px;
        }

        @media (max-width: 850px) {
          .staff-master .staff-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }

        @media (max-width: 520px) {
          .staff-master .staff-toolbar {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <div className="staff-container">
        <p>SPS MIS / Admin / Shared Masters</p>
        <h1>Staff Master</h1>
        <p>Maintain staff details and their current Location assignment.</p>

        {loadError && (
          <p role="alert" className="staff-error">
            {loadError}
          </p>
        )}

        <div className="staff-layout">
          <section className="staff-panel">
            <h2 className="staff-panel-heading">
              {editing ? 'Edit Staff' : 'Add Staff'}
            </h2>

            <form className="staff-form" onSubmit={saveRecord}>
              {editing && (
                <div>
                  <label>Staff ID</label>
                  <input value={editing.staffCode} readOnly />
                  <p className="staff-muted">
                    Staff ID is generated automatically and cannot be changed.
                  </p>
                </div>
              )}

              <div>
                <label htmlFor="staff-name">Staff Name *</label>
                <input
                  id="staff-name"
                  value={staffName}
                  onChange={(event) => setStaffName(event.target.value)}
                  required
                  maxLength={150}
                />
              </div>

              <div>
                <label htmlFor="staff-location">Location *</label>
                <select
                  id="staff-location"
                  value={locationId}
                  onChange={(event) => setLocationId(event.target.value)}
                  required
                >
                  <option value="">Select Location</option>

                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.spsCode} - {location.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="staff-doj">Date of Joining *</label>
                <input
                  id="staff-doj"
                  type="date"
                  value={dateOfJoining}
                  onChange={(event) => setDateOfJoining(event.target.value)}
                  required
                />
              </div>

              <div>
                <label htmlFor="staff-designation">Designation / Post *</label>
                <input
                  id="staff-designation"
                  value={designation}
                  onChange={(event) => setDesignation(event.target.value)}
                  required
                  maxLength={150}
                />
              </div>

              <div>
                <label htmlFor="staff-email">Email (login ID) *</label>
                <input
                  id="staff-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  maxLength={254}
                  autoComplete="off"
                />
              </div>

              <div>
                <label htmlFor="staff-qualification">Qualification</label>
                <input
                  id="staff-qualification"
                  value={qualification}
                  onChange={(event) => setQualification(event.target.value)}
                  maxLength={150}
                />
              </div>

              <div>
                <label htmlFor="staff-status">Staff Status *</label>
                <select
                  id="staff-status"
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as 'Active' | 'Inactive')
                  }
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div>
                <label htmlFor="staff-remarks">Remarks</label>
                <textarea
                  id="staff-remarks"
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                  maxLength={2000}
                />
              </div>

              {error && (
                <p role="alert" className="staff-error">
                  {error}
                </p>
              )}

              {message && (
                <p role="status" className="staff-success">
                  {message}
                </p>
              )}

              <div className="staff-actions">
                <button type="submit" disabled={busy}>
                  {saving
                    ? 'Saving...'
                    : editing
                      ? 'Update Staff'
                      : 'Save Staff'}
                </button>

                <button
                  type="button"
                  className="secondary"
                  onClick={clearForm}
                  disabled={saving}
                >
                  Clear
                </button>

                {editing && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => void deleteSelected()}
                    disabled={busy}
                  >
                    Delete Staff
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="staff-panel">
            <h2 className="staff-panel-heading">
              Staff Records ({visibleRecords.length})
            </h2>

            <div className="staff-toolbar">
              <input
                aria-label="Search staff"
                placeholder="Search ID, name, designation, email or Location"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
              />

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(
                    event.target.value as 'All' | 'Active' | 'Inactive'
                  )
                }
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div className="staff-table-wrap">
              {loading ? (
                <p style={{ padding: 20 }}>Loading Staff records...</p>
              ) : visibleRecords.length === 0 ? (
                <p style={{ padding: 20 }}>No Staff records found.</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Staff ID</th>
                      <th>Staff Name / Designation</th>
                      <th>Location</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleRecords.map((record) => (
                      <tr key={record.id}>
                        <td>
                          <button
                            type="button"
                            className="staff-record-button"
                            onClick={() => editRecord(record)}
                            disabled={busy}
                          >
                            {record.staffCode}
                          </button>
                        </td>

                        <td>
                          <strong>{record.staffName}</strong>
                          <div className="staff-muted">
                            {record.designation}
                          </div>
                          <div className="staff-muted">
                            {record.email || 'Email not entered yet'}
                          </div>
                        </td>

                        <td>{record.locationName ?? '—'}</td>
                        <td>{record.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <p className="staff-muted" style={{ padding: '0 20px 16px' }}>
              Select a Staff ID to edit that record.
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}
