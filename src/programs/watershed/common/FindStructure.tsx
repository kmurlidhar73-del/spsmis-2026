import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

// Common "Find Structure" window. Every form that works on an existing
// structure (Reports, Estimate, later Measurement Book and Financial Entry)
// uses this one screen to find it: filter by Structure, Village, Panchayat
// and Status, or type part of a name, then tick or open the rows.

export type FoundStructure = {
  id: string
  spsCode: string
  status: string
  structureCode: string
  structureName: string
  workName: string
  villageName: string
  panchayatName: string
  khasraNo: string | null
  landOwner: string | null
  grandTotal: string | null
  sanctionNumber: string | null
  technicalSanctionAt: string | null
  administrativeSanctionAt: string | null
  // Ongoing / Completed (from the Measurement Book); only some lists have it.
  workStatus?: string
}

export const statusLabels: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  technically_sanctioned: 'Technically sanctioned',
  administratively_sanctioned: 'Administratively sanctioned',
  pending_competent_authority: 'Sent to Competent Authority',
  approved_by_competent_authority: 'Approved by Competent Authority',
  cancelled: 'Cancelled',
}

type Category = { id: string; name: string }
type StructureRow = {
  id: string
  code: string
  categoryId: string
  name: string
}

const categoryOrder = [
  'Water Harvesting',
  'Land Development',
  'Drainage Line Treatment',
  'Water Governance',
  'Renovation',
]

function sortCategories(list: Category[]): Category[] {
  const rank = (name: string) => {
    const index = categoryOrder.findIndex(
      (item) => item.toLowerCase() === name.trim().toLowerCase()
    )

    return index === -1 ? categoryOrder.length : index
  }

  return [...list].sort(
    (a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name)
  )
}

// ---- The standard Watershed filters (used by every list) ----------------

export type StandardFilters = {
  panchayat: string
  village: string
  // Only the number is typed: 9 or 0009 finds EST-0009.
  estNo: string
  // Any part of the sanction number, e.g. KOOP/006.
  sanctionNo: string
}

export const emptyStandardFilters: StandardFilters = {
  panchayat: '',
  village: '',
  estNo: '',
  sanctionNo: '',
}

type FilterableRow = {
  spsCode: string
  villageName: string
  panchayatName: string
  sanctionNumber: string | null
}

export function matchesStandardFilters(
  row: FilterableRow,
  filters: StandardFilters
): boolean {
  const estDigits = filters.estNo.replace(/\D/g, '')
  const sanctionWord = filters.sanctionNo.trim().toLowerCase()

  return (
    (!filters.village || row.villageName === filters.village) &&
    (!filters.panchayat || row.panchayatName === filters.panchayat) &&
    (!estDigits ||
      Number((/EST-(\d+)/.exec(row.spsCode) ?? [])[1]) === Number(estDigits)) &&
    (!sanctionWord ||
      (row.sanctionNumber ?? '').toLowerCase().includes(sanctionWord))
  )
}

export function StandardFilterBar({
  values,
  onChange,
  panchayatOptions,
  villageOptions,
  onClear,
}: {
  values: StandardFilters
  onChange: (next: StandardFilters) => void
  panchayatOptions: string[]
  villageOptions: string[]
  // What "Clear filters" does (default: clear these four filters).
  onClear?: () => void
}) {
  return (
    <div style={filterRowStyle}>
      <Select
        label="Panchayat"
        value={values.panchayat}
        onChange={(panchayat) => onChange({ ...values, panchayat })}
        options={panchayatOptions}
      />
      <Select
        label="Village"
        value={values.village}
        onChange={(village) => onChange({ ...values, village })}
        options={villageOptions}
      />
      <label style={labelStyle}>
        Est. No. (number only)
        <input
          type="text"
          inputMode="numeric"
          value={values.estNo}
          placeholder="e.g. 9"
          onChange={(event) =>
            onChange({ ...values, estNo: event.target.value })
          }
          style={{ ...inputStyle, width: '130px' }}
        />
      </label>
      <label style={labelStyle}>
        Sanction No.
        <input
          type="text"
          value={values.sanctionNo}
          placeholder="e.g. KOOP/006"
          onChange={(event) =>
            onChange({ ...values, sanctionNo: event.target.value })
          }
          style={{ ...inputStyle, width: '190px' }}
        />
      </label>
      <button
        type="button"
        style={plainButtonStyle}
        onClick={() => (onClear ? onClear() : onChange(emptyStandardFilters))}
      >
        Clear filters
      </button>
    </div>
  )
}

