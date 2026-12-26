import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import SorTaskWindow from './SorTaskWindow'
import type { SorTaskRow } from './SorTaskWindow'
import { dmy, money } from './measurementBookTypes'
import type { MbBook, MbEntry } from './measurementBookTypes'
import {
  GREEN,
  GREEN_DARK,
  GREY_FILL,
  MUTED,
  buttonStyle,
  chipStyle,
  errorBoxStyle,
  noteStyle,
  primaryButtonStyle,
} from '../components/structureStyles'

// Filling view: the task rows of ONE entry.
// Typed (white): Numbers, Length, Width, Depth/Ht, Remarks.
// Calculated (grey): Task No., Description, Quantity, Unit, Rate, Amount.

const MIN_ROWS = 10

type Row = {
  key: string
  id?: string
  sorTaskId: string
  taskNumber: string
  description: string
  unit: string
  rate: string
  numbers: string
  length: string
  width: string
  depth: string
  remark: string
}

type Loaded = {
  entry: { id: string; entryNo: number; fromDate: string; toDate: string; measureDate: string; sorEntryId: string; sorCode: string; locked: boolean }
  tasks: Array<{
    id: string
    sorTaskId: string
    taskNumber: string
    description: string
    unit: string
    rate: string
    numbers: string | null
    length: string | null
    width: string | null
    depth: string | null
    quantity: string
    amount: string
    remark: string
  }>
  book: MbBook
}

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

// Same rule as the server: only filled, non-zero boxes are multiplied.
function quantity(row: Row) {
  const used = [row.numbers, row.length, row.width, row.depth]
    .map((text) => Number(text.trim() === '' ? 0 : text))
    .filter((value) => Number.isFinite(value) && value !== 0)

  return used.length === 0 ? 0 : round2(used.reduce((a, b) => a * b, 1))
}

function amount(row: Row) {
  return round2(quantity(row) * Number(row.rate || 0))
}

function toRows(loaded: Loaded): Row[] {
  return loaded.tasks.map((task) => ({
    key: task.id,
    id: task.id,
    sorTaskId: task.sorTaskId,
    taskNumber: task.taskNumber,
    description: task.description,
    unit: task.unit,
    rate: task.rate,
    numbers: task.numbers ?? '',
    length: task.length ?? '',
    width: task.width ?? '',
    depth: task.depth ?? '',
    remark: task.remark,
  }))
}

