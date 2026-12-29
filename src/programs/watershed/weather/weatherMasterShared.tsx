import { useState } from 'react'
import type { ReactNode } from 'react'
import { MemberPickerWindow } from '../estimates/components/MasterPickerWindow'
import type { MemberLite } from '../estimates/components/participants'

// Pieces shared by the Well Master and the Rain Gauge Master:
// server calls, typed dates, the Participant search window, the pill
// buttons and the look (same green look as Structure Master).

export const MASTER_API = '/api/weather-masters'

export async function api<T>(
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

export type LocationOption = { id: string; spsCode: string; name: string }

export type VillageOption = {
  id: string
  name: string
  panchayatName: string
}

export type Person = {
  id: string
  name: string
  fatherName: string
  villageName: string | null
}

// ---- dates: typed as dd-mm-yyyy on the screen, yyyy-mm-dd in the database ----

export function isoToDmy(iso: string | null | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return ''

  return `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`
}

// Puts the dashes in while the person types digits.
export function typedDate(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8)

  if (digits.length > 4) {
    return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`
  }

  if (digits.length > 2) return `${digits.slice(0, 2)}-${digits.slice(2)}`

  return digits
}

// Blank is allowed (returns ''). Otherwise: a real date, 1990 or later,
// not in the future. Returns the date as yyyy-mm-dd, or null if wrong.
export function dmyToIso(text: string): string | null {
  const clean = text.trim()

  if (clean === '') return ''

  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(clean)

  if (!match) return null

  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  const date = new Date(year, month - 1, day)

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    year < 1990 ||
    date.getTime() > Date.now()
  ) {
    return null
  }

  return `${match[3]}-${match[2]}-${match[1]}`
}

// ---- Participant search window ------------------------------------------------

export function PersonPicker({
  locationId,
  name,
  disabled,
  placeholder,
  onPick,
}: {
  locationId: string
  name: string
  disabled?: boolean
  placeholder?: string
  onPick: (person: Person) => void
}) {
  const [open, setOpen] = useState(false)
  const [members, setMembers] = useState<MemberLite[]>([])
  const [loadError, setLoadError] = useState('')

  // Same "Saved Members" window the structure forms use: the whole list of
  // the Location shows at once, with Search Name / Village / Account below.
  function openWindow() {
    setLoadError('')
    api<MemberLite[]>(
      'GET',
      `/api/locations/${encodeURIComponent(locationId)}/households/member-records`
    )
      .then((rows) => {
        setMembers(rows)
        setOpen(true)
      })
      .catch((error) => setLoadError(errorText(error)))
  }

  return (
    <div className="wm-person">
      <div className={name ? 'wm-person-name' : 'wm-person-name wm-empty-name'}>
        {name || placeholder || 'Not chosen'}
      </div>
      <button
        type="button"
        className="wm-small-button"
        disabled={disabled || !locationId}
        onClick={openWindow}
      >
        {name ? 'Change' : 'Choose'}
      </button>
      {loadError && (
        <p role="alert" style={{ color: '#a33', margin: '4px 0 0' }}>
          {loadError}
        </p>
      )}
      {open && (
        <MemberPickerWindow
          members={members}
          onClose={() => setOpen(false)}
          onPick={(id) => {
            const member = members.find((item) => item.id === id)

            if (member) {
              onPick({
                id: member.id,
                name: member.name,
                fatherName: member.fatherHusbandName,
                villageName: member.villageName,
              })
            }

            setOpen(false)
          }}
        />
      )}
    </div>
  )
}

// ---- small form pieces ------------------------------------------------------

export function Pills<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string
  options: readonly T[]
  value: T | ''
  onChange: (value: T) => void
  disabled?: boolean
}) {
  return (
    <div className="wm-pills" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          className={value === option ? 'wm-pill wm-pill-on' : 'wm-pill'}
          aria-pressed={value === option}
          disabled={disabled}
          onClick={() => onChange(option)}
        >
          {option}
        </button>
      ))}
    </div>
  )
}

export function RowActions({
  onEdit,
  onDelete,
  what,
  disabled,
}: {
  onEdit: () => void
  onDelete: () => void
  what: string
  disabled?: boolean
}): ReactNode {
  return (
    <span className="wm-row-actions">
      <button
        type="button"
        className="wm-icon-button"
        aria-label={`Edit ${what}`}
        title="Edit"
        disabled={disabled}
        onClick={(event) => {
          event.stopPropagation()
          onEdit()
        }}
      >
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
          <path d="m13.5 6.5 4 4" />
        </svg>
      </button>
      <button
        type="button"
        className="wm-icon-button wm-icon-danger"
        aria-label={`Delete ${what}`}
        title="Delete"
        disabled={disabled}
        onClick={(event) => {
          event.stopPropagation()
          onDelete()
        }}
      >
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 7h16" />
          <path d="M9 7V4h6v3" />
          <path d="M6.5 7l1 13h9l1-13" />
          <path d="M10 11v6M14 11v6" />
        </svg>
      </button>
    </span>
  )
}

// ---- look (same green look as Structure Master) -------------------------------

export const weatherMasterCss = `
  .weather-master {
    color: #173A32;
    font-family: Arial, sans-serif;
    line-height: 1.5;
  }
  .weather-master * { box-sizing: border-box; }
  .weather-master .wm-layout {
    display: grid;
    grid-template-columns: minmax(0, 0.47fr) minmax(0, 1fr);
    gap: 20px;
    align-items: start;
  }
  .weather-master .wm-panel {
    min-width: 0;
    background: #FFFFFF;
    border: 1px solid #B8D3C2;
    border-radius: 12px;
    overflow: hidden;
  }
  .weather-master .wm-panel-heading {
    margin: 0;
    padding: 16px 20px;
    background: #E8F2EB;
    border-bottom: 1px solid #B8D3C2;
    font-size: 20px;
  }
  .weather-master .wm-form-body { padding: 20px; }
  .weather-master fieldset { min-width: 0; border: 0; padding: 0; margin: 0; }
  .weather-master .wm-field { margin-bottom: 18px; }
  .weather-master .wm-two {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 14px;
  }
  .weather-master label {
    display: block;
    margin-bottom: 6px;
    font-weight: bold;
  }
  .weather-master input,
  .weather-master select,
  .weather-master textarea {
    display: block;
    width: 100%;
    padding: 11px 12px;
    background: #FFFFFF;
    color: #173A32;
    border: 1px solid #AAB9B0;
    border-radius: 7px;
    font: inherit;
  }
  .weather-master input[readonly],
  .weather-master input:disabled,
  .weather-master select:disabled {
    background: #EEF1EF;
    color: #52665C;
  }
  .weather-master textarea { resize: vertical; }
  .weather-master .wm-note {
    margin: 6px 0 0;
    color: #52665C;
    font-size: 14px;
  }
  .weather-master .wm-actions { display: flex; flex-wrap: wrap; gap: 10px; }
  .weather-master .wm-button {
    padding: 10px 18px;
    background: #226C50;
    color: #FFFFFF;
    border: 1px solid #226C50;
    border-radius: 7px;
    cursor: pointer;
    font: inherit;
  }
  .weather-master .wm-secondary { background: #FFFFFF; color: #173A32; }
  .weather-master button:disabled { cursor: not-allowed; opacity: 0.6; }
  .weather-master .wm-pills { display: flex; flex-wrap: wrap; gap: 8px; }
  .weather-master .wm-pill {
    padding: 9px 18px;
    background: #FFFFFF;
    color: #173A32;
    border: 1px solid #AAB9B0;
    border-radius: 999px;
    cursor: pointer;
    font: inherit;
  }
  .weather-master .wm-pill-on {
    background: #226C50;
    color: #FFFFFF;
    border-color: #226C50;
  }
  .weather-master .wm-person { display: flex; gap: 8px; align-items: stretch; }
  .weather-master .wm-person-name {
    flex: 1;
    min-width: 0;
    padding: 11px 12px;
    background: #FFFFFF;
    border: 1px solid #AAB9B0;
    border-radius: 7px;
    font-weight: bold;
    overflow-wrap: anywhere;
  }
  .weather-master .wm-empty-name {
    background: #EEF1EF;
    color: #52665C;
    font-weight: normal;
  }
  .weather-master .wm-small-button {
    padding: 8px 14px;
    background: #FFFFFF;
    color: #173A32;
    border: 1px solid #226C50;
    border-radius: 7px;
    cursor: pointer;
    font: inherit;
  }
  .weather-master .wm-record-window { height: 420px; overflow: auto; }
  .weather-master table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
  }
  .weather-master th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: #E8F2EB;
    color: #173A32;
    font-size: 14px;
  }
  .weather-master th,
  .weather-master td {
    padding: 10px 12px;
    border: 1px solid #B8D3C2;
    vertical-align: top;
    overflow-wrap: break-word;
  }
  .weather-master .wm-grid td:first-child,
  .weather-master .wm-grid td:last-child,
  .weather-master .wm-grid th:first-child,
  .weather-master .wm-grid th:last-child {
    white-space: nowrap;
  }
  .weather-master .wm-grid tbody tr { cursor: pointer; }
  .weather-master .wm-grid tbody tr:hover td { background: #F5F9F6; }
  .weather-master .wm-selected td { background: #E8F2EB; }
  .weather-master .wm-record-button {
    display: block;
    width: 100%;
    padding: 0;
    background: transparent;
    color: #173A32;
    border: 0;
    text-align: left;
    cursor: pointer;
    font: inherit;
    font-weight: bold;
  }
  .weather-master .wm-record-button:hover { text-decoration: underline; }
  .weather-master .wm-row-actions { display: inline-flex; gap: 6px; }
  .weather-master .wm-icon-button {
    width: 32px;
    height: 32px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: #FFFFFF;
    color: #226C50;
    border: 1px solid #B8D3C2;
    border-radius: 7px;
    cursor: pointer;
  }
  .weather-master .wm-icon-danger { color: #A12622; border-color: #E3B7B5; }
  .weather-master .wm-search {
    padding: 16px 20px;
    border-top: 1px solid #B8D3C2;
    background: #F5F7F4;
  }
  .weather-master .wm-search-controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 12px;
    align-items: end;
  }
  .weather-master .wm-hidden-text {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  .weather-master .wm-empty { padding: 20px; }
  .weather-master .wm-error { color: #A12622; }
  .weather-master .wm-success { color: #226C50; }
  .weather-master :is(button, input, select, textarea):focus-visible,
  .weather-master .wm-click-row:focus-visible {
    outline: 3px solid #8BBBA2;
    outline-offset: 2px;
  }
  .weather-master .wm-overlay {
    position: fixed;
    inset: 0;
    z-index: 50;
    background: rgba(23, 58, 50, 0.45);
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding-top: 8vh;
  }
  .weather-master .wm-dialog {
    width: min(680px, 94vw);
    max-height: 78vh;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 18px;
    background: #FFFFFF;
    border: 1px solid #B8D3C2;
    border-radius: 12px;
  }
  .weather-master .wm-dialog-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .weather-master .wm-dialog-results {
    overflow: auto;
    min-height: 160px;
    border: 1px solid #B8D3C2;
    border-radius: 8px;
  }
  .weather-master .wm-dialog-note { margin: 0; padding: 12px; color: #52665C; }
  .weather-master .wm-click-row { cursor: pointer; }
  .weather-master .wm-click-row:hover td { background: #E8F2EB; }
  @media (max-width: 850px) {
    .weather-master .wm-layout { grid-template-columns: minmax(0, 1fr); }
  }
  @media (max-width: 520px) {
    .weather-master .wm-search-controls,
    .weather-master .wm-two { grid-template-columns: minmax(0, 1fr); }
  }
`
