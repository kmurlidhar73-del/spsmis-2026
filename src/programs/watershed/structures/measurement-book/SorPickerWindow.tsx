import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { GREEN, GREEN_DARK, GREY_LINE, MUTED, buttonStyle } from '../components/structureStyles'
import { dmy } from './measurementBookTypes'

// Full window listing the SOR master. Click an SOR number to choose it.
// Search by SOR number, applied date and district. "Only this district" is
// ticked at the start, because a structure normally uses the SOR of its own
// district.

type SorRow = {
  id: string
  spsCode: string
  appliedDate: string
  districtName: string
  taskCount: number
}

export default function SorPickerWindow({
  currentId,
  homeDistrict,
  onPick,
  onClose,
}: {
  currentId: string
  homeDistrict: string
  onPick: (row: { id: string; code: string; district: string }) => void
  onClose: () => void
}) {
  const [rows, setRows] = useState<SorRow[]>([])
  const [error, setError] = useState('')
  const [number, setNumber] = useState('')
  const [date, setDate] = useState('')
  const [district, setDistrict] = useState('')
  const [onlyHome, setOnlyHome] = useState(Boolean(homeDistrict))

  useEffect(() => {
    fetch('/api/watershed/sor-entries')
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((body) => setRows(body as SorRow[]))
      .catch(() => setError('Unable to load the SOR list.'))
  }, [])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', onKey)

    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const visible = rows.filter(
    (row) =>
      row.spsCode.toLowerCase().includes(number.trim().toLowerCase()) &&
      dmy(row.appliedDate).includes(date.trim()) &&
      row.districtName.toLowerCase().includes(district.trim().toLowerCase()) &&
      (!onlyHome || row.districtName === homeDistrict)
  )

  return (
    <div style={backdrop} role="dialog" aria-modal="true" aria-label="SOR Master">
      <div style={panel}>
        <div style={head}>
          <strong>SOR Master</strong>
          <button type="button" style={buttonStyle} onClick={onClose}>
            Close
          </button>
        </div>

        <div style={{ flexGrow: 1, overflow: 'auto', padding: '10px 14px' }}>
          {error && <p role="alert">{error}</p>}
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['SOR No.', 'Applied date', 'District', 'Tasks'].map((name) => (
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
                    <button
                      type="button"
                      style={{
                        ...link,
                        fontWeight: row.id === currentId ? 800 : 600,
                      }}
                      onClick={() =>
                        onPick({
                          id: row.id,
                          code: row.spsCode,
                          district: row.districtName,
                        })
                      }
                    >
                      {row.spsCode}
                    </button>
                  </td>
                  <td style={td}>{dmy(row.appliedDate)}</td>
                  <td style={td}>{row.districtName}</td>
                  <td style={td}>{row.taskCount}</td>
                </tr>
              ))}
              {visible.length === 0 && !error && (
                <tr>
                  <td style={td} colSpan={4}>
                    No SOR matches your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div style={searchArea}>
          <label style={searchLabel}>
            SOR number
            <input
              type="search"
              style={searchInput}
              value={number}
              autoFocus
              onChange={(event) => setNumber(event.target.value)}
            />
          </label>
          <label style={searchLabel}>
            Applied date (dd/mm/yyyy)
            <input
              type="search"
              style={searchInput}
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label style={searchLabel}>
            District
            <input
              type="search"
              style={searchInput}
              value={district}
              onChange={(event) => setDistrict(event.target.value)}
            />
          </label>
          {homeDistrict && (
            <label style={{ ...searchLabel, flexDirection: 'row', gap: '6px' }}>
              <input
                type="checkbox"
                checked={onlyHome}
                onChange={(event) => setOnlyHome(event.target.checked)}
              />
              Only {homeDistrict}
            </label>
          )}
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
  width: 'min(900px, 100%)',
  height: 'min(80vh, 680px)',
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
  borderBottom: `1px solid ${GREY_LINE}`,
}
const td: CSSProperties = {
  padding: '7px 8px',
  borderBottom: `1px solid ${GREY_LINE}`,
  fontSize: '14px',
}
const link: CSSProperties = {
  background: 'none',
  border: 'none',
  padding: 0,
  color: GREEN,
  textDecoration: 'underline',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '14px',
}
const searchArea: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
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
