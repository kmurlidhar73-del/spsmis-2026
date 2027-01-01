import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import SorPickerWindow from './SorPickerWindow'
import TaskFilling from './TaskFilling'
import { dmy, money } from './measurementBookTypes'
import type { MbBook, MbEntry } from './measurementBookTypes'
import {
  GREEN,
  GREEN_DARK,
  GREY_FILL,
  MUTED,
  buttonStyle,
  cardStyle,
  chipStyle,
  errorBoxStyle,
  greyBoxStyle,
  noteStyle,
  primaryButtonStyle,
  smallLabelStyle,
} from '../components/structureStyles'
import type { StructureData } from '../components/structureTypes'

// Measurement Book tab: slim structure bar, header (one row), entry list,
// and the slim strip to add or change an entry. Tasks come in the next step.

const MIN_ROWS = 10

async function send(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const json = await response.json().catch(() => null)

  if (!response.ok) {
    const error = new Error(json?.message ?? 'Request failed.')

    ;(error as Error & { needsClear?: boolean }).needsClear = json?.needsClear
    throw error
  }

  return json
}

type HeaderDraft = {
  mbookNo: string
  pageFrom: string
  pageTo: string
  workStart: string
  workCompleted: boolean
  workCompletedDate: string
  handover: boolean
  handoverDate: string
}

type EntryDraft = {
  id: string | null
  fromDate: string
  toDate: string
  measureDate: string
  sorEntryId: string
  sorCode: string
  sorDistrict: string
}

function headerDraft(book: MbBook): HeaderDraft {
  const h = book.header

  return {
    mbookNo: h?.mbookNo ?? '',
    pageFrom: h?.pageFrom ? String(h.pageFrom) : '',
    pageTo: h?.pageTo ? String(h.pageTo) : '',
    workStart: h?.workStart ?? '',
    workCompleted: h?.workCompleted ?? false,
    workCompletedDate: h?.workCompletedDate ?? '',
    handover: h?.handover ?? false,
    handoverDate: h?.handoverDate ?? '',
  }
}

