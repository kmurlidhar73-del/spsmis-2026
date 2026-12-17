
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
}

type Village = {
  id: string
  name: string
  panchayatId: string
  panchayatName: string
}

type LandRecord = {
  id: string
  code: string
  locationId: string
  locationSpsCode: string
  villageId: string
  panchayatId: string
  landType: 'private' | 'revenue' | 'forest'
  khasraNo: string | null
  landOwner: string
  areaHa: string | number
  category: string
  rangeName: string | null
  beat: string | null
  compartmentNo: string | null
  remarks: string | null
  villageName: string
  panchayatName: string
}

const apiUrl = '/api/watershed/land-records'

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

export default function LandRecordMasterPage({
  locationId,
  locationName,
  locationSpsCode,
}: Props) {
  const [villages, setVillages] = useState<Village[]>([])
  const [records, setRecords] = useState<LandRecord[]>([])
  const [editing, setEditing] = useState<LandRecord | null>(null)

  const [landType, setLandType] =
    useState<'private' | 'revenue' | 'forest'>('private')
  const [villageId, setVillageId] = useState('')
  const [khasraNo, setKhasraNo] = useState('')
  const [landOwner, setLandOwner] = useState('')
  const [areaHa, setAreaHa] = useState('')
  const [category, setCategory] = useState('')
  const [rangeName, setRangeName] = useState('')
  const [beat, setBeat] = useState('')
  const [compartmentNo, setCompartmentNo] = useState('')
  const [remarks, setRemarks] = useState('')

  const [searchVillage, setSearchVillage] = useState('')
  const [searchKhasra, setSearchKhasra] = useState('')
  const [searchName, setSearchName] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const busy = loading || saving || Boolean(loadError)

  const selectedVillage = villages.find(
    (village) => village.id === villageId
  )

  const visibleRecords = useMemo(
    () =>
      records
        .filter(
          (record) =>
            record.villageName
              .toLowerCase()
              .includes(searchVillage.trim().toLowerCase()) &&
            (record.khasraNo ?? '')
              .toLowerCase()
              .includes(searchKhasra.trim().toLowerCase()) &&
            record.landOwner
              .toLowerCase()
              .includes(searchName.trim().toLowerCase())
        )
        .sort((a, b) =>
          a.code.localeCompare(b.code, undefined, { numeric: true })
        ),
    [records, searchVillage, searchKhasra, searchName]
  )

  useEffect(() => {
    const controller = new AbortController()

    async function loadRecords() {
      setLoading(true)
      setLoadError('')

      try {
        const [villageResponse, recordResponse] = await Promise.all([
          fetch(`/api/locations/${locationId}/villages`, {
            signal: controller.signal,
          }),
          fetch(`${apiUrl}?locationId=${encodeURIComponent(locationId)}`, {
            signal: controller.signal,
          }),
        ])

        const [villageData, recordData] = await Promise.all([
          readResponse(villageResponse),
          readResponse(recordResponse),
        ])

        if (!controller.signal.aborted) {
          setVillages(villageData)
          setRecords(recordData)
        }
      } catch (error) {
        if (controller.signal.aborted) return

        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to load Land Records.'
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadRecords()

    return () => controller.abort()
  }, [locationId])

  function resetFields() {
    setEditing(null)
    setLandType('private')
    setVillageId('')
    setKhasraNo('')
    setLandOwner('')
    setAreaHa('')
    setCategory('')
    setRangeName('')
    setBeat('')
    setCompartmentNo('')
    setRemarks('')
  }

  function clearForm() {
    resetFields()
    setError('')
    setMessage('')
  }

  function editRecord(record: LandRecord) {
    if (busy) return

    setEditing(record)
    setLandType(record.landType)
    setVillageId(record.villageId)
    setKhasraNo(record.khasraNo ?? '')
    setLandOwner(record.landOwner)
    setAreaHa(String(record.areaHa))
    setCategory(record.category)
    setRangeName(record.rangeName ?? '')
    setBeat(record.beat ?? '')
    setCompartmentNo(record.compartmentNo ?? '')
    setRemarks(record.remarks ?? '')
    setError('')
    setMessage('')
  }

  async function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (busy) return

    const values = {
      locationId,
      villageId,
      landType,
      khasraNo: landType === 'forest' ? null : khasraNo.trim(),
      landOwner: landOwner.trim(),
      areaHa: Number(areaHa),
      category: category.trim(),
      rangeName: landType === 'forest' ? rangeName.trim() : null,
      beat: landType === 'forest' ? beat.trim() : null,
      compartmentNo:
        landType === 'forest' ? compartmentNo.trim() : null,
      remarks: remarks.trim(),
    }

    setError('')
    setMessage('')

    if (!selectedVillage) {
      setError('Select a Village.')
      return
    }

    if (!values.landOwner || !values.category) {
      setError('Enter Land / Owner and Category.')
      return
    }

    if (!Number.isFinite(values.areaHa) || values.areaHa <= 0) {
      setError('Enter a valid Area greater than zero.')
      return
    }

    if (landType !== 'forest' && !values.khasraNo) {
      setError('Enter the Khasra Number.')
      return
    }

    if (
      landType === 'forest' &&
      (!values.rangeName || !values.beat || !values.compartmentNo)
    ) {
      setError('Enter Range, Beat and Compartment Number.')
      return
    }

    setSaving(true)

    try {
      const response = await fetch(
        editing ? `${apiUrl}/${editing.id}` : apiUrl,
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(values),
        }
      )

      const saved: LandRecord = await readResponse(response)

      setRecords((current) =>
        current.some((record) => record.id === saved.id)
          ? current.map((record) =>
              record.id === saved.id ? saved : record
            )
          : [...current, saved]
      )

      resetFields()
      setMessage(
        editing
          ? 'Land Record updated successfully.'
          : 'Land Record saved successfully.'
      )
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to save the Land Record.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="land-record-master">
      <style>{`
        .land-record-master {
          color: #173A32;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }

        .land-record-master * {
          box-sizing: border-box;
        }

        .land-record-master .lr-location {
          margin: 0 0 18px;
          padding: 12px 16px;
          background: #E8F2EB;
          border: 1px solid #B8D3C2;
          border-radius: 8px;
        }

        .land-record-master .lr-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
          gap: 20px;
          align-items: start;
        }

        .land-record-master .lr-panel {
          min-width: 0;
          background: #FFFFFF;
          border: 1px solid #B8D3C2;
          border-radius: 12px;
          overflow: hidden;
        }

        .land-record-master .lr-panel-heading {
          margin: 0;
          padding: 16px 20px;
          background: #E8F2EB;
          border-bottom: 1px solid #B8D3C2;
          font-size: 20px;
        }

        .land-record-master .lr-form-body {
          padding: 20px;
        }

        .land-record-master fieldset {
          min-width: 0;
          border: 0;
          padding: 0;
          margin: 0;
        }

        .land-record-master .lr-field {
          margin-bottom: 16px;
        }

        .land-record-master label {
          display: block;
          margin-bottom: 6px;
          font-weight: bold;
        }

        .land-record-master input,
        .land-record-master select,
        .land-record-master textarea {
          display: block;
          width: 100%;
          padding: 11px 12px;
          background: #FFFFFF;
          color: #173A32;
          border: 1px solid #AAB9B0;
          border-radius: 7px;
          font: inherit;
        }

        .land-record-master textarea {
          resize: vertical;
        }

        .land-record-master .lr-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .land-record-master .lr-button {
          padding: 10px 18px;
          background: #226C50;
          color: #FFFFFF;
          border: 1px solid #226C50;
          border-radius: 7px;
          cursor: pointer;
          font: inherit;
        }

        .land-record-master .lr-secondary {
          background: #FFFFFF;
          color: #173A32;
        }

        .land-record-master button:disabled {
          cursor: wait;
          opacity: 0.6;
        }

        .land-record-master .lr-record-window {
          height: 420px;
          overflow: auto;
        }

        .land-record-master table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          text-align: left;
        }

        .land-record-master th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #F0F5F1;
        }

        .land-record-master th,
        .land-record-master td {
          padding: 11px 14px;
          border-bottom: 1px solid #DFE6DF;
          vertical-align: top;
          overflow-wrap: anywhere;
        }

        .land-record-master .lr-selected td {
          background: #E8F2EB;
        }

        .land-record-master .lr-record-button {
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

        .land-record-master .lr-record-button:hover {
          text-decoration: underline;
        }

        .land-record-master .lr-search {
          padding: 16px 20px;
          border-top: 1px solid #B8D3C2;
          background: #F5F7F4;
        }

        .land-record-master .lr-search-controls {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }

        .land-record-master .lr-note {
          margin: 8px 0 0;
          color: #52665C;
          font-size: 14px;
        }

        .land-record-master .lr-empty {
          padding: 20px;
        }

        .land-record-master .lr-error {
          color: #A12622;
        }

        .land-record-master :is(button, input, select, textarea):focus-visible {
          outline: 3px solid #8BBBA2;
          outline-offset: 2px;
        }

        @media (max-width: 850px) {
          .land-record-master .lr-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }

        @media (max-width: 520px) {
          .land-record-master .lr-search-controls {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <p>SPS MIS / Watershed / Masters / Land Record Master</p>
      <h1>Land Record Master</h1>

      <div className="lr-location">
        <strong>Current Location:</strong> {locationName}
        {' — '}
        <strong>SPS Code:</strong> {locationSpsCode}
      </div>

      {loadError && (
        <p role="alert" className="lr-error">{loadError}</p>
      )}

      <div className="lr-layout">
        <form onSubmit={saveRecord} className="lr-panel">
          <h2 className="lr-panel-heading">
            {editing ? 'Edit Land Record' : 'Add Land Record'}
          </h2>

          <div className="lr-form-body">
            <fieldset disabled={busy}>
              <div className="lr-field">
                <label htmlFor="lr-type">Land Type *</label>
                <select
                  id="lr-type"
                  value={landType}
                  onChange={(event) => {
                    setLandType(
                      event.target.value as 'private' | 'revenue' | 'forest'
                    )
                    setKhasraNo('')
                    setRangeName('')
                    setBeat('')
                    setCompartmentNo('')
                  }}
                  required
                >
                  <option value="private">Private</option>
                  <option value="revenue">Revenue</option>
                  <option value="forest">Forest</option>
                </select>
              </div>

              <div className="lr-field">
                <label htmlFor="lr-village">Village *</label>
                <select
                  id="lr-village"
                  value={villageId}
                  onChange={(event) => setVillageId(event.target.value)}
                  required
                >
                  <option value="">
                    {loading ? 'Loading Villages...' : 'Select a Village'}
                  </option>
                  {villages.map((village) => (
                    <option key={village.id} value={village.id}>
                      {village.name}
                    </option>
                  ))}
                </select>
                {selectedVillage && (
                  <p className="lr-note">
                    Panchayat: {selectedVillage.panchayatName}
                  </p>
                )}
              </div>

              {landType !== 'forest' ? (
                <div className="lr-field">
                  <label htmlFor="lr-khasra">Khasra Number *</label>
                  <input
                    id="lr-khasra"
                    value={khasraNo}
                    onChange={(event) => setKhasraNo(event.target.value)}
                    required
                  />
                </div>
              ) : (
                <>
                  <div className="lr-field">
                    <label htmlFor="lr-range">Range *</label>
                    <input
                      id="lr-range"
                      value={rangeName}
                      onChange={(event) => setRangeName(event.target.value)}
                      required
                    />
                  </div>

                  <div className="lr-field">
                    <label htmlFor="lr-beat">Beat *</label>
                    <input
                      id="lr-beat"
                      value={beat}
                      onChange={(event) => setBeat(event.target.value)}
                      required
                    />
                  </div>

                  <div className="lr-field">
                    <label htmlFor="lr-compartment">Compartment Number *</label>
                    <input
                      id="lr-compartment"
                      value={compartmentNo}
                      onChange={(event) =>
                        setCompartmentNo(event.target.value)
                      }
                      required
                    />
                  </div>
                </>
              )}

              <div className="lr-field">
                <label htmlFor="lr-owner">Land / Owner *</label>
                <input
                  id="lr-owner"
                  value={landOwner}
                  onChange={(event) => setLandOwner(event.target.value)}
                  required
                />
              </div>

              <div className="lr-field">
                <label htmlFor="lr-area">Area (Ha) *</label>
                <input
                  id="lr-area"
                  type="number"
                  min="0.0001"
                  step="0.0001"
                  value={areaHa}
                  onChange={(event) => setAreaHa(event.target.value)}
                  required
                />
              </div>

              <div className="lr-field">
                <label htmlFor="lr-category">Category *</label>
                <select
                  id="lr-category"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  required
                >
                  <option value="">Select Category</option>
                  <option value="SC">SC</option>
                  <option value="ST">ST</option>
                  <option value="OBC">OBC</option>
                  <option value="GEN">GEN</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="lr-field">
                <label htmlFor="lr-remarks">Remarks</label>
                <textarea
                  id="lr-remarks"
                  rows={3}
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                />
              </div>

              <div className="lr-actions">
                <button type="submit" className="lr-button">
                  {saving
                    ? 'Saving...'
                    : editing
                      ? 'Save Changes'
                      : 'Save'}
                </button>

                <button
                  type="button"
                  onClick={clearForm}
                  className="lr-button lr-secondary"
                >
                  {editing ? 'Cancel Edit' : 'Clear'}
                </button>
              </div>
            </fieldset>

            {error && (
              <p role="alert" className="lr-error">{error}</p>
            )}
            <p role="status">{message}</p>
          </div>
        </form>

        <section className="lr-panel" aria-labelledby="lr-records-heading">
          <h2 id="lr-records-heading" className="lr-panel-heading">
            Saved Land Records
          </h2>

          <div
            className="lr-record-window"
            role="region"
            aria-label="Saved Land Records"
            tabIndex={0}
          >
            {loading ? (
              <p className="lr-empty">Loading Land Records...</p>
            ) : loadError ? (
              <p className="lr-empty">
                Check the backend and refresh the page.
              </p>
            ) : visibleRecords.length === 0 ? (
              <p className="lr-empty">
                {records.length === 0
                  ? 'No Land Records added yet.'
                  : 'No Land Records match your search.'}
              </p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Khasra No.</th>
                    <th scope="col">Type</th>
                    <th scope="col">Village</th>
                    <th scope="col">Land / Owner</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRecords.map((record) => (
                    <tr
                      key={record.id}
                      className={
                        editing?.id === record.id ? 'lr-selected' : ''
                      }
                    >
                      <td>{record.khasraNo ?? '—'}</td>
                      <td>
                        {record.landType.charAt(0).toUpperCase() +
                          record.landType.slice(1)}
                      </td>
                      <td>{record.villageName}</td>
                      <td>
                        <button
                          type="button"
                          className="lr-record-button"
                          disabled={busy}
                          onClick={() => editRecord(record)}
                          aria-label={`Edit Land Record ${record.code}`}
                          aria-pressed={editing?.id === record.id}
                        >
                          {record.landOwner}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="lr-search">
            <div className="lr-search-controls">
              <div>
                <label htmlFor="lr-search-village">Village</label>
                <input
                  id="lr-search-village"
                  type="search"
                  value={searchVillage}
                  onChange={(event) => setSearchVillage(event.target.value)}
                  placeholder="Village..."
                  disabled={loading || Boolean(loadError)}
                />
              </div>

              <div>
                <label htmlFor="lr-search-khasra">Khasra</label>
                <input
                  id="lr-search-khasra"
                  type="search"
                  value={searchKhasra}
                  onChange={(event) => setSearchKhasra(event.target.value)}
                  placeholder="Khasra No..."
                  disabled={loading || Boolean(loadError)}
                />
              </div>

              <div>
                <label htmlFor="lr-search-name">Name</label>
                <input
                  id="lr-search-name"
                  type="search"
                  value={searchName}
                  onChange={(event) => setSearchName(event.target.value)}
                  placeholder="Land owner name..."
                  disabled={loading || Boolean(loadError)}
                />
              </div>

            </div>

            <p className="lr-note" role="status">
              Showing {visibleRecords.length} of {records.length} records.
            </p>

            <p className="lr-note">
              Click a Land / Owner name to edit its record. Search fields can be used together.
            </p>
          </div>
        </section>
      </div>
    </section>
  )
}