type Props = {
  locationId: string
  locationName: string
  // Show a tick box on every row and pass the ticked rows to `actions`.
  selectable?: boolean
  // Called when a row is opened (click on the Estimate No.).
  onOpen?: (row: FoundStructure) => void
  // Buttons for the ticked rows, shown above the list.
  actions?: (selected: FoundStructure[]) => ReactNode
  // Only these statuses are listed (all when empty).
  onlyStatuses?: string[]
  title?: string
  // Where the list comes from (default: all estimates of the Location).
  listUrl?: string
  // Add a WORK STATUS column (Ongoing / Completed).
  showWorkStatus?: boolean
  // List nothing until a Structure is chosen (used by Add Structure).
  requireStructure?: boolean
  // Shown instead of the list while no Structure is chosen.
  chooseText?: string
}

function money(value: string | null) {
  if (value === null || value === '') return ''

  const number = Number(value)

  return Number.isFinite(number)
    ? number.toLocaleString('en-IN', { maximumFractionDigits: 2 })
    : value
}

function day(value: string | null) {
  return value ? new Date(value).toLocaleDateString('en-IN') : ''
}

export default function FindStructure({
  locationId,
  locationName,
  selectable = false,
  onOpen,
  actions,
  onlyStatuses,
  title = 'Find Structure',
  listUrl,
  showWorkStatus = false,
  requireStructure = false,
  chooseText = 'Choose a Structure above to see the list.',
}: Props) {
  const [rows, setRows] = useState<FoundStructure[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [structures, setStructures] = useState<StructureRow[]>([])
  const [categoryId, setCategoryId] = useState('')
  const [structureCode, setStructureCode] = useState('')
  const [filters, setFilters] = useState<StandardFilters>(emptyStandardFilters)
  const [ticked, setTicked] = useState<Set<string>>(new Set())

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      fetch('/api/watershed/structure-categories', {
        signal: controller.signal,
      }).then((response) => response.json() as Promise<Category[]>),
      fetch('/api/watershed/structures', {
        signal: controller.signal,
      }).then((response) => response.json() as Promise<StructureRow[]>),
    ])
      .then(([categoryRows, structureRows]) => {
        if (controller.signal.aborted) return
        setCategories(
          Array.isArray(categoryRows) ? sortCategories(categoryRows) : []
        )
        setStructures(Array.isArray(structureRows) ? structureRows : [])
      })
      .catch(() => {
        // The chips stay empty; the other filters still work.
      })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    setLoading(true)

    fetch(
      listUrl ??
        `/api/watershed/estimates?locationId=${encodeURIComponent(locationId)}`,
      { signal: controller.signal }
    )
      .then(async (response) => {
        const body = await response.json().catch(() => null)

        if (!response.ok) {
          throw new Error(body?.message ?? 'Unable to load the structures.')
        }

        return body as FoundStructure[]
      })
      .then((list) => {
        if (controller.signal.aborted) return
        setRows(list)
        setError('')
        setLoading(false)
      })
      .catch((loadError) => {
        if (controller.signal.aborted) return
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load the structures.'
        )
        setLoading(false)
      })

    return () => controller.abort()
  }, [locationId, listUrl])

  const base = useMemo(
    () =>
      onlyStatuses && onlyStatuses.length > 0
        ? rows.filter((row) => onlyStatuses.includes(row.status))
        : rows,
    [rows, onlyStatuses]
  )

  const unique = (pick: (row: FoundStructure) => string) =>
    [...new Set(base.map(pick).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b)
    )

  const villageNames = unique((row) => row.villageName)
  const panchayatNames = unique((row) => row.panchayatName)

  const categoryOfStructure = new Map(
    structures.map((item) => [item.code, item.categoryId])
  )
  const structuresInCategory = structures
    .filter((item) => item.categoryId === categoryId)
    .sort((a, b) => a.code.localeCompare(b.code))

  const waiting = requireStructure && !structureCode

  const shown = (waiting ? [] : base).filter(
    (row) =>
      (!structureCode || row.structureCode === structureCode) &&
      (!categoryId ||
        categoryOfStructure.get(row.structureCode) === categoryId) &&
      matchesStandardFilters(row, filters)
  )

  const shownIds = shown.map((row) => row.id)
  const allTicked =
    shownIds.length > 0 && shownIds.every((id) => ticked.has(id))
  const selectedRows = base.filter((row) => ticked.has(row.id))

  function toggle(id: string) {
    setTicked((current) => {
      const next = new Set(current)

      if (next.has(id)) next.delete(id)
      else next.add(id)

      return next
    })
  }

  function toggleAll() {
    setTicked((current) => {
      const next = new Set(current)

      if (allTicked) shownIds.forEach((id) => next.delete(id))
      else shownIds.forEach((id) => next.add(id))

      return next
    })
  }

  function clearFilters() {
    setCategoryId('')
    setStructureCode('')
    setFilters(emptyStandardFilters)
  }

  return (
    <section style={boxStyle}>
      <h3 style={{ margin: '0 0 4px' }}>{title}</h3>
      <p style={{ margin: '0 0 12px', color: '#64756D', fontSize: '13px' }}>
        {locationName}
      </p>

      <p style={stepStyle}>1. Select structure category</p>
      <div style={chipRowStyle}>
        <button
          type="button"
          aria-pressed={categoryId === ''}
          style={categoryId === '' ? chipActiveStyle : chipStyle}
          onClick={() => {
            setCategoryId('')
            setStructureCode('')
          }}
        >
          All
        </button>
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            aria-pressed={categoryId === category.id}
            style={categoryId === category.id ? chipActiveStyle : chipStyle}
            onClick={() => {
              setCategoryId(category.id)
              setStructureCode('')
            }}
          >
            {category.name}
          </button>
        ))}
      </div>

      <p style={stepStyle}>2. Select structure</p>
      {categoryId === '' ? (
        <p style={hintStyle}>Choose a category to pick one structure.</p>
      ) : (
        <div style={chipRowStyle}>
          <button
            type="button"
            aria-pressed={structureCode === ''}
            style={structureCode === '' ? chipActiveStyle : chipStyle}
            onClick={() => setStructureCode('')}
          >
            All
          </button>
          {structuresInCategory.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={structureCode === item.code}
              style={structureCode === item.code ? chipActiveStyle : chipStyle}
              onClick={() => setStructureCode(item.code)}
            >
              {item.name}
            </button>
          ))}
        </div>
      )}

      <p style={stepStyle}>3. Filter the list</p>
      <StandardFilterBar
        values={filters}
        onChange={setFilters}
        panchayatOptions={panchayatNames}
        villageOptions={villageNames}
        onClear={clearFilters}
      />

      {selectable && actions && (
        <div style={actionRowStyle}>
          <span style={{ fontSize: '13px', color: '#173A32' }}>
            {selectedRows.length} ticked
          </span>
          {actions(selectedRows)}
        </div>
      )}

      {error && <p style={errorStyle}>{error}</p>}

      <div style={{ overflowX: 'auto' }}>
        <table style={tableStyle}>
          <thead>
            <tr>
              {selectable && (
                <th style={thStyle}>
                  <input
                    type="checkbox"
                    checked={allTicked}
                    onChange={toggleAll}
                    aria-label="Tick all listed"
                  />
                </th>
              )}
              <th style={thStyle}>EST. NO.</th>
              <th style={thStyle}>STRUCTURE</th>
              <th style={thStyle}>NAME OF WORK</th>
              <th style={thStyle}>VILLAGE</th>
              <th style={thStyle}>PANCHAYAT</th>
              <th style={thStyle}>KHASRA / FARMER</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>COST (₹)</th>
              <th style={thStyle}>STATUS</th>
              {showWorkStatus && <th style={thStyle}>WORK STATUS</th>}
              <th style={thStyle}>SANCTION NO.</th>
              <th style={thStyle}>TS DATE</th>
              <th style={thStyle}>AS DATE</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td style={emptyStyle} colSpan={(selectable ? 12 : 11) + (showWorkStatus ? 1 : 0)}>
                  Loading…
                </td>
              </tr>
            ) : shown.length === 0 ? (
              <tr>
                <td style={emptyStyle} colSpan={(selectable ? 12 : 11) + (showWorkStatus ? 1 : 0)}>
                  {waiting ? chooseText : 'No structures found.'}
                </td>
              </tr>
            ) : (
              shown.map((row) => (
                <tr key={row.id}>
                  {selectable && (
                    <td style={tdStyle}>
                      <input
                        type="checkbox"
                        checked={ticked.has(row.id)}
                        onChange={() => toggle(row.id)}
                        aria-label={`Tick ${row.spsCode}`}
                      />
                    </td>
                  )}
                  <td style={tdStyle}>
                    {onOpen ? (
                      <button
                        type="button"
                        style={linkButtonStyle}
                        onClick={() => onOpen(row)}
                      >
                        {row.spsCode}
                      </button>
                    ) : (
                      row.spsCode
                    )}
                  </td>
                  <td style={tdStyle}>{row.structureName}</td>
                  <td style={tdStyle}>{row.workName}</td>
                  <td style={tdStyle}>{row.villageName}</td>
                  <td style={tdStyle}>{row.panchayatName}</td>
                  <td style={tdStyle}>
                    {[row.khasraNo, row.landOwner].filter(Boolean).join(' / ')}
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    {money(row.grandTotal)}
                  </td>
                  <td style={tdStyle}>{statusLabels[row.status] ?? row.status}</td>
                  {showWorkStatus && (
                    <td style={tdStyle}>
                      {row.workStatus === 'completed' ? 'Completed' : row.workStatus === 'ongoing' ? 'Ongoing' : ''}
                    </td>
                  )}
                  <td style={tdStyle}>{row.sanctionNumber ?? ''}</td>
                  <td style={tdStyle}>{day(row.technicalSanctionAt)}</td>
                  <td style={tdStyle}>{day(row.administrativeSanctionAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p style={{ margin: '8px 0 0', fontSize: '12px', color: '#64756D' }}>
        Showing {shown.length} of {base.length}
      </p>
    </section>
  )
}

function Select({
  label,
  value,
  onChange,
  options,
  show,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: string[]
  show?: (value: string) => string
  }) {
  return (
    <label style={labelStyle}>
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        style={inputStyle}
      >
        <option value="">All</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {show ? show(option) : option}
          </option>
        ))}
      </select>
    </label>
  )
}