export default function TaskFilling({
  base,
  entryId,
  entries,
  canEdit,
  onOpenEntry,
  onBack,
}: {
  base: string
  entryId: string
  entries: MbEntry[]
  canEdit: boolean
  onOpenEntry: (id: string) => void
  onBack: (book: MbBook | null) => void
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [editing, setEditing] = useState(false)
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [counter, setCounter] = useState(0)
  const url = `${base}/entries/${entryId}/tasks`

  useEffect(() => {
    let cancelled = false

    fetch(url)
      .then((response) => response.json().then((body) => ({ response, body })))
      .then(({ response, body }) => {
        if (cancelled) return
        if (!response.ok) throw new Error(body?.message ?? 'Unable to open.')
        setLoaded(body as Loaded)
        setRows(toRows(body as Loaded))
        setEditing(false)
        setError('')
        setMessage('')
      })
      .catch((loadError: Error) => !cancelled && setError(loadError.message))

    return () => {
      cancelled = true
    }
  }, [url])

  async function save() {
    setBusy(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tasks: rows.map((row) => ({
            id: row.id,
            sorTaskId: row.sorTaskId,
            numbers: row.numbers,
            length: row.length,
            width: row.width,
            depth: row.depth,
            remark: row.remark,
          })),
        }),
      })
      const body = await response.json().catch(() => null)

      if (!response.ok) throw new Error(body?.message ?? 'Could not save.')

      setLoaded(body as Loaded)
      setRows(toRows(body as Loaded))
      setEditing(false)
      setMessage('Tasks saved.')
    } catch (saveError) {
      setError((saveError as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!loaded) {
    return error ? (
      <>
        <p role="alert" style={errorBoxStyle}>
          {error}
        </p>
        <button type="button" style={buttonStyle} onClick={() => onBack(null)}>
          ← Back to entries
        </button>
      </>
    ) : (
      <p role="status">Opening the entry…</p>
    )
  }

  const { entry, book } = loaded
  const index = entries.findIndex((item) => item.id === entryId)
  const previous = index > 0 ? entries[index - 1] : null
  const next = index >= 0 && index < entries.length - 1 ? entries[index + 1] : null
  const saved = loaded.tasks.reduce((sum, task) => sum + Number(task.amount ?? 0), 0)
  const entryTotal = rows.reduce((sum, row) => sum + amount(row), 0)
  const estimated = Number(book.estimatedTotal)
  const measuredAll = Number(book.measuredTotal) - saved + entryTotal
  const over = measuredAll > estimated
  const blanks = Math.max(0, MIN_ROWS - rows.length)
  const change = (key: string, patch: Partial<Row>) =>
    setRows((old) => old.map((row) => (row.key === key ? { ...row, ...patch } : row)))

  function leaveTo(action: () => void) {
    if (editing && !window.confirm('There are unsaved changes. Leave without saving?')) return
    action()
  }

  function numberInput(row: Row, field: 'numbers' | 'length' | 'width' | 'depth') {
    return editing ? (
      <input
        style={cellInput}
        inputMode="decimal"
        value={row[field]}
        onChange={(event) =>
          change(row.key, { [field]: event.target.value.replace(/[^0-9.]/g, '') })
        }
      />
    ) : (
      row[field] === '' ? '' : Number(row[field])
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={bar}>
        <span style={chipStyle}>Entry {entry.entryNo}</span>
        <span>
          {dmy(entry.fromDate)} to {dmy(entry.toDate)} · measured {dmy(entry.measureDate)}
        </span>
        <span>SOR {entry.sorCode}</span>
        <strong>₹ {money(entryTotal)}</strong>
        <span style={{ flexGrow: 1 }} />
        <button type="button" style={buttonStyle} disabled={!previous} onClick={() => previous && leaveTo(() => onOpenEntry(previous.id))}>
          ‹ Prev
        </button>
        <button type="button" style={buttonStyle} disabled={!next} onClick={() => next && leaveTo(() => onOpenEntry(next.id))}>
          Next ›
        </button>
        <button type="button" style={buttonStyle} onClick={() => leaveTo(() => onBack(loaded.book))}>
          ← Back to entries
        </button>
      </div>

      {error && (
        <p role="alert" style={errorBoxStyle}>
          {error}
        </p>
      )}
      {message && !error && (
        <p role="status" style={{ ...noteStyle, background: '#E8F2EB', borderColor: GREEN }}>
          {message}
        </p>
      )}
      {over && (
        <p style={{ ...noteStyle, fontWeight: 600 }}>
          Warning: total measured ₹ {money(measuredAll)} is more than the Estimated ₹ {money(estimated)} (
          {((measuredAll / estimated) * 100).toFixed(1)}%). You can still save.
        </p>
      )}

      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        {canEdit && !editing && (
          <button type="button" style={buttonStyle} onClick={() => setEditing(true)}>
            Edit
          </button>
        )}
        {editing && (
          <>
            <button type="button" style={buttonStyle} onClick={() => setPicking(true)}>
              + Add task
            </button>
            <span style={{ flexGrow: 1 }} />
            <button type="button" style={primaryButtonStyle} disabled={busy} onClick={() => void save()}>
              Save
            </button>
            <button
              type="button"
              style={buttonStyle}
              onClick={() => {
                setRows(toRows(loaded))
                setEditing(false)
                setError('')
              }}
            >
              Cancel
            </button>
          </>
        )}
        {!canEdit && (
          <span style={{ color: MUTED, fontSize: '13px' }}>
            {entry.locked ? '🔒 This entry is paid.' : 'View only.'}
          </span>
        )}
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '980px' }}>
          <thead>
            <tr>
              {['Task No.', 'Description', 'Numbers', 'Length', 'Width', 'Depth/Ht', 'Quantity', 'Unit', 'Rate (₹)', 'Amount (₹)', 'Remarks', ...(editing ? [''] : [])].map((name) => (
                <th key={name || 'x'} style={th}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <td style={tdGrey}>{row.taskNumber}</td>
                <td style={{ ...tdGrey, minWidth: '220px' }}>{row.description}</td>
                <td style={tdIn}>{numberInput(row, 'numbers')}</td>
                <td style={tdIn}>{numberInput(row, 'length')}</td>
                <td style={tdIn}>{numberInput(row, 'width')}</td>
                <td style={tdIn}>{numberInput(row, 'depth')}</td>
                <td style={{ ...tdGrey, textAlign: 'right' }}>{quantity(row).toFixed(2)}</td>
                <td style={tdGrey}>{row.unit}</td>
                <td style={{ ...tdGrey, textAlign: 'right' }}>{Number(row.rate).toFixed(2)}</td>
                <td style={{ ...tdGrey, textAlign: 'right' }}>{money(amount(row))}</td>
                <td style={tdIn}>
                  {editing ? (
                    <input style={{ ...cellInput, textAlign: 'left' }} value={row.remark} maxLength={300} onChange={(e) => change(row.key, { remark: e.target.value })} />
                  ) : (
                    row.remark
                  )}
                </td>
                {editing && (
                  <td style={td}>
                    <button type="button" style={smallBtn} onClick={() => setRows((old) => old.filter((item) => item.key !== row.key))}>
                      Delete row
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {Array.from({ length: blanks }).map((_, rowIndex) => (
              <tr key={`blank-${rowIndex}`}>
                {Array.from({ length: editing ? 12 : 11 }).map((__, col) => (
                  <td key={col} style={td}>
                    {rowIndex === 0 && col === 0 && rows.length === 0 ? (
                      <span style={{ color: MUTED, whiteSpace: 'nowrap' }}>No tasks yet.</span>
                    ) : (
                      ' '
                    )}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <td style={{ ...td, textAlign: 'right', fontWeight: 700 }} colSpan={9}>
                Entry total
              </td>
              <td style={{ ...td, textAlign: 'right', fontWeight: 700 }}>{money(entryTotal)}</td>
              <td style={td} colSpan={editing ? 2 : 1} />
            </tr>
          </tbody>
        </table>
      </div>

      {editing && (
        <div>
          <button type="button" style={buttonStyle} onClick={() => setPicking(true)}>
            + Add task
          </button>
        </div>
      )}

      {picking && (
        <SorTaskWindow
          sorId={entry.sorEntryId}
          sorCode={entry.sorCode}
          onClose={() => setPicking(false)}
          onPick={(task: SorTaskRow) => {
            setRows((old) => [
              ...old,
              {
                key: `new-${counter}`,
                sorTaskId: task.id,
                taskNumber: task.taskNumber,
                description: task.description,
                unit: task.unit,
                rate: String(task.rate ?? '0'),
                numbers: '',
                length: '',
                width: '',
                depth: '',
                remark: '',
              },
            ])
            setCounter((value) => value + 1)
            setPicking(false)
          }}
        />
      )}
    </div>
  )
}

const bar: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '12px',
  padding: '8px 14px',
  background: '#E8F2EB',
  border: `1px solid ${GREEN}`,
  borderRadius: '10px',
  color: GREEN_DARK,
}
const th: CSSProperties = {
  padding: '7px 8px',
  fontSize: '12px',
  color: GREEN_DARK,
  background: '#E8F2EB',
  textTransform: 'uppercase',
  border: '1px solid #B8C4BE',
  textAlign: 'left',
}
const td: CSSProperties = { padding: '5px 8px', height: '26px', border: '1px solid #B8C4BE', fontSize: '14px' }
const tdGrey: CSSProperties = { ...td, background: GREY_FILL }
const tdIn: CSSProperties = { ...td, padding: '2px 4px', textAlign: 'right' }
const cellInput: CSSProperties = {
  width: '100%',
  minWidth: '70px',
  boxSizing: 'border-box',
  padding: '5px 6px',
  border: '1px solid #AAB9B0',
  borderRadius: '4px',
  fontFamily: 'inherit',
  fontSize: '14px',
  textAlign: 'right',
  background: '#FFFFFF',
}
const smallBtn: CSSProperties = { ...buttonStyle, padding: '3px 10px', fontSize: '13px', whiteSpace: 'nowrap' }
