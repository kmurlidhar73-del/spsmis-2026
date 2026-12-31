import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  RowActions,
  api,
  dmyToIso,
  errorText,
  isoToDmy,
  typedDate,
} from './weatherMasterShared'
import {
  MONTHS,
  WEATHER_API,
  monthOf,
  show,
  useRole,
  yearOf,
} from './weatherEntryShared'

// Tab D of a well: Readings. One reading per date. WL-elevation is not
// typed: it is the Well Elevation (tab A) minus the Water Level.

type Reading = {
  id: string
  date: string
  waterLevel: number
  wlElevation: number | null
  reader: string
  remarks: string
  programCode: string | null
}

type Form = { date: string; waterLevel: string; reader: string; remarks: string }

const freshForm = (): Form => ({
  date: '',
  waterLevel: '',
  reader: '',
  remarks: '',
})

export default function WellReadingsTab({
  wellId,
  programCode,
}: {
  wellId: string
  programCode: string
}) {
  const { canFill } = useRole()
  const [rows, setRows] = useState<Reading[] | null>(null)
  const [elevation, setElevation] = useState<number | null>(null)
  const [form, setForm] = useState<Form>(freshForm)
  const [editingId, setEditingId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [year, setYear] = useState('')
  const [month, setMonth] = useState('')

  const base = `${WEATHER_API}/wells/${wellId}/readings`
  const query = `programCode=${encodeURIComponent(programCode)}`

  const load = useCallback(() => {
    api<{ elevation: number | null; rows: Reading[] }>('GET', `${base}?${query}`)
      .then((result) => {
        setRows(result.rows)
        setElevation(result.elevation)
      })
      .catch((failure) => setError(errorText(failure)))
  }, [base, query])

  useEffect(() => {
    load()
  }, [load])

  const years = useMemo(
    () =>
      Array.from(new Set((rows ?? []).map((row) => yearOf(row.date)))).sort(
        (a, b) => b - a
      ),
    [rows]
  )

  // Start on the newest year that has readings.
  useEffect(() => {
    if (year === '' && years.length > 0) setYear(String(years[0]))
  }, [years, year])

  const shown = (rows ?? []).filter(
    (row) =>
      (year === '' || yearOf(row.date) === Number(year)) &&
      (month === '' || monthOf(row.date) === Number(month))
  )

  function change(next: Partial<Form>) {
    setForm((old) => ({ ...old, ...next }))
  }

  function clear() {
    setForm(freshForm())
    setEditingId('')
    setError('')
  }

  function edit(row: Reading) {
    if (!canFill) return

    setEditingId(row.id)
    setError('')
    setMessage('')
    setForm({
      date: isoToDmy(row.date),
      waterLevel: String(row.waterLevel),
      reader: row.reader,
      remarks: row.remarks,
    })
  }

  // WL-elevation shown while typing.
  const typedLevel = Number(form.waterLevel)
  const liveElevation =
    elevation !== null && form.waterLevel.trim() !== '' && Number.isFinite(typedLevel)
      ? Math.round((elevation - typedLevel) * 100) / 100
      : null

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setMessage('')

    const iso = dmyToIso(form.date)

    if (iso === null || iso === '') {
      return setError(
        'Date: type a real date as dd-mm-yyyy (1990 or later, not in the future).'
      )
    }

    if (form.waterLevel.trim() === '' || !Number.isFinite(Number(form.waterLevel))) {
      return setError('Enter the Water Level as a number (metres).')
    }

    setBusy(true)

    try {
      const body = { ...form, date: iso, programCode }

      if (editingId) {
        await api('PUT', `${base}/${editingId}`, body)
      } else {
        await api('POST', base, body)
      }

      setMessage(editingId ? 'Reading changed.' : 'Reading saved.')
      clear()
      setYear(String(Number(iso.slice(0, 4))))
      setMonth('')
      load()
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setBusy(false)
    }
  }

  async function remove(row: Reading) {
    if (!window.confirm(`Delete the reading of ${isoToDmy(row.date)}? This cannot be undone.`)) {
      return
    }

    setBusy(true)
    setError('')
    setMessage('')

    try {
      await api('DELETE', `${base}/${row.id}?${query}`)

      if (editingId === row.id) clear()
      setMessage('Reading deleted.')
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
          {editingId ? 'Edit Reading' : 'D  Readings'}
        </h2>
        <div className="wm-form-body">
          <fieldset disabled={busy || !canFill}>
            <div className="wm-two">
              <div className="wm-field">
                <label htmlFor="rd-date">Date *</label>
                <input
                  id="rd-date"
                  inputMode="numeric"
                  placeholder="dd-mm-yyyy"
                  value={form.date}
                  maxLength={10}
                  onChange={(event) => change({ date: typedDate(event.target.value) })}
                />
              </div>
              <div className="wm-field">
                <label htmlFor="rd-level">Water Level (m) *</label>
                <input
                  id="rd-level"
                  inputMode="decimal"
                  value={form.waterLevel}
                  maxLength={12}
                  onChange={(event) => change({ waterLevel: event.target.value })}
                />
              </div>
            </div>

            <div className="wm-field">
              <label htmlFor="rd-elev">WL-elevation (m)</label>
              <input
                id="rd-elev"
                readOnly
                value={liveElevation === null ? '' : String(liveElevation)}
                placeholder="Worked out: Well Elevation minus Water Level"
              />
              {rows !== null && elevation === null && (
                <p className="wm-note">
                  Enter the Well Elevation in tab A (Basic Details) to see this.
                </p>
              )}
            </div>

            <div className="wm-field">
              <label htmlFor="rd-reader">Reader</label>
              <input
                id="rd-reader"
                value={form.reader}
                maxLength={120}
                onChange={(event) => change({ reader: event.target.value })}
              />
            </div>

            <div className="wm-field">
              <label htmlFor="rd-remarks">Remarks</label>
              <textarea
                id="rd-remarks"
                rows={2}
                maxLength={300}
                value={form.remarks}
                onChange={(event) => change({ remarks: event.target.value })}
              />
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

      <section className="wm-panel" aria-labelledby="readings-heading">
        <h2 id="readings-heading" className="wm-panel-heading">
          Saved Readings
        </h2>

        <div className="we-filters">
          <div className="wm-field">
            <label htmlFor="rd-year">Year</label>
            <select id="rd-year" value={year} onChange={(event) => setYear(event.target.value)}>
              <option value="">All years</option>
              {years.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <div className="wm-field">
            <label htmlFor="rd-month">Month</label>
            <select id="rd-month" value={month} onChange={(event) => setMonth(event.target.value)}>
              <option value="">All months</option>
              {MONTHS.map((name, index) => (
                <option key={name} value={index + 1}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="wm-record-window we-table-wrap">
          {rows === null ? (
            <p className="wm-empty">Loading...</p>
          ) : (
            <table className="wm-grid">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Water Level (m)</th>
                  <th scope="col">WL-elevation (m)</th>
                  <th scope="col">Reader</th>
                  <th scope="col">Remarks</th>
                  <th scope="col">Program</th>
                  {canFill && (
                    <th scope="col">
                      <span className="wm-hidden-text">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={6 + (canFill ? 1 : 0)} className="wm-empty">
                      {rows.length === 0
                        ? 'No Reading saved yet.'
                        : 'No Reading in this Year and Month.'}
                    </td>
                  </tr>
                )}
                {shown.map((row) => (
                  <tr
                    key={row.id}
                    className={editingId === row.id ? 'wm-selected' : ''}
                    onClick={() => edit(row)}
                  >
                    <td>{isoToDmy(row.date)}</td>
                    <td>{show(row.waterLevel)}</td>
                    <td>{show(row.wlElevation)}</td>
                    <td>{row.reader}</td>
                    <td>{row.remarks}</td>
                    <td>{row.programCode ?? ''}</td>
                    {canFill && (
                      <td>
                        <RowActions
                          what={`reading of ${isoToDmy(row.date)}`}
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