const boxStyle: CSSProperties = {
  padding: '16px',
  background: '#FFFFFF',
  border: '1px solid #B8D3C2',
  borderRadius: '10px',
}

const stepStyle: CSSProperties = {
  margin: '14px 0 8px',
  fontWeight: 700,
  fontSize: '14px',
  color: '#173A32',
}

const hintStyle: CSSProperties = {
  margin: '0 0 6px',
  fontSize: '13px',
  color: '#64756D',
}

const chipRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '10px',
}

const chipStyle: CSSProperties = {
  padding: '9px 16px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #226C50',
  borderRadius: '8px',
  fontFamily: 'inherit',
  fontSize: '14px',
  fontWeight: 600,
  cursor: 'pointer',
}

const chipActiveStyle: CSSProperties = {
  ...chipStyle,
  background: '#226C50',
  color: '#FFFFFF',
}

const filterRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '12px',
  alignItems: 'flex-end',
  marginBottom: '12px',
}

const actionRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '10px',
  alignItems: 'center',
  margin: '0 0 12px',
  padding: '8px 10px',
  background: '#EEF5F0',
  borderRadius: '8px',
}

const labelStyle: CSSProperties = {
  display: 'grid',
  gap: '4px',
  fontSize: '12px',
  fontWeight: 600,
  color: '#173A32',
}

