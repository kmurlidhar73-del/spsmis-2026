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

// Rain Gauge, tab Overview. View only. A bar chart of rainfall TOTALS
// (the scale starts at 0). Views: Yearly, Monthly, Same month in different
// years, Each day. Click a bar to see the period inside it (a year opens
// its months, a month opens its days); Back returns.

type Reading = { id: string; date: string; rain: number }

const VIEWS = [
  'Yearly',
  'Monthly',
  'Same month, different years',
  'Each day',
] as const

type View = (typeof VIEWS)[number]

function total(values: number[]): number {
  return Math.round(values.reduce((sum, value) => sum + value, 0) * 100) / 100
}

function daysIn(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

export default function StationOverviewTab({
  stationId,
  programCode,
}: {
  stationId: string
  programCode: string
}) {
  const [rows, setRows] = useState<Reading[] | null>(null)
  const [error, setError] = useState('')
  const [view, setView] = useState<View>('Yearly')
  const [fromYear, setFromYear] = useState(0)
  const [toYear, setToYear] = useState(0)
  const [year, setYear] = useState(0)
  const [month, setMonth] = useState(1)
  // After clicks on bars: the views to go Back to (the last one first).
  const [back, setBack] = useState<View[]>([])

  useEffect(() => {
    let cancelled = false

    api<{ rows: Reading[] }>(
      'GET',
      `${WEATHER_API}/rain-gauges/${stationId}/readings?programCode=${encodeURIComponent(programCode)}`
    )
      .then((result) => {
        if (cancelled) return

        setRows(result.rows)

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
  }, [stationId, programCode])

  const list = useMemo(() => rows ?? [], [rows])

  const bars: Bar[] = useMemo(() => {
    const out: Bar[] = []
    const from = Math.min(fromYear, toYear)
    const to = Math.max(fromYear, toYear)

    const tip = (name: string, group: Reading[]) =>
      `${name}: ${group.length === 0 ? 'no reading' : `${show(total(group.map((r) => r.rain)))} mm (${group.length} days filled)`}`

    const valueOf = (group: Reading[]) =>
      group.length === 0 ? null : total(group.map((row) => row.rain))

    if (view === 'Yearly') {
      for (let y = from; y <= to; y += 1) {
        const group = list.filter((row) => yearOf(row.date) === y)

        out.push({ label: String(y), value: valueOf(group), tip: tip(String(y), group) })
      }
    } else if (view === 'Monthly') {
      for (let m = 1; m <= 12; m += 1) {
        const group = list.filter(
          (row) => yearOf(row.date) === year && monthOf(row.date) === m
        )

        out.push({
          label: SHORT_MONTHS[m - 1],
          value: valueOf(group),
          tip: tip(`${MONTHS[m - 1]} ${year}`, group),
        })
      }
    } else if (view === 'Same month, different years') {
      for (let y = from; y <= to; y += 1) {
        const group = list.filter(
          (row) => yearOf(row.date) === y && monthOf(row.date) === month
        )

        out.push({
          label: String(y),
          value: valueOf(group),
          tip: tip(`${MONTHS[month - 1]} ${y}`, group),
        })
      }
    } else {
      // Each day of the chosen month: a day with no reading stays blank.
      for (let d = 1; d <= daysIn(year, month); d += 1) {
        const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
        const found = list.find((row) => row.date === iso)

        out.push({
          label: String(d),
          value: found ? found.rain : null,
          tip: `${isoToDmy(iso)}: ${found ? `${show(found.rain)} mm` : 'no reading'}`,
        })
      }
    }

    return out
  }, [list, view, fromYear, toYear, year, month])

  // Click a bar: a year opens its months, a month opens its days.
  function drill(index: number) {
    if (view === 'Yearly') {
      setYear(Math.min(fromYear, toYear) + index)
      setBack((old) => [...old, view])
      setView('Monthly')
    } else if (view === 'Monthly') {
      setMonth(index + 1)
      setBack((old) => [...old, view])
      setView('Each day')
    } else if (view === 'Same month, different years') {
      setYear(Math.min(fromYear, toYear) + index)
      setBack((old) => [...old, view])
      setView('Each day')
    }
  }

  function choose(next: View) {
    setBack([])
    setView(next)
  }

  function goBack() {
    const last = back[back.length - 1]

    if (last === undefined) return

    setBack(back.slice(0, -1))
    setView(last)
  }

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
        There is no reading yet. Enter readings in the Reading tab to see the
        chart.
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

  // Rainy day = a day with more than 0 mm, counted over the period shown.
  const shownDates = (() => {
    const from = Math.min(fromYear, toYear)
    const to = Math.max(fromYear, toYear)

    if (view === 'Yearly') {
      return list.filter((row) => yearOf(row.date) >= from && yearOf(row.date) <= to)
    }
    if (view === 'Monthly') return list.filter((row) => yearOf(row.date) === year)
    if (view === 'Same month, different years') {
      return list.filter(
        (row) =>
          yearOf(row.date) >= from && yearOf(row.date) <= to && monthOf(row.date) === month
      )
    }

    return list.filter(
      (row) => yearOf(row.date) === year && monthOf(row.date) === month
    )
  })()

  const totalRain = total(shownDates.map((row) => row.rain))
  const rainyDays = shownDates.filter((row) => row.rain > 0).length

  const daysFilled = shownDates.length
  let daysInPeriod = 0

  {
    const from = Math.min(fromYear, toYear)
    const to = Math.max(fromYear, toYear)

    if (view === 'Yearly') {
      for (let y = from; y <= to; y += 1) daysInPeriod += y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 366 : 365
    } else if (view === 'Monthly') {
      daysInPeriod = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 366 : 365
    } else if (view === 'Same month, different years') {
      for (let y = from; y <= to; y += 1) daysInPeriod += daysIn(y, month)
    } else {
      daysInPeriod = daysIn(year, month)
    }
  }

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

  const clickable = view !== 'Each day'

  return (
    <div>
      <div className="wm-panel" style={{ marginBottom: '14px' }}>
        <div className="we-filters">
          <div className="wm-field" style={{ flex: '1 1 100%' }}>
            <label>View</label>
            <Pills label="Chart view" options={VIEWS} value={view} onChange={choose} />
          </div>

          {(view === 'Yearly' || view === 'Same month, different years') && (
            <>
              {yearSelect('ro-from', 'From year', fromYear, setFromYear)}
              {yearSelect('ro-to', 'To year', toYear, setToYear)}
            </>
          )}
          {(view === 'Monthly' || view === 'Each day') &&
            yearSelect('ro-year', 'Year', year, setYear)}
          {(view === 'Same month, different years' || view === 'Each day') && (
            <div className="wm-field">
              <label htmlFor="ro-month">Month</label>
              <select
                id="ro-month"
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
          {back.length > 0 && (
            <div className="wm-field" style={{ alignSelf: 'flex-end' }}>
              <button
                type="button"
                className="wm-button wm-secondary"
                onClick={goBack}
              >
                ← Back
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="we-cards">
        <div className="we-card">
          <small>Total rainfall</small>
          <strong>{show(totalRain)} mm</strong>
          <span>
            Days filled: {daysFilled} of {daysInPeriod}
          </span>
        </div>
        <div className="we-card">
          <small>Highest</small>
          <strong>{highest ? `${show(highest.value)} mm` : '-'}</strong>
          <span>{highest ? highest.label : ''}</span>
        </div>
        <div className="we-card">
          <small>Lowest</small>
          <strong>{lowest ? `${show(lowest.value)} mm` : '-'}</strong>
          <span>{lowest ? lowest.label : ''}</span>
        </div>
        <div className="we-card">
          <small>Rainy days</small>
          <strong>{rainyDays}</strong>
          <span>
            {values.length} of {bars.length} places have a reading
          </span>
        </div>
      </div>

      <div className="we-chart">
        <BarChart
          bars={bars}
          unit="Rainfall (mm)"
          baseZero
          label="Bar chart of the rainfall of this station"
          onBar={clickable ? drill : undefined}
        />
        <p className="wm-note">
          Each bar is the TOTAL rain of the period, and the scale starts at 0.
          {clickable ? ' Click a bar to see what is inside it.' : ''} A blank
          place means no reading.
        </p>
      </div>
    </div>
  )
}
