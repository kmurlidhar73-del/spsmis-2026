import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  RowActions,
  api,
  dmyToIso,
  errorText,
  isoToDmy,
  typedDate,
} from './weatherMasterShared'
import { WEATHER_API, numText, show, useRole } from './weatherEntryShared'

// Tab C of a well: Irrigation. Form on the left, saved rows on the right.
// Season and Method are drop-downs; no total area is worked out.

const SEASONS = ['Kharif', 'Rabi', 'Summer']
const METHODS = ['Flood', 'Drip', 'Sprinkler']

type Row = {
  id: string
  season: string
  crop: string
  areaHa: number | null
  waterNos: number | null
  pumpHours: number | null
  method: string
  surveyDate: string
  surveyor: string
  programCode: string | null
}

type Form = {
  season: string
  crop: string
  areaHa: string
  waterNos: string
  pumpHours: string
  method: string
  surveyDate: string
  surveyor: string
}

const emptyForm: Form = {
  season: '',
  crop: '',
  areaHa: '',
  waterNos: '',
  pumpHours: '',
  method: '',
  surveyDate: '',
  surveyor: '',
}

export default function WellIrrigationTab({
  wellId,
  programCode,
}: {
  wellId: string
  programCode: string
}) {
  const { canFill } = useRole()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [form, setForm] = useState<Form>(emptyForm)
  const [editingId, setEditingId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const base = `${WEATHER_API}/wells/${wellId}/irrigation`
  const query = `programCode=${encodeURIComponent(programCode)}`

  const load = useCallback(() => {
    api<Row[]>('GET', `${base}?${query}`)
      .then(setRows)
      .catch((failure) => setError(errorText(failure)))
  }, [base, query])

  useEffect(() => {
    load()
  }, [load])

  function change(next: Partial<Form>) {
    setForm((old) => ({ ...old, ...next }))
  }

  function clear() {
    setForm(emptyForm)
    setEditingId('')
    setError('')
  }

  function edit(row: Row) {
    if (!canFill) return

    setEditingId(row.id)
    setError('')
    setMessage('')
    setForm({
      season: row.season,
      crop: row.crop,
      areaHa: numText(row.areaHa),
      waterNos: numText(row.waterNos),
      pumpHours: numText(row.pumpHours),
      method: row.method,
      surveyDate: isoToDmy(row.surveyDate),
      surveyor: row.surveyor,
    })
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setMessage('')

    if (form.season === '') return setError('Choose the Season.')
    if (form.crop.trim() === '') return setError('Enter the Name of Crop.')
    if (form.method === '') return setError('Choose the Irrigation Method.')

    const iso = dmyToIso(form.surveyDate)

    if (iso === null || iso === '') {
      return setError(
        'Survey Date: type a real date as dd-mm-yyyy (1990 or later, not in the future).'
      )
    }

    setBusy(true)

    try {
      const body = { ...form, surveyDate: iso, programCode }

      if (editingId) {
        await api('PUT', `${base}/${editingId}`, body)
      } else {
        await api('POST', base, body)
      }

      setMessage(editingId ? 'Row changed.' : 'Row saved.')
      clear()
      load()
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setBusy(false)
    }
  }

  async function remove(row: Row) {
    if (!window.confirm(`Delete the ${row.season} ${row.crop} row? This cannot be undone.`)) {
      return
    }

    setBusy(true)
    setError('')
    setMessage('')

    try {
      await api('DELETE', `${base}/${row.id}?${query}`)

      if (editingId === row.id) clear()
      setMessage('Row deleted.')
      load()
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="wm-layout">
      <form onSubmit={save} className="wm-panel">
        <h2 className="wm-panel-heading">
          {editingId ? 'Edit Irrigation row' : 'C  Irrigation'}
        </h2>
        <div className="wm-form-body">
          <fieldset disabled={busy || !canFill}>
            <div className="wm-field">
              <label htmlFor="ir-season">Season *</label>
              <select
                id="ir-season"
                value={form.season}
                onChange={(event) => change({ season: event.target.value })}
              >
                <option value="">Select the Season</option>
                {SEASONS.map((season) => (
                  <option key={season}>{season}</option>
                ))}
              </select>
            </div>

            <div className="wm-field">
              <label htmlFor="ir-crop">Name of Crop *</label>
              <input
                id="ir-crop"
                value={form.crop}
                maxLength={80}
                onChange={(event) => change({ crop: event.target.value })}
              />
            </div>

            <div className="wm-two">
              <div className="wm-field">
                <label htmlFor="ir-area">Area (Ha)</label>
                <input
                  id="ir-area"
                  inputMode="decimal"
                  value={form.areaHa}
                  maxLength={12}
                  onChange={(event) => change({ areaHa: event.target.value })}
                />
              </div>
              <div className="wm-field">
                <label htmlFor="ir-nos">No. of irrigation</label>
                <input
                  id="ir-nos"
                  inputMode="numeric"
                  value={form.waterNos}
                  maxLength={6}
                  onChange={(event) => change({ waterNos: event.target.value })}
                />
              </div>
            </div>

            <div className="wm-two">
              <div className="wm-field">
                <label htmlFor="ir-hours">Pump Hrs</label>
                <input
                  id="ir-hours"
                  inputMode="decimal"
                  value={form.pumpHours}
                  maxLength={12}
                  onChange={(event) => change({ pumpHours: event.target.value })}
                />
              </div>
              <div className="wm-field">
                <label htmlFor="ir-method">Irrigation Method *</label>
                <select
                  id="ir-method"
                  value={form.method}
                  onChange={(event) => change({ method: event.target.value })}
                >
                  <option value="">Select</option>
                  {METHODS.map((method) => (
                    <option key={method}>{method}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="wm-two">
              <div className="wm-field">
                <label htmlFor="ir-date">Survey Date *</label>
                <input
                  id="ir-date"
                  inputMode="numeric"
                  placeholder="dd-mm-yyyy"
                  value={form.surveyDate}
                  maxLength={10}
                  onChange={(event) =>
                    change({ surveyDate: typedDate(event.target.value) })
                  }
                />
              </div>
              <div className="wm-field">
                <label htmlFor="ir-surveyor">Name of Surveyor</label>
                <input
                  id="ir-surveyor"
                  value={form.surveyor}
                  maxLength={120}
                  onChange={(event) => change({ surveyor: event.target.value })}
                />
              </div>
            </div>

            {canFill ? (
              <div className="wm-actions">
                <button type="submit" className="wm-button">
                  {busy ? 'Saving...' : editingId ? 'Save Changes' : 'Save'}
                </button>
                <button
                  type="button"
                  className="wm-button wm-secondary"
                  onClick={clear}
                >
                  {editingId ? 'Cancel Edit' : 'Clear'}
                </button>
              </div>
            ) : (
              <p className="wm-note">
                You can view this tab. The Program Officer and Data Entry fill it.
              </p>
            )}
          </fieldset>

          {error && (
            <p role="alert" className="wm-error">
              {error}
            </p>
          )}
          <p role="status" className="wm-success">
            {message}
          </p>
        </div>
      </form>

      <section className="wm-panel" aria-labelledby="irrigation-heading">
        <h2 id="irrigation-heading" className="wm-panel-heading">
          Saved Irrigation rows
        </h2>
        <div className="wm-record-window we-table-wrap">
          {rows === null ? (
            <p className="wm-empty">Loading...</p>
          ) : rows.length === 0 ? (
            <p className="wm-empty">No Irrigation row saved yet.</p>
          ) : (
            <table className="wm-grid">
              <thead>
                <tr>
                  <th scope="col">Season</th>
                  <th scope="col">Crop</th>
                  <th scope="col">Area (Ha)</th>
                  <th scope="col">No.</th>
                  <th scope="col">Pump Hrs</th>
                  <th scope="col">Method</th>
                  <th scope="col">Survey Date</th>
                  <th scope="col">Surveyor</th>
                  <th scope="col">Program</th>
                  {canFill && (
                    <th scope="col">
                      <span className="wm-hidden-text">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className={editingId === row.id ? 'wm-selected' : ''}
                    onClick={() => edit(row)}
                  >
                    <td>{row.season}</td>
                    <td>{row.crop}</td>
                    <td>{show(row.areaHa)}</td>
                    <td>{row.waterNos ?? '-'}</td>
                    <td>{show(row.pumpHours)}</td>
                    <td>{row.method}</td>
                    <td>{isoToDmy(row.surveyDate)}</td>
                    <td>{row.surveyor}</td>
                    <td>{row.programCode ?? ''}</td>
                    {canFill && (
                      <td>
                        <RowActions
                          what={`${row.season} ${row.crop}`}
                          disabled={busy}
                          onEdit={() => edit(row)}
                          onDelete={() => void remove(row)}
                        />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  )
}
