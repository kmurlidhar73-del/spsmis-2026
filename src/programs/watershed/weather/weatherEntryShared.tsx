import { useEffect, useState } from 'react'

// Pieces shared by the Weather Entry screens of the program teams (Well
// entry now, Rain Gauge entry next): the signed-in role, small number
// helpers, month names, the bar chart and the extra look. The basic look
// (.weather-master) comes from weatherMasterShared.tsx.

export const WEATHER_API = '/api/weather'

// ---- who is signed in ------------------------------------------------------

export function useRole() {
  const [roleCode, setRoleCode] = useState('')

  useEffect(() => {
    let cancelled = false

    fetch('/api/auth/me')
      .then((response) => (response.ok ? response.json() : null))
      .then((me) => {
        if (!cancelled) setRoleCode(me?.roleCode ?? '')
      })
      .catch(() => undefined)

    return () => {
      cancelled = true
    }
  }, [])

  return {
    roleCode,
    // Program Officer and Data Entry fill the tabs.
    canFill: roleCode === 'PROGRAM_OFFICER' || roleCode === 'DATA_ENTRY',
    // They, the Program Admin and the Super Admin (who can do all that a
    // Program Admin can) add a well or station to the list and deselect it.
    canHold:
      roleCode === 'PROGRAM_OFFICER' ||
      roleCode === 'DATA_ENTRY' ||
      roleCode === 'PROGRAM_ADMIN' ||
      roleCode === 'SUPER_ADMIN',
  }
}

// ---- the Deselect alert ----------------------------------------------------

// "Are you sure" window with No / Yes, used before a well or station leaves
// the list of the program.
export function DeselectDialog({
  title,
  text,
  onNo,
  onYes,
}: {
  title: string
  text: string
  onNo: () => void
  onYes: () => void
}) {
  return (
    <div
      className="wm-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
      onClick={onNo}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onNo()
      }}
    >
      <div
        className="wm-dialog we-alert"
        style={{ maxWidth: '460px' }}
        onClick={(event) => event.stopPropagation()}
      >
        <h3 style={{ margin: '0 0 8px', color: '#9B1C1C' }}>{title}</h3>
        <p style={{ margin: '0 0 16px' }}>{text}</p>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
          <button type="button" className="wm-small-button" autoFocus onClick={onNo}>
            No, keep it
          </button>
          <button
            type="button"
            className="wm-small-button we-danger-solid"
            onClick={onYes}
          >
            Yes, Deselect
          </button>
        </div>
      </div>
    </div>
  )
}

// ---- numbers ----------------------------------------------------------------

// A saved number goes into a text box.
export function numText(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value)
}

// Two decimals at most, no useless zeros (12.5, 7, 0.25).
export function show(value: number | null | undefined): string {
  if (value === null || value === undefined) return '-'

  return String(Math.round(value * 100) / 100)
}

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export const SHORT_MONTHS = MONTHS.map((month) => month.slice(0, 3))

export function thisYear(): number {
  return new Date().getFullYear()
}

// Today as dd-mm-yyyy (the computer's own calendar day).
export function todayDmy(): string {
  const now = new Date()
  const day = String(now.getDate()).padStart(2, '0')
  const month = String(now.getMonth() + 1).padStart(2, '0')

  return `${day}-${month}-${now.getFullYear()}`
}

export function yearOf(iso: string): number {
  return Number(iso.slice(0, 4))
}

export function monthOf(iso: string): number {
  return Number(iso.slice(5, 7))
}

// ---- bar chart ---------------------------------------------------------------

export type Bar = {
  label: string
  value: number | null
  // The line shown when the mouse rests on the bar.
  tip: string
}

