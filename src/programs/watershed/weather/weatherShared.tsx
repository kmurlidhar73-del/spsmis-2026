import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import {
  GREEN,
  GREEN_DARK,
  GREEN_SOFT,
  GREY_FILL,
  GREY_LINE,
  MUTED,
  buttonStyle,
  primaryButtonStyle,
} from '../structures/components/structureStyles'

// Pieces shared by the Weather Entry screens (Well Inventory and Rain Gauge):
// server calls, dates, small coloured tags, form boxes and the Save bar.

export const API = '/api/watershed/weather'
export const FIRST_YEAR = 1990

// ---- server calls ------------------------------------------------------

export async function call<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  url: string,
  body?: unknown
): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      data && typeof data.message === 'string'
        ? data.message
        : 'Something went wrong. Please try again.'
    )
  }

  return data as T
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

// The signed-in person's role decides who may add / change what.
export function useRole() {
  const [roleCode, setRoleCode] = useState('')

  useEffect(() => {
    let cancelled = false

    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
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
    // Program Admin creates wells and stations.
    isAdmin: roleCode === 'SUPER_ADMIN' || roleCode === 'PROGRAM_ADMIN',
    // Program Officer and Data Entry fill the details and readings.
    canFill: roleCode === 'PROGRAM_OFFICER' || roleCode === 'DATA_ENTRY',
  }
}

// ---- dates (always the computer's own calendar day) -----------------------

const pad = (n: number) => String(n).padStart(2, '0')

export function dateToText(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function todayText(): string {
  return dateToText(new Date())
}

export function thisYear(): number {
  return new Date().getFullYear()
}

// 2026-07-01 -> 01-07-2026 (how dates are shown on screen)
export function showDate(text: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)

  return match ? `${match[3]}-${match[2]}-${match[1]}` : text
}

export function nextDay(text: string): string {
  const [y, m, d] = text.split('-').map(Number)

  return dateToText(new Date(y, m - 1, d + 1))
}

export const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

export function plain(value: number): string {
  return String(Math.round(value * 100) / 100)
}

// ---- small look-and-feel pieces ------------------------------------------

const TAGS: Record<string, { bg: string; fg: string; line: string }> = {
  Public: { bg: '#E3EEFB', fg: '#17406E', line: '#B4CDEA' },
  Community: { bg: '#FFF1C9', fg: '#6B4A00', line: '#E8C766' },
  Private: { bg: '#E3F3E8', fg: '#1B5A3A', line: '#A9D4B8' },
  Agriculture: { bg: '#E3F3E8', fg: '#1B5A3A', line: '#A9D4B8' },
  Drinking: { bg: '#E3EEFB', fg: '#17406E', line: '#B4CDEA' },
  Others: { bg: '#EEF1EF', fg: '#44524B', line: '#D5DCD8' },
  'SHG Member': { bg: '#F3E8F8', fg: '#51286B', line: '#D4B7E4' },
  CRP: { bg: '#FDE8DF', fg: '#7A3314', line: '#EDBBA3' },
}

export function Tag({ name, label }: { name: string; label?: string }) {
  const look = TAGS[name] ?? TAGS.Others

  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 10px',
        borderRadius: '999px',
        background: look.bg,
        color: look.fg,
        border: `1px solid ${look.line}`,
        fontSize: '12px',
        fontWeight: 700,
        whiteSpace: 'nowrap',
      }}
    >
      {label ?? name}
    </span>
  )
}

