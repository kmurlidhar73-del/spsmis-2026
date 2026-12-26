import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { GREEN, GREEN_DARK, GREY_LINE, MUTED, buttonStyle } from '../components/structureStyles'

// Full window listing the tasks of one SOR. Click a task number to choose it.
// Search by task number and by words of the description.

export type SorTaskRow = {
  id: string
  pageNumber: string
  taskNumber: string
  description: string
  unit: string
  rate: string | null
}

export default function SorTaskWindow({
  sorId,
  sorCode,
  onPick,
  onClose,
}: {
  sorId: string
  sorCode: string
  onPick: (task: SorTaskRow) => void
  onClose: () => void
}) {
  const [rows, setRows] = useState<SorTaskRow[]>([])
  const [error, setError] = useState('')
  const [number, setNumber] = useState('')
  const [words, setWords] = useState('')

  useEffect(() => {
    fetch(`/api/watershed/sor-entries/${encodeURIComponent(sorId)}/tasks`)
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((body) => setRows(body as SorTaskRow[]))
      .catch(() => setError('Unable to load the SOR tasks.'))
  }, [sorId])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', onKey)

    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const parts = words.toLowerCase().split(/\s+/).filter(Boolean)
  const visible = rows.filter(
    (row) =>
      row.taskNumber.toLowerCase().includes(number.trim().toLowerCase()) &&
      parts.every((part) => row.description.toLowerCase().includes(part))
  )

  return (
    <div style={backdrop} role="dialog" aria-modal="true" aria-label="SOR Tasks">
      <div style={panel}>
        <div style={head}>
          <strong>SOR Tasks · {sorCode}</strong>
          <button type="button" style={buttonStyle} onClick={onClose}>
            Close
          </button>
        </div>
        <div style={{ flexGrow: 1, overflow: 'auto', padding: '10px 14px' }}>
          {error && <p role="alert">{error}</p>}
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Task No.', 'Description', 'Unit', 'Rate (₹)', 'Page'].map((name) => (
                  <th key={name} style={th}>
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id}>
                  <td style={td}>
                    {row.rate === null ? (
                      <span title="No rate in the SOR Master">{row.taskNumber}</span>
                    ) : (
                      <button type="button" style={link} onClick={() => onPick(row)}>
                        {row.taskNumber}
                      </button>
                    )}
                  </td>
                  <td style={td}>{row.description}</td>
                  <td style={td}>{row.unit}</td>
                  <td style={{ ...td, textAlign: 'right' }}>
                    {row.rate === null ? 'no rate' : Number(row.rate).toFixed(2)}
                  </td>
                  <td style={td}>{row.pageNumber}</td>
                </tr>
              ))}
              {visible.length === 0 && !error && (
                <tr>
                  <td style={td} colSpan={5}>
                    No task matches your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div style={searchArea}>
          <label style={searchLabel}>
            Task number
            <input type="search" style={searchInput} value={number} autoFocus onChange={(e) => setNumber(e.target.value)} />
          </label>
          <label style={{ ...searchLabel, flexGrow: 1 }}>
            Description (any words)
            <input type="search" style={searchInput} value={words} onChange={(e) => setWords(e.target.value)} />
          </label>
        </div>
      </div>
    </div>
  )
}

const backdrop: CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 1000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'rgba(16, 36, 43, 0.55)',
  padding: '24px',
}
const panel: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  width: 'min(1000px, 100%)',
  height: 'min(84vh, 720px)',
  background: '#FFFFFF',
  border: `1px solid ${GREEN}`,
  borderRadius: '10px',
  overflow: 'hidden',
}
const head: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '10px 14px',
  background: '#E8F2EB',
  color: GREEN_DARK,
}
const th: CSSProperties = {
  textAlign: 'left',
  padding: '6px 8px',
  fontSize: '12px',
  color: MUTED,
  textTransform: 'uppercase',
  border: `1px solid ${GREY_LINE}`,
  background: '#F2F6F4',
}
const td: CSSProperties = { padding: '7px 8px', border: `1px solid ${GREY_LINE}`, fontSize: '14px' }
const link: CSSProperties = {
  background: 'none',
  border: 'none',
  padding: 0,
  color: GREEN,
  textDecoration: 'underline',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '14px',
  fontWeight: 600,
}
const searchArea: CSSProperties = {
  display: 'flex',
  gap: '12px',
  alignItems: 'flex-end',
  padding: '10px 14px',
  borderTop: `1px solid ${GREY_LINE}`,
  background: '#F7FAF8',
}
const searchLabel: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '3px',
  fontSize: '12px',
  fontWeight: 700,
  color: MUTED,
}
const searchInput: CSSProperties = {
  padding: '7px 9px',
  border: '1px solid #AAB9B0',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '14px',
}