// A simple bar chart. A bar with no value stays blank. With baseZero the
// scale starts at 0 (rainfall); without it the scale is cut to the data
// range (water level elevation).
export function BarChart({
  bars,
  unit,
  baseZero,
  label,
  onBar,
}: {
  bars: Bar[]
  unit: string
  baseZero: boolean
  label: string
  onBar?: (index: number) => void
}) {
  const width = 720
  const height = 300
  const left = 62
  const right = 12
  const top = 16
  const bottom = 52

  const values = bars
    .map((bar) => bar.value)
    .filter((value): value is number => value !== null)

  if (values.length === 0) {
    return <p className="wm-empty">There is no data to draw yet.</p>
  }

  const dataMin = Math.min(...values)
  const dataMax = Math.max(...values)

  let low = baseZero ? 0 : dataMin
  let high = dataMax

  if (!baseZero) {
    const spread = high - low || Math.max(Math.abs(high) * 0.05, 1)

    low -= spread * 0.15
    high += spread * 0.1
  } else if (high <= 0) {
    high = 1
  } else {
    high *= 1.1
  }

  const plotWidth = width - left - right
  const plotHeight = height - top - bottom
  const slot = plotWidth / bars.length
  const barWidth = Math.min(slot * 0.7, 56)
  const y = (value: number) =>
    top + plotHeight - ((value - low) / (high - low)) * plotHeight

  const ticks = Array.from({ length: 5 }, (_, i) => low + ((high - low) * i) / 4)
  const showValues = bars.length <= 14
  const skip = Math.ceil(bars.length / 16)

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <text x={14} y={top + plotHeight / 2} fontSize={12} fill="#52665C"
        transform={`rotate(-90 14 ${top + plotHeight / 2})`} textAnchor="middle">
        {unit}
      </text>

      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)}
            stroke="#E3ECE6" />
          <text x={left - 8} y={y(tick) + 4} fontSize={11} fill="#52665C"
            textAnchor="end">
            {show(tick)}
          </text>
        </g>
      ))}

      {bars.map((bar, index) => {
        const centre = left + slot * index + slot / 2
        const clickable = Boolean(onBar) && bar.value !== null

        return (
          <g
            key={`${bar.label}-${index}`}
            style={clickable ? { cursor: 'pointer' } : undefined}
            onClick={clickable ? () => onBar?.(index) : undefined}
          >
            <title>{bar.tip}</title>
            {bar.value !== null && (
              <>
                <rect
                  x={centre - barWidth / 2}
                  y={y(bar.value)}
                  width={barWidth}
                  height={Math.max(top + plotHeight - y(bar.value), 1)}
                  fill="#226C50"
                  rx={2}
                />
                {showValues && (
                  <text x={centre} y={y(bar.value) - 5} fontSize={11}
                    fill="#173A32" textAnchor="middle">
                    {show(bar.value)}
                  </text>
                )}
              </>
            )}
            {index % skip === 0 && (
              <text x={centre} y={height - bottom + 18} fontSize={11}
                fill="#52665C" textAnchor="middle">
                {bar.label}
              </text>
            )}
          </g>
        )
      })}

      <line x1={left} x2={left} y1={top} y2={top + plotHeight} stroke="#B8D3C2" />
      <line x1={left} x2={width - right} y1={top + plotHeight}
        y2={top + plotHeight} stroke="#B8D3C2" />
    </svg>
  )
}

// ---- extra look ---------------------------------------------------------------

export const weatherEntryCss = `
  .weather-master .we-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 22px;
    padding: 12px 16px;
    background: #E8F2EB;
    border: 1px solid #B8D3C2;
    border-radius: 12px;
  }
  .weather-master .we-strip div { min-width: 0; }
  .weather-master .we-strip dt {
    margin: 0;
    font-size: 12px;
    color: #52665C;
  }
  .weather-master .we-strip dd {
    margin: 0;
    font-weight: bold;
    overflow-wrap: anywhere;
  }
  .weather-master .we-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 16px 0;
    border-bottom: 2px solid #B8D3C2;
  }
  .weather-master .we-tab {
    padding: 10px 18px;
    background: #FFFFFF;
    color: #173A32;
    border: 1px solid #B8D3C2;
    border-bottom: 0;
    border-radius: 8px 8px 0 0;
    cursor: pointer;
    font: inherit;
  }
  .weather-master .we-tab-on {
    background: #226C50;
    color: #FFFFFF;
    border-color: #226C50;
    font-weight: bold;
  }
  .weather-master .we-danger {
    color: #9B1C1C;
    border-color: #C0392B;
  }
  .weather-master .we-danger:hover:not(:disabled) {
    background: #FBEAEA;
  }
  .weather-master .we-danger-solid {
    background: #C0392B;
    border-color: #C0392B;
    color: #FFFFFF;
    font-weight: bold;
  }
  .weather-master .we-danger-solid:hover:not(:disabled) {
    background: #9B1C1C;
  }
  .weather-master .we-section {
    margin: 0 0 6px;
    padding-bottom: 4px;
    border-bottom: 1px solid #B8D3C2;
    font-size: 16px;
  }
  .weather-master .we-three {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
  }
  .weather-master .we-three .wm-field { margin-bottom: 12px; }
  .weather-master .we-panel-body { padding: 20px; }
  .weather-master .we-filters {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding: 12px 16px;
    border-bottom: 1px solid #B8D3C2;
    background: #F5F7F4;
  }
  .weather-master .we-filters .wm-field { margin: 0; min-width: 130px; }
  .weather-master .we-cards {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    margin: 14px 0;
  }
  .weather-master .we-card {
    padding: 12px 14px;
    background: #FFFFFF;
    border: 1px solid #B8D3C2;
    border-radius: 10px;
  }
  .weather-master .we-card small { color: #52665C; }
  .weather-master .we-card strong { display: block; font-size: 22px; }
  .weather-master .we-card span { font-size: 13px; color: #52665C; }
  .weather-master .we-chart {
    padding: 14px;
    background: #FFFFFF;
    border: 1px solid #B8D3C2;
    border-radius: 12px;
  }
  .weather-master .we-right { text-align: right; }
  .weather-master .we-table-wrap { overflow-x: auto; }
  @media (max-width: 850px) {
    .weather-master .we-three { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .weather-master .we-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (max-width: 520px) {
    .weather-master .we-three { grid-template-columns: minmax(0, 1fr); }
  }
`
