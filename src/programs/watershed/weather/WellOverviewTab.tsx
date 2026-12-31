import { useEffect, useMemo, useState } from 'react'
import { Pills, api, errorText, isoToDmy } from './weatherMasterShared'
import {
  BarChart,
  MONTHS,
  SHORT_MONTHS,
  WEATHER_API,
  monthOf,
  show,
  thisYear,
  yearOf,
} from './weatherEntryShared'
import type { Bar } from './weatherEntryShared'

// Tab E of a well: Overview. View only. A bar chart of WL-elevation (the
// water level worked out from the Well Elevation). Several readings in one
// period are averaged. A period with no reading stays blank.

type Reading = { id: string; date: string; wlElevation: number | null }

const VIEWS = [
  'Yearly',
  'Monthly',
  'Same month, different years',
  'Each reading',
] as const

type View = (typeof VIEWS)[number]

function average(values: number[]): number | null {
  if (values.length === 0) return null

  return (
    Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 100) /
    100
  )
}

export default function WellOverviewTab({
  wellId,
  programCode,
}: {
  wellId: string
  programCode: string
}) {
  const [rows, setRows] = useState<Reading[] | null>(null)
  const [elevation, setElevation] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [view, setView] = useState<View>('Yearly')
  const [fromYear, setFromYear] = useState(0)
  const [toYear, setToYear] = useState(0)
  const [year, setYear] = useState(0)
  const [month, setMonth] = useState(1)

  useEffect(() => {
    let cancelled = false

    api<{ elevation: number | null; rows: Reading[] }>(
      'GET',
      `${WEATHER_API}/wells/${wellId}/readings?programCode=${encodeURIComponent(programCode)}`
    )
      .then((result) => {
        if (cancelled) return

        setRows(result.rows)
        setElevation(result.elevation)

        if (result.rows.length > 0) {
          const years = result.rows.map((row) => yearOf(row.date))
          const newest = result.rows[0]

          setFromYear(Math.min(...years))
          setToYear(thisYear())
          setYear(yearOf(newest.date))
          setMonth(monthOf(newest.date))
        }
      })
      .catch((failure) => {
        if (!cancelled) setError(errorText(failure))
      })

    return () => {
      cancelled = true
    }
  }, [wellId, programCode])

  const usable = useMemo(
    () => (rows ?? []).filter((row) => row.wlElevation !== null),
    [rows]
  )

  const bars: Bar[] = useMemo(() => {
    const out: Bar[] = []
    const from = Math.min(fromYear, toYear)
    const to = Math.max(fromYear, toYear)

    if (view === 'Yearly') {
      for (let y = from; y <= to; y += 1) {
        const group = usable.filter((row) => yearOf(row.date) === y)
        const value = average(group.map((row) => row.wlElevation as number))

        out.push({
          label: String(y),
          value,
          tip: `${y}: ${value === null ? 'no reading' : `${show(value)} m (${group.length} readings)`}`,
        })
      }
    } else if (view === 'Monthly') {
      for (let m = 1; m <= 12; m += 1) {
        const group = usable.filter(
          (row) => yearOf(row.date) === year && monthOf(row.date) === m
        )
        const value = average(group.map((row) => row.wlElevation as number))

        out.push({
          label: SHORT_MONTHS[m - 1],
          value,
          tip: `${MONTHS[m - 1]} ${year}: ${value === null ? 'no reading' : `${show(value)} m (${group.length} readings)`}`,
        })
      }
    } else if (view === 'Same month, different years') {
      for (let y = from; y <= to; y += 1) {
        const group = usable.filter(
          (row) => yearOf(row.date) === y && monthOf(row.date) === month
        )
        const value = average(group.map((row) => row.wlElevation as number))

        out.push({
          label: String(y),
          value,
          tip: `${MONTHS[month - 1]} ${y}: ${value === null ? 'no reading' : `${show(value)} m (${group.length} readings)`}`,
        })
      }
    } else {
      const group = usable
        .filter((row) => yearOf(row.date) === year)
        .sort((a, b) => a.date.localeCompare(b.date))

      group.forEach((row) => {
        out.push({
          label: `${row.date.slice(8, 10)}-${row.date.slice(5, 7)}`,
          value: row.wlElevation,
          tip: `${isoToDmy(row.date)}: ${show(row.wlElevation)} m`,
        })
      })
    }

    return out
  }, [usable, view, fromYear, toYear, year, month])

  if (error) {
    return (
      <p role="alert" className="wm-error">
        {error}
      </p>
    )
  }

  if (rows === null) return <p className="wm-empty">Loading...</p>

  if (rows.length === 0) {
    return (
      <p className="wm-empty">
        There is no reading yet. Enter readings in tab D to see the chart.
      </p>
    )
  }

  if (elevation === null) {
    return (
      <p className="wm-empty">
        Enter the Well Elevation in tab A (Basic Details). The chart shows
        the water level elevation, which needs it.
      </p>
    )
  }

  const present = bars.filter((bar) => bar.value !== null)
  const values = present.map((bar) => bar.value as number)
  const highest = present.reduce<Bar | null>(
    (best, bar) => (best === null || (bar.value as number) > (best.value as number) ? bar : best),
    null
  )
  const lowest = present.reduce<Bar | null>(
    (best, bar) => (best === null || (bar.value as number) < (best.value as number) ? bar : best),
    null
  )
  const latest = usable[0] ?? null

  const firstYear = Math.min(...rows.map((row) => yearOf(row.date)))
  const yearList: number[] = []

  for (let y = thisYear(); y >= firstYear; y -= 1) yearList.push(y)

  const yearSelect = (id: string, label: string, value: number, set: (v: number) => void) => (
    <div className="wm-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(event) => set(Number(event.target.value))}>
        {yearList.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </div>
  )

  return (
    <div>
      <div className="wm-panel" style={{ marginBottom: '14px' }}>
        <div className="we-filters">
          <div className="wm-field" style={{ flex: '1 1 100%' }}>
            <label>View</label>
            <Pills label="Chart view" options={VIEWS} value={view} onChange={setView} />
          </div>

          {(view === 'Yearly' || view === 'Same month, different years') && (
            <>
              {yearSelect('ov-from', 'From year', fromYear, setFromYear)}
              {yearSelect('ov-to', 'To year', toYear, setToYear)}
            </>
          )}
          {(view === 'Monthly' || view === 'Each reading') &&
            yearSelect('ov-year', 'Year', year, setYear)}
          {view === 'Same month, different years' && (
            <div className="wm-field">
              <label htmlFor="ov-month">Month</label>
              <select
                id="ov-month"
                value={month}
                onChange={(event) => setMonth(Number(event.target.value))}
              >
                {MONTHS.map((name, index) => (
                  <option key={name} value={index + 1}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      <div className="we-cards">
        <div className="we-card">
          <small>Latest</small>
          <strong>{latest ? `${show(latest.wlElevation)} m` : '-'}</strong>
          <span>{latest ? isoToDmy(latest.date) : ''}</span>
        </div>
        <div className="we-card">
          <small>Highest</small>
          <strong>{highest ? `${show(highest.value)} m` : '-'}</strong>
          <span>{highest ? highest.label : ''}</span>
        </div>
        <div className="we-card">
          <small>Lowest</small>
          <strong>{lowest ? `${show(lowest.value)} m` : '-'}</strong>
          <span>{lowest ? lowest.label : ''}</span>
        </div>
        <div className="we-card">
          <small>Periods with data</small>
          <strong>
            {values.length} of {bars.length}
          </strong>
          <span>Several readings in a period are averaged</span>
        </div>
      </div>

      <div className="we-chart">
        <BarChart
          bars={bars}
          unit="WL-elevation (m)"
          baseZero={false}
          label="Bar chart of the water level elevation of this well"
        />
        <p className="wm-note">
          The scale is cut to the range of your data, so small changes are
          easy to see. A blank place means no reading in that period.
        </p>
      </div>
    </div>
  )
}