export function Stat({
  label,
  value,
  tone = 'green',
}: {
  label: string
  value: string
  tone?: 'green' | 'blue' | 'amber'
}) {
  const colours = {
    green: { bg: GREEN_SOFT, fg: GREEN_DARK },
    blue: { bg: '#E3EEFB', fg: '#17406E' },
    amber: { bg: '#FFF1C9', fg: '#6B4A00' },
  }[tone]

  return (
    <div
      style={{
        padding: '10px 16px',
        background: colours.bg,
        borderRadius: '12px',
        minWidth: '120px',
      }}
    >
      <div style={{ fontSize: '12px', fontWeight: 700, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        {label}
      </div>
      <div style={{ fontSize: '22px', fontWeight: 700, color: colours.fg }}>{value}</div>
    </div>
  )
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div
      style={{
        padding: '36px 20px',
        textAlign: 'center',
        background: '#FAFCFB',
        border: `1px dashed ${GREY_LINE}`,
        borderRadius: '12px',
        color: MUTED,
      }}
    >
      <div style={{ fontSize: '17px', fontWeight: 700, color: GREEN_DARK, marginBottom: '4px' }}>
        {title}
      </div>
      <div style={{ fontSize: '14px' }}>{text}</div>
    </div>
  )
}

export const panelStyle: CSSProperties = {
  padding: '18px 20px',
  background: '#FFFFFF',
  border: '1px solid #B8C4BE',
  borderRadius: '14px',
  boxShadow: '0 1px 3px rgba(23, 58, 50, 0.08)',
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h4
      style={{
        margin: '0 0 12px',
        fontSize: '13px',
        fontWeight: 700,
        color: GREEN,
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
      }}
    >
      {children}
    </h4>
  )
}

export const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
  gap: '14px 18px',
}

export const textInputStyle: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '9px 11px',
  background: '#FFFFFF',
  color: GREEN_DARK,
  border: '1px solid #AAB9B0',
  borderRadius: '8px',
  fontFamily: 'inherit',
  fontSize: '15px',
}

export const lockedInputStyle: CSSProperties = {
  ...textInputStyle,
  background: GREY_FILL,
  border: `1px solid ${GREY_LINE}`,
}

export function Field({
  label,
  unit,
  hint,
  children,
}: {
  label: string
  unit?: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
      <span style={{ fontSize: '13px', fontWeight: 700, color: GREEN_DARK }}>
        {label}
        {unit && <span style={{ color: MUTED, fontWeight: 600 }}> ({unit})</span>}
      </span>
      {children}
      {hint && <span style={{ fontSize: '12px', color: MUTED }}>{hint}</span>}
    </label>
  )
}

// A typed box; `kind` only decides which keyboard / check the browser offers.
export function Box({
  value,
  onChange,
  disabled,
  kind = 'text',
  min,
  max,
  placeholder,
  maxLength,
  align,
}: {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  kind?: 'text' | 'number' | 'date' | 'time'
  min?: string
  max?: string
  placeholder?: string
  maxLength?: number
  align?: 'left' | 'right'
}) {
  return (
    <input
      type={kind}
      value={value}
      min={min}
      max={max}
      step={kind === 'number' ? 'any' : undefined}
      maxLength={maxLength}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      style={{
        ...(disabled ? lockedInputStyle : textInputStyle),
        textAlign: align ?? (kind === 'number' ? 'right' : 'left'),
      }}
    />
  )
}

// Two or three choices shown as round buttons (Y / N, Ownership...).
export function Choice({
  value,
  options,
  onChange,
  disabled,
}: {
  value: string
  options: string[]
  onChange: (value: string) => void
  disabled?: boolean
}) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
      {options.map((option) => {
        const on = value === option

        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(on && !disabled ? '' : option)}
            style={{
              padding: '7px 16px',
              borderRadius: '999px',
              border: `1px solid ${on ? GREEN : '#AAB9B0'}`,
              background: on ? GREEN : '#FFFFFF',
              color: on ? '#FFFFFF' : GREEN_DARK,
              fontFamily: 'inherit',
              fontSize: '14px',
              fontWeight: 600,
              cursor: disabled ? 'default' : 'pointer',
              opacity: disabled && !on ? 0.55 : 1,
            }}
          >
            {option}
          </button>
        )
      })}
    </div>
  )
}

// The year list: from this year back to 1990. It is made from the computer's
// date, so a new year appears by itself on 1 January.
export function YearSelect({
  value,
  onChange,
  withData,
  disabled,
}: {
  value: number
  onChange: (year: number) => void
  withData: number[]
  disabled?: boolean
}) {
  const years: number[] = []

  for (let year = thisYear(); year >= FIRST_YEAR; year--) years.push(year)

  return (
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
      <span style={{ fontSize: '13px', fontWeight: 700, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        Year
      </span>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ ...textInputStyle, width: '120px', fontWeight: 700 }}
      >
        {years.map((year) => (
          <option key={year} value={year}>
            {year}
            {withData.includes(year) ? '  •' : ''}
          </option>
        ))}
      </select>
    </label>
  )
}