export default function MeasurementBook({
  data,
  roleCode,
  onStatusChange,
}: {
  data: StructureData
  roleCode: string
  onStatusChange: () => void
}) {
  const base = `/api/watershed/structure-entry/${encodeURIComponent(data.estimateId)}/measurement-book`
  const [book, setBook] = useState<MbBook | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editHeader, setEditHeader] = useState(false)
  const [draft, setDraft] = useState<HeaderDraft | null>(null)
  const [entry, setEntry] = useState<EntryDraft | null>(null)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [filling, setFilling] = useState<string | null>(null)

  const isOfficer = roleCode === 'PROGRAM_OFFICER'
  const isAdmin = roleCode === 'PROGRAM_ADMIN'

  useEffect(() => {
    fetch(base)
      .then((response) => response.json().then((body) => ({ response, body })))
      .then(({ response, body }) => {
        if (!response.ok) throw new Error(body?.message ?? 'Unable to open.')
        setBook(body as MbBook)
        setDraft(headerDraft(body as MbBook))
        setEditHeader(!(body as MbBook).header)
      })
      .catch((loadError: Error) => setError(loadError.message))
  }, [base])

  function take(next: MbBook) {
    setBook(next)
    setDraft(headerDraft(next))
    onStatusChange()
  }

  async function saveHeader() {
    if (!draft) return
    setBusy(true)
    setError('')
    setMessage('')

    try {
      const next = (await send(`${base}/header`, 'PUT', {
        mbookNo: draft.mbookNo,
        pageFrom: draft.pageFrom,
        pageTo: draft.pageTo,
        workStart: draft.workStart,
        workCompleted: draft.workCompleted,
        workCompletedDate: draft.workCompleted ? draft.workCompletedDate : null,
        handover: draft.handover,
        handoverDate: draft.handover ? draft.handoverDate : null,
      })) as MbBook

      take(next)
      setEditHeader(false)
      setMessage(
        next.warnings && next.warnings.length > 0
          ? `Header saved. Note: ${next.warnings.join(' ')}`
          : 'Header saved.'
      )
    } catch (saveError) {
      setError((saveError as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function switchCompletedOff() {
    if (!book?.header) return
    if (!window.confirm('Switch Work completed off? Entries can then change again.')) return

    const h = book.header

    setBusy(true)
    setError('')

    try {
      take(
        (await send(`${base}/header`, 'PUT', {
          mbookNo: h.mbookNo,
          pageFrom: h.pageFrom,
          pageTo: h.pageTo,
          workStart: h.workStart,
          workCompleted: false,
          handover: h.handover,
          handoverDate: h.handoverDate,
        })) as MbBook
      )
    } catch (saveError) {
      setError((saveError as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function startEntry(row?: MbEntry) {
    if (!book) return

    setError('')
    setMessage('')
    setEntry(
      row
        ? {
            id: row.id,
            fromDate: row.fromDate,
            toDate: row.toDate,
            measureDate: row.measureDate,
            sorEntryId: row.sorEntryId,
            sorCode: row.sorCode,
            sorDistrict: row.sorDistrict,
          }
        : {
            id: null,
            fromDate: '',
            toDate: '',
            measureDate: '',
            sorEntryId: book.estimateSorId,
            sorCode: book.estimateSorCode,
            sorDistrict: book.estimateSorDistrict,
          }
    )
  }

  async function saveEntry(clearTasks = false) {
    if (!entry) return
    setBusy(true)
    setError('')
    setMessage('')

    try {
      const next = (await send(
        entry.id ? `${base}/entries/${entry.id}` : `${base}/entries`,
        entry.id ? 'PUT' : 'POST',
        {
          fromDate: entry.fromDate,
          toDate: entry.toDate,
          measureDate: entry.measureDate,
          sorEntryId: entry.sorEntryId,
          clearTasks,
        }
      )) as MbBook

      take(next)
      setEntry(null)
      setMessage(
        next.warnings && next.warnings.length > 0
          ? `Saved. Note: ${next.warnings.join(' ')}`
          : 'Entry saved.'
      )
    } catch (saveError) {
      const failed = saveError as Error & { needsClear?: boolean }

      if (
        failed.needsClear &&
        window.confirm(`${failed.message} Continue and clear them?`)
      ) {
        await saveEntry(true)
        return
      }

      setError(failed.message)
    } finally {
      setBusy(false)
    }
  }

  async function removeEntry(row: MbEntry) {
    if (!window.confirm(`Delete entry ${row.entryNo}? Its tasks are deleted too.`)) return

    setBusy(true)
    setError('')

    try {
      take((await send(`${base}/entries/${row.id}`, 'DELETE')) as MbBook)
      setMessage(`Entry ${row.entryNo} deleted.`)
    } catch (deleteError) {
      setError((deleteError as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!book || !draft) {
    return error ? (
      <p role="alert" style={errorBoxStyle}>
        {error}
      </p>
    ) : (
      <p role="status">Opening the Measurement Book…</p>
    )
  }

  const header = book.header
  const completed = Boolean(header?.workCompleted)
  const canEditEntries = isOfficer && Boolean(header) && !completed
  const estimated = Number(book.estimatedTotal)
  const measured = Number(book.measuredTotal)
  const percent = estimated > 0 ? (measured / estimated) * 100 : 0
  const blanks = Math.max(0, MIN_ROWS - book.entries.length)

  const set = (patch: Partial<HeaderDraft>) =>
    setDraft((old) => (old ? { ...old, ...patch } : old))

  if (filling) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={bar}>
          <strong>{data.structureName}</strong>
          <span>AS {data.sanctionNumber ?? '—'}</span>
          <span style={{ color: MUTED }}>
            {data.villageName} · {data.panchayatName}
          </span>
          <span style={chipStyle}>{completed ? 'Completed' : 'Ongoing'}</span>
        </div>
        <TaskFilling
          key={filling}
          base={base}
          entryId={filling}
          entries={book.entries}
          canEdit={canEditEntries}
          onOpenEntry={setFilling}
          onBack={(next) => {
            if (next) take(next)
            setFilling(null)
          }}
        />
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {/* Slim structure bar */}
      <div style={bar}>
        <strong>{data.structureName}</strong>
        <span>AS {data.sanctionNumber ?? '—'}</span>
        <span style={{ color: MUTED }}>
          {data.villageName} · {data.panchayatName}
        </span>
        <span style={chipStyle}>{completed ? 'Completed' : 'Ongoing'}</span>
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

      {/* Header */}
      <div style={{ ...cardStyle, padding: '10px 14px' }}>
        <div style={rowTop}>
          <strong>Header</strong>
          <span style={{ flexGrow: 1 }} />
          {!editHeader && isOfficer && (!completed) && (
            <button type="button" style={buttonStyle} onClick={() => setEditHeader(true)}>
              Edit
            </button>
          )}
          {!editHeader && isAdmin && completed && (
            <button type="button" style={buttonStyle} disabled={busy} onClick={() => void switchCompletedOff()}>
              Switch Completed off
            </button>
          )}
          {editHeader && (
            <>
              <button type="button" style={primaryButtonStyle} disabled={busy} onClick={() => void saveHeader()}>
                Save
              </button>
              {header && (
                <button
                  type="button"
                  style={buttonStyle}
                  onClick={() => {
                    setDraft(headerDraft(book))
                    setEditHeader(false)
                  }}
                >
                  Cancel
                </button>
              )}
            </>
          )}
        </div>

        {!header && !isOfficer && (
          <p style={{ margin: '6px 0 0', color: MUTED }}>
            The Program Officer has not started the Measurement Book yet.
          </p>
        )}

        {(header || isOfficer) && (
          <div style={headerRow}>
            <Field label="M.Book No." width="120px">
              {editHeader ? (
                <input style={input} value={draft.mbookNo} maxLength={40} onChange={(e) => set({ mbookNo: e.target.value })} />
              ) : (
                <div style={greyBoxStyle}>{header?.mbookNo || '—'}</div>
              )}
            </Field>
            <Field label="Page from" width="90px">
              {editHeader ? (
                <input style={input} inputMode="numeric" value={draft.pageFrom} onChange={(e) => set({ pageFrom: e.target.value.replace(/\D/g, '') })} />
              ) : (
                <div style={greyBoxStyle}>{header?.pageFrom ?? '—'}</div>
              )}
            </Field>
            <Field label="Page to" width="90px">
              {editHeader ? (
                <input style={input} inputMode="numeric" value={draft.pageTo} onChange={(e) => set({ pageTo: e.target.value.replace(/\D/g, '') })} />
              ) : (
                <div style={greyBoxStyle}>{header?.pageTo ?? '—'}</div>
              )}
            </Field>
            <Field label="Work start" width="140px">
              {editHeader ? (
                <input style={input} type="date" value={draft.workStart} onChange={(e) => set({ workStart: e.target.value })} />
              ) : (
                <div style={greyBoxStyle}>{dmy(header?.workStart)}</div>
              )}
            </Field>
            <Field label="Work completed" width="170px">
              {editHeader ? (
                <Switch
                  on={draft.workCompleted}
                  date={draft.workCompletedDate}
                  onToggle={(on) => set({ workCompleted: on, workCompletedDate: on ? draft.workCompletedDate : '' })}
                  onDate={(value) => set({ workCompletedDate: value })}
                />
              ) : (
                <div style={greyBoxStyle}>
                  {header?.workCompleted ? `Yes · ${dmy(header.workCompletedDate)}` : 'No'}
                </div>
              )}
            </Field>
            <Field label="Hand-over" width="170px">
              {editHeader ? (
                <Switch
                  on={draft.handover}
                  date={draft.handoverDate}
                  onToggle={(on) => set({ handover: on, handoverDate: on ? draft.handoverDate : '' })}
                  onDate={(value) => set({ handoverDate: value })}
                />
              ) : (
                <div style={greyBoxStyle}>
                  {header?.handover ? `Yes · ${dmy(header.handoverDate)}` : 'No'}
                </div>
              )}
            </Field>
          </div>
        )}
        {!header && isOfficer && (
          <p style={{ margin: '8px 0 0', color: MUTED, fontSize: '13px' }}>
            Fill at least M.Book No. and Work start, then Save. The other boxes can be filled later.
          </p>
        )}
      </div>

      {/* Money line */}
      {header && (
        <div style={money_line}>
          <span>
            Estimated <strong>₹ {money(estimated)}</strong>
          </span>
          <span>
            Measured <strong>₹ {money(measured)}</strong>
          </span>
          <span style={{ color: book.overEstimate ? '#8A4B00' : MUTED }}>
            {percent.toFixed(1)}% of Estimated
          </span>
          {book.overEstimate && (
            <span style={warn}>
              Warning: the measured amount is more than the Estimated amount.
            </span>
          )}
        </div>
      )}

      {/* Entry strip */}
      {entry && (
        <div style={{ ...cardStyle, padding: '10px 14px', borderColor: GREEN }}>
          <div style={rowTop}>
            <strong>{entry.id ? 'Change entry' : 'New entry'}</strong>
            <span style={chipStyle}>
              {entry.id
                ? `Entry ${book.entries.find((row) => row.id === entry.id)?.entryNo ?? ''}`
                : `Entry ${Math.max(0, ...book.entries.map((row) => row.entryNo)) + 1}`}
            </span>
            <span style={{ flexGrow: 1 }} />
            <button type="button" style={primaryButtonStyle} disabled={busy} onClick={() => void saveEntry()}>
              Save
            </button>
            <button type="button" style={buttonStyle} onClick={() => setEntry(null)}>
              Cancel
            </button>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Field label="From" width="140px">
              <input style={input} type="date" value={entry.fromDate} onChange={(e) => setEntry({ ...entry, fromDate: e.target.value })} />
            </Field>
            <Field label="To" width="140px">
              <input style={input} type="date" value={entry.toDate} onChange={(e) => setEntry({ ...entry, toDate: e.target.value })} />
            </Field>
            <Field label="Measure date" width="140px">
              <input style={input} type="date" value={entry.measureDate} onChange={(e) => setEntry({ ...entry, measureDate: e.target.value })} />
            </Field>
            <Field label="SOR" width="140px">
              <button
                type="button"
                style={{
                  ...input,
                  height: '38px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  textAlign: 'left',
                  background: GREY_FILL,
                  cursor: 'pointer',
                }}
                onClick={() => setPicking(true)}
                title={`${entry.sorCode} · ${entry.sorDistrict} - click to choose another SOR`}
              >
                <span
                  style={{
                    flexGrow: 1,
                    minWidth: 0,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {entry.sorCode} · {entry.sorDistrict}
                </span>
                <span aria-hidden="true">🔍</span>
              </button>
            </Field>
          </div>
        </div>
      )}

      {/* Entry list */}
      <div style={{ ...cardStyle, padding: '10px 14px' }}>
        <div style={rowTop}>
          <strong>Entries</strong>
          <span style={{ flexGrow: 1 }} />
          {isOfficer && (
            <button
              type="button"
              style={canEditEntries && !entry ? primaryButtonStyle : { ...buttonStyle, opacity: 0.5, cursor: 'not-allowed' }}
              disabled={!canEditEntries || Boolean(entry)}
              title={
                !header
                  ? 'Save the header first'
                  : completed
                    ? 'Work is Completed'
                    : ''
              }
              onClick={() => startEntry()}
            >
              + Add entry
            </button>
          )}
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['Entry', 'From', 'To', 'Measure date', 'SOR', 'Tasks', 'Amount (₹)', ''].map((name) => (
                <th key={name} style={{ ...th, textAlign: name === 'Amount (₹)' ? 'right' : 'left' }}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {book.entries.map((row) => (
              <tr key={row.id}>
                <td style={td}>
                  <span style={chipStyle}>{row.entryNo}</span>
                </td>
                <td style={td}>{dmy(row.fromDate)}</td>
                <td style={td}>{dmy(row.toDate)}</td>
                <td style={td}>{dmy(row.measureDate)}</td>
                <td style={td}>{row.sorCode}</td>
                <td style={td}>{row.taskCount}</td>
                <td style={{ ...td, textAlign: 'right' }}>{money(row.amount)}</td>
                <td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {row.locked ? '🔒 ' : ''}
                  {!entry && (
                    <>
                      <button type="button" style={smallBtn} onClick={() => setFilling(row.id)}>
                        {canEditEntries && !row.locked ? 'Tasks' : 'View tasks'}
                      </button>{' '}
                    </>
                  )}
                  {canEditEntries && !row.locked && !entry && (
                    <>
                      <button type="button" style={smallBtn} onClick={() => startEntry(row)}>
                        Edit
                      </button>{' '}
                      <button type="button" style={smallBtn} disabled={busy} onClick={() => void removeEntry(row)}>
                        Delete
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {Array.from({ length: blanks }).map((_, index) => (
              <tr key={`blank-${index}`}>
                {Array.from({ length: 8 }).map((__, col) => (
                  <td key={col} style={td}>
                    {index === 0 && col === 0 && book.entries.length === 0 ? (
                      <span style={{ color: MUTED, whiteSpace: 'nowrap' }}>No entries yet.</span>
                    ) : (
                      ' '
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {picking && entry && (
        <SorPickerWindow
          currentId={entry.sorEntryId}
          homeDistrict={book.estimateSorDistrict}
          onClose={() => setPicking(false)}
          onPick={(row) => {
            setEntry({ ...entry, sorEntryId: row.id, sorCode: row.code, sorDistrict: row.district })
            setPicking(false)
          }}
        />
      )}
    </div>
  )
}

function Field({ label, width, children }: { label: string; width: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', width }}>
      <span style={smallLabelStyle}>{label}</span>
      {children}
    </div>
  )
}

function Switch({
  on,
  date,
  onToggle,
  onDate,
}: {
  on: boolean
  date: string
  onToggle: (on: boolean) => void
  onDate: (value: string) => void
}) {
  return (
    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
      <input type="checkbox" checked={on} onChange={(e) => onToggle(e.target.checked)} style={{ width: '18px', height: '18px' }} />
      <input style={{ ...input, flexGrow: 1, minWidth: 0 }} type="date" disabled={!on} value={on ? date : ''} onChange={(e) => onDate(e.target.value)} />
    </div>
  )
}

const bar: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '14px',
  padding: '8px 14px',
  background: '#E8F2EB',
  border: `1px solid ${GREEN}`,
  borderRadius: '10px',
  color: GREEN_DARK,
}
const rowTop: CSSProperties = { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }
const headerRow: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: '10px' }
const input: CSSProperties = {
  width: '100%',
  height: '38px',
  boxSizing: 'border-box',
  padding: '8px 9px',
  background: '#FFFFFF',
  color: GREEN_DARK,
  border: '1px solid #AAB9B0',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '14px',
}
const th: CSSProperties = {
  padding: '7px 8px',
  fontSize: '12px',
  color: GREEN_DARK,
  background: '#E8F2EB',
  textTransform: 'uppercase',
  border: '1px solid #B8C4BE',
}
const td: CSSProperties = {
  padding: '6px 8px',
  height: '24px',
  border: '1px solid #B8C4BE',
  fontSize: '14px',
}
const smallBtn: CSSProperties = { ...buttonStyle, padding: '3px 10px', fontSize: '13px' }
const money_line: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '18px',
  alignItems: 'center',
  padding: '6px 14px',
  fontSize: '14px',
}
const warn: CSSProperties = {
  padding: '3px 10px',
  background: '#FFF1C9',
  border: '1px solid #E8C766',
  borderRadius: '6px',
  color: '#6B4A00',
  fontWeight: 600,
}
