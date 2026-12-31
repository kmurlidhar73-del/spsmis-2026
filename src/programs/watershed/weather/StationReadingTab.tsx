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

// Rain Gauge, tab Reading. One reading per date: Date, Time (hh:mm, 24
// hour), Rain (mm), Remarks.

type Reading = {
  id: string
  date: string
  time: string
  rain: number
  remarks: string
  programCode: string | null
}

type Form = { date: string; time: string; rain: string; remarks: string }

const freshForm = (): Form => ({ date: '', time: '', rain: '', remarks: '' })

// Types 0830 or 08:30 and shows 08:30.
function typedTime(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4)

  return digits.length <= 2 ? digits : `${digits.slice(0, 2)}:${digits.slice(2)}`
}

export default function StationReadingTab({
  stationId,
  programCode,
}: {
  stationId: string
  programCode: string
}) {
  const { canFill } = useRole()
  const [rows, setRows] = useState<Reading[] | null>(null)
  const [form, setForm] = useState<Form>(freshForm)
  const [editingId, setEditingId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [year, setYear] = useState('')
  const [month, setMonth] = useState('')

  const base = `${WEATHER_API}/rain-gauges/${stationId}/readings`
  const query = `programCode=${encodeURIComponent(programCode)}`

  const load = useCallback(() => {
    api<{ rows: Reading[] }>('GET', `${base}?${query}`)
      .then((result) => setRows(result.rows))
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

  // Start on the newest year that has readings. The month starts on All.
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
      time: row.time,
      rain: String(row.rain),
      remarks: row.remarks,
    })
  }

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

    if (form.time !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(form.time)) {
      return setError('Time: type hh:mm in 24 hour form, for example 08:30.')
    }

    if (form.rain.trim() === '' || !Number.isFinite(Number(form.rain))) {
      return setError('Enter the Rain as a number (mm). Enter 0 for a dry day.')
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
      load()
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setBusy(false)
    }
  }

  async function remove(row: Reading) {
    if (
      !window.confirm(
        `Delete the reading of ${isoToDmy(row.date)}? This cannot be undone.`
      )
    ) {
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
          {editingId ? 'Edit Reading' : 'Reading'}
        </h2>
        <div className="wm-form-body">
          <fieldset disabled={busy || !canFill}>
            <div className="wm-two">
              <div className="wm-field">
                <label htmlFor="rg-date">Date *</label>
                <input
                  id="rg-date"
                  inputMode="numeric"
                  placeholder="dd-mm-yyyy"
                  value={form.date}
                  maxLength={10}
                  onChange={(event) => change({ date: typedDate(event.target.value) })}
                />
              </div>
              <div className="wm-field">
                <label htmlFor="rg-time">Time (24 hour)</label>
                <input
                  id="rg-time"
                  inputMode="numeric"
                  placeholder="hh:mm"
                  value={form.time}
                  maxLength={5}
                  onChange={(event) => change({ time: typedTime(event.target.value) })}
                />
              </div>
            </div>

            <div className="wm-field">
              <label htmlFor="rg-rain">Rain (mm) *</label>
              <input
                id="rg-rain"
                inputMode="decimal"
                value={form.rain}
                maxLength={8}
                onChange={(event) => change({ rain: event.target.value })}
              />
            </div>

            <div className="wm-field">
              <label htmlFor="rg-remarks">Remarks</label>
              <textarea
                id="rg-remarks"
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

      <section className="wm-panel" aria-labelledby="rain-readings-heading">
        <h2 id="rain-readings-heading" className="wm-panel-heading">
          Saved Readings
        </h2>

        <div className="we-filters">
          <div className="wm-field">
            <label htmlFor="rg-year">Year</label>
            <select
              id="rg-year"
              value={year}
              onChange={(event) => setYear(event.target.value)}
            >
              <option value="">All years</option>
              {years.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <div className="wm-field">
            <label htmlFor="rg-month">Month</label>
            <select
              id="rg-month"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
            >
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
                  <th scope="col">Time</th>
                  <th scope="col">Rain (mm)</th>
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
                    <td colSpan={5 + (canFill ? 1 : 0)} className="wm-empty">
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
                    <td>{row.time || '-'}</td>
                    <td>{show(row.rain)}</td>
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