export function Message({ ok, text }: { ok: boolean; text: string }) {
  if (!text) return null

  return (
    <div
      role={ok ? 'status' : 'alert'}
      style={{
        padding: '10px 14px',
        borderRadius: '8px',
        fontSize: '14px',
        fontWeight: 600,
        background: ok ? '#E3F3E8' : '#FDECEA',
        border: `1px solid ${ok ? '#A9D4B8' : '#E5A5A0'}`,
        color: ok ? '#1B5A3A' : '#8A1C14',
      }}
    >
      {text}
    </div>
  )
}

export function SaveBar({
  canEdit,
  dirty,
  saving,
  onSave,
  onUndo,
  note,
}: {
  canEdit: boolean
  dirty: boolean
  saving: boolean
  onSave: () => void
  onUndo: () => void
  note?: string
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        flexWrap: 'wrap',
        marginTop: '18px',
        paddingTop: '14px',
        borderTop: `1px solid ${GREY_LINE}`,
      }}
    >
      {canEdit ? (
        <>
          <button
            type="button"
            style={primaryButtonStyle}
            disabled={saving || !dirty}
            onClick={onSave}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
          <button type="button" style={buttonStyle} disabled={!dirty || saving} onClick={onUndo}>
            Undo changes
          </button>
          {dirty && (
            <span style={{ color: '#8A5A00', fontWeight: 700, fontSize: '13px' }}>
              Not saved yet
            </span>
          )}
        </>
      ) : (
        <span style={{ color: MUTED, fontSize: '13px' }}>
          Only the Program Officer and Data Entry fill this.
        </span>
      )}
      {note && <span style={{ color: MUTED, fontSize: '13px' }}>{note}</span>}
    </div>
  )
}

export const iconButtonStyle: CSSProperties = {
  ...buttonStyle,
  padding: '5px 12px',
  fontSize: '13px',
}

export const thStyle: CSSProperties = {
  padding: '10px 12px',
  textAlign: 'left',
  fontSize: '12px',
  fontWeight: 700,
  color: '#FFFFFF',
  background: GREEN,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  whiteSpace: 'nowrap',
}

export const tdStyle: CSSProperties = {
  padding: '8px 12px',
  fontSize: '14px',
  borderBottom: `1px solid ${GREY_LINE}`,
  verticalAlign: 'middle',
}

// ---- typed dates: dd-mm-yyyy on screen, yyyy-mm-dd to the server -----------

// Keeps only digits and puts the dashes in while typing: 25122026 -> 25-12-2026
export function formatTyping(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8)

  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`

  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`
}

// A typed date -> yyyy-mm-dd. It must be a real date, 1990 or later, and
// not in the future. An empty box gives '' when `optional` is true.
export function typedToIso(text: string, label: string, optional = false): string {
  const value = text.trim()

  if (value === '' && optional) return ''

  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value)

  if (!match) throw new Error(`${label}: type the date as dd-mm-yyyy.`)

  const [, day, month, year] = match
  const check = new Date(Number(year), Number(month) - 1, Number(day))

  if (
    check.getFullYear() !== Number(year) ||
    check.getMonth() !== Number(month) - 1 ||
    check.getDate() !== Number(day)
  ) {
    throw new Error(`${label}: this is not a real date.`)
  }

  if (Number(year) < FIRST_YEAR) {
    throw new Error(`${label}: the date cannot be before ${FIRST_YEAR}.`)
  }

  const iso = `${year}-${month}-${day}`

  if (iso > todayText()) throw new Error(`${label}: a future date cannot be entered.`)

  return iso
}