const inputStyle: CSSProperties = {
  padding: '7px 9px',
  border: '1px solid #B8D3C2',
  borderRadius: '6px',
  fontSize: '13px',
  background: '#FFFFFF',
}

const plainButtonStyle: CSSProperties = {
  padding: '7px 12px',
  background: '#FFFFFF',
  border: '1px solid #226C50',
  color: '#226C50',
  borderRadius: '6px',
  cursor: 'pointer',
  fontSize: '13px',
}

const linkButtonStyle: CSSProperties = {
  background: 'none',
  border: 'none',
  padding: 0,
  color: '#226C50',
  textDecoration: 'underline',
  cursor: 'pointer',
  fontSize: '13px',
}

const tableStyle: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '13px',
}

const thStyle: CSSProperties = {
  padding: '8px',
  background: '#EEF5F0',
  border: '1px solid #D5E3DA',
  textAlign: 'left',
  fontSize: '11px',
  whiteSpace: 'nowrap',
}

const tdStyle: CSSProperties = {
  padding: '7px 8px',
  border: '1px solid #E3ECE6',
  verticalAlign: 'top',
}

const emptyStyle: CSSProperties = {
  padding: '18px',
  textAlign: 'center',
  color: '#64756D',
  border: '1px solid #E3ECE6',
}

const errorStyle: CSSProperties = {
  padding: '10px',
  background: '#FDECEC',
  border: '1px solid #E5A5A5',
  borderRadius: '6px',
  color: '#8A1F1F',
}