export function DateBox({
  value,
  onChange,
  disabled,
}: {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  return (
    <input
      type="text"
      inputMode="numeric"
      value={value}
      maxLength={10}
      placeholder="dd-mm-yyyy"
      disabled={disabled}
      onChange={(event) => onChange(formatTyping(event.target.value))}
      style={disabled ? lockedInputStyle : textInputStyle}
    />
  )
}

// ---- grid like the Measurement Book: Sr., grey header, bordered cells ------

export type Col<T> = {
  head: string
  width?: string
  align?: 'left' | 'right' | 'center'
  cell: (row: T) => ReactNode
}

const gridTh: CSSProperties = {
  position: 'sticky',
  top: 0,
  zIndex: 1,
  padding: '8px 8px',
  background: GREY_FILL,
  color: GREEN_DARK,
  border: `1px solid ${GREY_LINE}`,
  fontSize: '12px',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.03em',
  whiteSpace: 'nowrap',
}

const gridTd: CSSProperties = {
  padding: '6px 8px',
  border: `1px solid ${GREY_LINE}`,
  fontSize: '14px',
  height: '34px',
  boxSizing: 'border-box',
  verticalAlign: 'middle',
}

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  onRowClick,
  activeId,
  actions,
  minRows = 10,
  minWidth,
}: {
  columns: Col<T>[]
  rows: T[]
  onRowClick?: (row: T) => void
  activeId?: string
  actions?: (row: T) => ReactNode
  minRows?: number
  minWidth?: number
}) {
  const blanks = Math.max(0, minRows - rows.length)
  const span = columns.length + 1 + (actions ? 1 : 0)

  return (
    <div
      style={{
        overflow: 'auto',
        maxHeight: '600px',
        border: `1px solid ${GREY_LINE}`,
        borderRadius: '10px',
        background: '#FFFFFF',
      }}
    >
      <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: minWidth ?? 520 }}>
        <thead>
          <tr>
            <th style={{ ...gridTh, width: '44px', textAlign: 'center' }}>Sr.</th>
            {columns.map((col) => (
              <th key={col.head} style={{ ...gridTh, width: col.width, textAlign: col.align ?? 'left' }}>
                {col.head}
              </th>
            ))}
            {actions && <th style={{ ...gridTh, width: '84px' }} />}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={row.id}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              style={{
                background: row.id === activeId ? '#FFF8DC' : index % 2 ? '#F8FBF9' : '#FFFFFF',
                cursor: onRowClick ? 'pointer' : 'default',
              }}
            >
              <td style={{ ...gridTd, textAlign: 'center', color: MUTED }}>{index + 1}</td>
              {columns.map((col) => (
                <td key={col.head} style={{ ...gridTd, textAlign: col.align ?? 'left' }}>
                  {col.cell(row)}
                </td>
              ))}
              {actions && (
                <td style={{ ...gridTd, whiteSpace: 'nowrap', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                  {actions(row)}
                </td>
              )}
            </tr>
          ))}
          {Array.from({ length: blanks }).map((_, i) => (
            <tr key={`blank-${i}`}>
              <td style={{ ...gridTd, textAlign: 'center', color: '#B7C2BC' }}>{rows.length + i + 1}</td>
              <td style={gridTd} colSpan={span - 1} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ✎ and 🗑 of a row
export function RowButtons({
  onEdit,
  onDelete,
  editLabel = 'Edit',
}: {
  onEdit?: () => void
  onDelete?: () => void
  editLabel?: string
}) {
  const look: CSSProperties = {
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    fontSize: '16px',
    padding: '2px 6px',
  }

  return (
    <>
      {onEdit && (
        <button type="button" title={editLabel} aria-label={editLabel} style={look} onClick={onEdit}>
          ✎
        </button>
      )}
      {onDelete && (
        <button type="button" title="Delete" aria-label="Delete" style={look} onClick={onDelete}>
          🗑
        </button>
      )}
    </>
  )
}

export function Chips({ items }: { items: [string, string, ('green' | 'blue' | 'amber')?][] }) {
  return (
    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
      {items.map(([label, value, tone]) => (
        <Stat key={label} label={label} value={value} tone={tone ?? 'green'} />
      ))}
    </div>
  )
}

// Year + Month filters of a list. They only choose what the list shows.
export function PeriodFilter({
  year,
  month,
  onYear,
  onMonth,
}: {
  year: number
  month: number
  onYear: (year: number) => void
  onMonth: (month: number) => void
}) {
  const years: number[] = []

  for (let y = thisYear(); y >= FIRST_YEAR; y--) years.push(y)

  const label: CSSProperties = {
    fontSize: '12px',
    fontWeight: 700,
    color: MUTED,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  }

  return (
    <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
        <span style={label}>Year</span>
        <select
          value={year}
          onChange={(event) => onYear(Number(event.target.value))}
          style={{ ...textInputStyle, width: '130px', fontWeight: 700 }}
        >
          <option value={0}>All years</option>
          {years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </label>
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
        <span style={label}>Month</span>
        <select
          value={month}
          disabled={year === 0}
          onChange={(event) => onMonth(Number(event.target.value))}
          style={{ ...textInputStyle, width: '140px', fontWeight: 700 }}
        >
          <option value={0}>All months</option>
          {MONTHS.map((name, index) => (
            <option key={name} value={index + 1}>{name}</option>
          ))}
        </select>
      </label>
    </div>
  )
}

// ---- the "form on the left, grid on the right" tab ---------------------------

export type Draft = Record<string, string>

export function EntryTab<Row extends { id: string }>({
  noun,
  locationId,
  listUrl,
  canFill,
  withPeriod,
  blank,
  toDraft,
  toBody,
  renderForm,
  columns,
  tagOf,
  chips,
  onChanged,
  minWidth,
}: {
  noun: string
  locationId: string
  listUrl: string
  canFill: boolean
  withPeriod: boolean
  blank: Draft
  toDraft: (row: Row) => Draft
  toBody: (draft: Draft) => Record<string, unknown>
  renderForm: (draft: Draft, set: (key: string, value: string) => void) => ReactNode
  columns: Col<Row>[]
  tagOf: (draft: Draft) => string
  chips: (rows: Row[]) => ReactNode
  onChanged?: () => void
  minWidth?: number
}) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [year, setYear] = useState(thisYear())
  const [month, setMonth] = useState(0)
  const [draft, setDraft] = useState<Draft>(blank)
  const [editingId, setEditingId] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string }>({ ok: true, text: '' })
  const [version, setVersion] = useState(0)
  const where = `locationId=${encodeURIComponent(locationId)}`
  const period = withPeriod && year > 0 ? `&year=${year}${month > 0 ? `&month=${month}` : ''}` : ''

  useEffect(() => {
    let cancelled = false

    call<Row[]>('GET', `${listUrl}?${where}${period}`)
      .then((data) => {
        if (!cancelled) setRows(data)
      })
      .catch((failure) => {
        if (!cancelled) setMessage({ ok: false, text: errorText(failure) })
      })

    return () => {
      cancelled = true
    }
  }, [listUrl, where, period, version])

  const set = (key: string, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }))

  function clear() {
    setDraft(blank)
    setEditingId('')
  }

  function pick(row: Row) {
    if (!canFill) return

    setDraft(toDraft(row))
    setEditingId(row.id)
    setMessage({ ok: true, text: '' })
  }

  async function save() {
    let body: Record<string, unknown>

    try {
      body = { locationId, ...toBody(draft) }
    } catch (failure) {
      setMessage({ ok: false, text: errorText(failure) })
      return
    }

    setSaving(true)
    setMessage({ ok: true, text: '' })

    try {
      if (editingId) await call('PUT', `${listUrl}/${editingId}?${where}`, body)
      else await call('POST', `${listUrl}?${where}`, body)

      setMessage({ ok: true, text: editingId ? 'Changes saved.' : 'Saved.' })
      clear()
      setVersion((v) => v + 1)
      onChanged?.()
    } catch (failure) {
      setMessage({ ok: false, text: errorText(failure) })
    } finally {
      setSaving(false)
    }
  }

  async function remove(row: Row) {
    if (!window.confirm(`Delete this ${noun}? This cannot be undone.`)) return

    try {
      await call('DELETE', `${listUrl}/${row.id}?${where}`)
      if (row.id === editingId) clear()
      setMessage({ ok: true, text: 'Deleted.' })
      setVersion((v) => v + 1)
      onChanged?.()
    } catch (failure) {
      setMessage({ ok: false, text: errorText(failure) })
    }
  }

  const tag = tagOf(draft)

  return (
    <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
      {canFill && (
        <div style={{ ...panelStyle, flex: '0 0 320px', maxWidth: '100%', boxSizing: 'border-box' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <SectionTitle>{editingId ? 'Edit entry' : `New ${noun}`}</SectionTitle>
            {editingId && tag && <Tag name="Others" label={tag} />}
            <span style={{ flexGrow: 1 }} />
            {editingId && (
              <button type="button" title="Cancel editing" aria-label="Cancel editing" style={iconButtonStyle} onClick={clear}>
                ✕
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {renderForm(draft, set)}
          </div>
          <div style={{ display: 'flex', gap: '10px', marginTop: '16px', alignItems: 'center' }}>
            <button type="button" style={primaryButtonStyle} disabled={saving} onClick={() => void save()}>
              {saving ? 'Saving...' : editingId ? 'Save changes' : 'Save'}
            </button>
          </div>
          <div style={{ marginTop: '10px' }}>
            <Message ok={message.ok} text={message.text} />
          </div>
        </div>
      )}

      <div style={{ flex: '1 1 460px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {!canFill && (
          <div style={{ color: MUTED, fontSize: '13px' }}>Only the Program Officer and Data Entry fill this.</div>
        )}
        {withPeriod && (
          <PeriodFilter
            year={year}
            month={month}
            onYear={(value) => {
              setYear(value)
              if (value === 0) setMonth(0)
            }}
            onMonth={setMonth}
          />
        )}
        {rows !== null && chips(rows)}
        {!canFill && <Message ok={message.ok} text={message.text} />}
        <DataTable
          columns={columns}
          rows={rows ?? []}
          activeId={editingId}
          onRowClick={canFill ? pick : undefined}
          minWidth={minWidth}
          actions={
            canFill
              ? (row) => <RowButtons onEdit={() => pick(row)} onDelete={() => void remove(row)} />
              : undefined
          }
        />
        {rows === null && <p style={{ color: MUTED, margin: 0 }}>Loading...</p>}
      </div>
    </div>
  )
}

// ---- choose a Participant from a search window ----------------------------

export type Person = { id: string; name: string; fatherName: string; villageName: string | null }

function PersonWindow({
  locationId,
  onPick,
  onClose,
}: {
  locationId: string
  onPick: (person: Person) => void
  onClose: () => void
}) {
  const [text, setText] = useState('')
  const [found, setFound] = useState<Person[]>([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (text.trim().length < 2) {
      setFound([])
      return
    }

    let cancelled = false
    setSearching(true)

    const timer = window.setTimeout(() => {
      call<Person[]>(
        'GET',
        `${API}/members?locationId=${encodeURIComponent(locationId)}&q=${encodeURIComponent(text.trim())}`
      )
        .then((rows) => {
          if (!cancelled) setFound(rows)
        })
        .catch(() => {
          if (!cancelled) setFound([])
        })
        .finally(() => {
          if (!cancelled) setSearching(false)
        })
    }, 300)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [text, locationId])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Participants"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(23, 58, 50, 0.45)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '8vh',
      }}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        style={{ ...panelStyle, width: 'min(680px, 94vw)', maxHeight: '78vh', display: 'flex', flexDirection: 'column', gap: '12px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <SectionTitle>Participants of this Location</SectionTitle>
          <span style={{ flexGrow: 1 }} />
          <button type="button" style={iconButtonStyle} onClick={onClose}>Close</button>
        </div>
        <input
          type="search"
          autoFocus
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Type at least 2 letters of the name or father / husband name"
          style={textInputStyle}
        />
        <div style={{ overflow: 'auto', border: `1px solid ${GREY_LINE}`, borderRadius: '8px', minHeight: '160px' }}>
          {text.trim().length < 2 && <div style={{ padding: '12px', color: MUTED }}>Start typing to search.</div>}
          {searching && <div style={{ padding: '12px', color: MUTED }}>Searching...</div>}
          {!searching && text.trim().length >= 2 && found.length === 0 && (
            <div style={{ padding: '12px', color: MUTED }}>No participant found.</div>
          )}
          {found.length > 0 && (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Name', 'Father / Husband', 'Village'].map((head) => (
                    <th key={head} style={{ ...gridTh, textAlign: 'left' }}>{head}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {found.map((person) => (
                  <tr key={person.id} onClick={() => onPick(person)} style={{ cursor: 'pointer' }}>
                    <td style={{ ...gridTd, fontWeight: 700 }}>{person.name}</td>
                    <td style={gridTd}>{person.fatherName}</td>
                    <td style={gridTd}>{person.villageName ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}

// A box that shows the chosen Participant and opens the search window.
export function PersonField({
  locationId,
  name,
  disabled,
  onChange,
}: {
  locationId: string
  name: string
  disabled?: boolean
  onChange: (id: string, name: string) => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
      <div
        style={{
          ...(disabled ? lockedInputStyle : textInputStyle),
          flex: 1,
          fontWeight: name ? 700 : 400,
          color: name ? GREEN_DARK : MUTED,
          minHeight: '38px',
        }}
      >
        {name || 'Not chosen'}
      </div>
      {!disabled && (
        <button type="button" style={iconButtonStyle} onClick={() => setOpen(true)}>
          {name ? 'Change' : 'Choose'}
        </button>
      )}
      {open && (
        <PersonWindow
          locationId={locationId}
          onClose={() => setOpen(false)}
          onPick={(person) => {
            onChange(person.id, person.name)
            setOpen(false)
          }}
        />
      )}
    </div>
  )
}

// ---- charts (drawn by hand, no library) --------------------------------------

function niceMax(value: number): number {
  if (value <= 0) return 10

  const power = Math.pow(10, Math.floor(Math.log10(value)))
  const part = value / power
  const nice = part <= 1 ? 1 : part <= 2 ? 2 : part <= 5 ? 5 : 10

  return nice * power
}

function niceStep(rough: number): number {
  if (rough <= 0) return 1

  const power = Math.pow(10, Math.floor(Math.log10(rough)))
  const part = rough / power
  const nice = part <= 1 ? 1 : part <= 2 ? 2 : part <= 5 ? 5 : 10

  return nice * power
}

export type Bar = { label: string; value: number | null; note?: string }

// A bar with value null was never entered: it is drawn as an empty slot,
// not as zero.
export function BarChart({
  bars,
  unit,
  onPick,
}: {
  bars: Bar[]
  unit: string
  onPick?: (index: number) => void
}) {
  const count = Math.max(bars.length, 1)
  const width = Math.max(680, count * 44 + 90)
  const height = 300
  const left = 58
  const right = 16
  const top = 24
  const bottom = 44
  const top100 = niceMax(Math.max(0, ...bars.map((bar) => bar.value ?? 0)))
  const plotHeight = height - top - bottom
  const slot = (width - left - right) / count
  const barWidth = Math.min(34, slot * 0.62)
  const ticks = [0, 1, 2, 3, 4, 5].map((i) => (top100 / 5) * i)

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width > 680 ? width : '100%'}
        style={{ display: 'block', maxWidth: width > 680 ? 'none' : '100%' }}
        role="img"
        aria-label="Bar chart"
      >
        {ticks.map((tick) => {
          const y = height - bottom - (tick / top100) * plotHeight

          return (
            <g key={tick}>
              <line x1={left} x2={width - right} y1={y} y2={y} stroke="#E3E9E5" />
              <text x={left - 8} y={y + 4} textAnchor="end" fontSize="11" fill={MUTED}>
                {plain(tick)}
              </text>
            </g>
          )
        })}
        <text x={14} y={top - 8} fontSize="11" fill={MUTED}>{unit}</text>
        {bars.map((bar, index) => {
          const x = left + slot * index + (slot - barWidth) / 2
          const mid = left + slot * index + slot / 2

          if (bar.value === null) {
            return (
              <g key={index}>
                <title>{`${bar.label}: not entered`}</title>
                <line x1={x} x2={x + barWidth} y1={height - bottom - 1} y2={height - bottom - 1} stroke="#B7C2BC" strokeDasharray="3 3" />
                <text x={mid} y={height - bottom + 16} textAnchor="middle" fontSize="11" fill="#9AA8A1">
                  {bar.label}
                </text>
              </g>
            )
          }

          const h = (bar.value / top100) * plotHeight

          return (
            <g
              key={index}
              onClick={onPick ? () => onPick(index) : undefined}
              style={{ cursor: onPick ? 'pointer' : 'default' }}
            >
              <title>{`${bar.label}: ${plain(bar.value)} ${unit}${bar.note ? ` (${bar.note})` : ''}`}</title>
              <rect x={x} y={height - bottom - h} width={barWidth} height={Math.max(h, bar.value > 0 ? 1 : 0)} rx={3} fill="#2F7DB5" />
              {count <= 16 && bar.value > 0 && (
                <text x={mid} y={height - bottom - h - 5} textAnchor="middle" fontSize="11" fill={GREEN_DARK} fontWeight={700}>
                  {plain(bar.value)}
                </text>
              )}
              <text x={mid} y={height - bottom + 16} textAnchor="middle" fontSize="11" fill={GREEN_DARK}>
                {bar.label}
              </text>
            </g>
          )
        })}
        <line x1={left} x2={width - right} y1={height - bottom} y2={height - bottom} stroke="#8FA198" />
      </svg>
    </div>
  )
}

export type Dot = { label: string; value: number; note?: string }

// Line with dots. The up-and-down scale is cut to the data (it does not
// start from 0), so small changes stay visible.
export function LineChart({
  dots,
  unit,
  onPick,
}: {
  dots: Dot[]
  unit: string
  onPick?: (index: number) => void
}) {
  const count = Math.max(dots.length, 1)
  const width = Math.max(680, count * 36 + 90)
  const height = 300
  const left = 62
  const right = 20
  const top = 24
  const bottom = 48
  const values = dots.map((dot) => dot.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const pad = max - min > 0 ? (max - min) * 0.15 : 1
  const step = niceStep((max - min + pad * 2) / 4)
  const low = Math.floor((min - pad) / step) * step
  const high = Math.ceil((max + pad) / step) * step
  const ticks: number[] = []

  for (let tick = low; tick <= high + step / 2; tick += step) {
    ticks.push(Math.round(tick * 1000) / 1000)
  }

  const plotHeight = height - top - bottom
  const slot = (width - left - right) / count
  const xOf = (i: number) => left + slot * i + slot / 2
  const yOf = (value: number) => height - bottom - ((value - low) / (high - low)) * plotHeight
  const every = Math.max(1, Math.ceil(54 / slot))
  const path = dots.map((dot, i) => `${i === 0 ? 'M' : 'L'}${xOf(i)},${yOf(dot.value)}`).join(' ')

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width > 680 ? width : '100%'}
        style={{ display: 'block', maxWidth: width > 680 ? 'none' : '100%' }}
        role="img"
        aria-label="Line chart"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={left} x2={width - right} y1={yOf(tick)} y2={yOf(tick)} stroke="#E3E9E5" />
            <text x={left - 8} y={yOf(tick) + 4} textAnchor="end" fontSize="11" fill={MUTED}>
              {plain(tick)}
            </text>
          </g>
        ))}
        <text x={14} y={top - 8} fontSize="11" fill={MUTED}>{unit}</text>
        {dots.length > 1 && <path d={path} fill="none" stroke="#2F7DB5" strokeWidth={2} />}
        {dots.map((dot, i) => (
          <g
            key={i}
            onClick={onPick ? () => onPick(i) : undefined}
            style={{ cursor: onPick ? 'pointer' : 'default' }}
          >
            <title>{`${dot.label}: ${plain(dot.value)} ${unit}${dot.note ? ` (${dot.note})` : ''}`}</title>
            <circle cx={xOf(i)} cy={yOf(dot.value)} r={4.5} fill="#FFFFFF" stroke="#2F7DB5" strokeWidth={2} />
            {i % every === 0 && (
              <text x={xOf(i)} y={height - bottom + 16} textAnchor="middle" fontSize="11" fill={GREEN_DARK}>
                {dot.label}
              </text>
            )}
          </g>
        ))}
        <line x1={left} x2={width - right} y1={height - bottom} y2={height - bottom} stroke="#8FA198" />
      </svg>
    </div>
  )
}

// A small choice of 2-3 modes (Yearly | Monthly | Daily)
export function ModeButtons<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: [T, string][]
  onChange: (value: T) => void
}) {
  return (
    <div style={{ display: 'inline-flex', border: `1px solid ${GREEN}`, borderRadius: '999px', overflow: 'hidden' }}>
      {options.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          style={{
            padding: '7px 18px',
            border: 'none',
            background: value === key ? GREEN : '#FFFFFF',
            color: value === key ? '#FFFFFF' : GREEN_DARK,
            fontFamily: 'inherit',
            fontSize: '14px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

// A list box (Season, Irrigation Method...)
export function SelectBox({
  value,
  options,
  onChange,
  placeholder = 'Choose',
  disabled,
}: {
  value: string
  options: string[]
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
}) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      style={disabled ? lockedInputStyle : textInputStyle}
    >
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option} value={option}>{option}</option>
      ))}
    </select>
  )
}
