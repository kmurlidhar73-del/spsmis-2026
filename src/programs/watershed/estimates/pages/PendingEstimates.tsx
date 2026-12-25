import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import EstimatesWorkspace from './EstimatesWorkspace'

// "Pending for me": estimates waiting for this person's action.
//   Program Officer       -> estimates sent back with a remark
//   Program Coordinator   -> Submitted (to give the Technical Sanction)
//   SPS level             -> Technically Sanctioned (Administrative Sanction)
//   Competent Authority   -> Sent to Competent Authority

type Row = {
  id: string
  spsCode: string
  status: string
  workName: string
  grandTotal: string | null
  structureName: string
  locationId: string
  locationName: string
  locationSpsCode: string
  villageName: string
  remark: string
  submittedAt: string | null
}

const statusLabels: Record<string, string> = {
  draft: 'Sent back to Draft',
  submitted: 'Submitted',
  technically_sanctioned: 'Technically Sanctioned',
  pending_competent_authority: 'Sent to Competent Authority',
}

function rupees(value: string | null) {
  if (value === null) return '—'

  return Number(value).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export default function PendingEstimates({
  onChanged,
}: {
  onChanged: () => void
}) {
  const [rows, setRows] = useState<Row[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState<Row | null>(null)

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/watershed/estimates/pending/mine')

      if (!response.ok) throw new Error('Unable to load the list.')

      setRows((await response.json()) as Row[])
      setError('')
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : 'Load failed.'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (open) {
    return (
      <EstimatesWorkspace
        locationId={open.locationId}
        locationName={open.locationName}
        locationSpsCode={open.locationSpsCode}
        openEstimateId={open.id}
        onClose={() => {
          setOpen(null)
          setLoading(true)
          void load()
          onChanged()
        }}
      />
    )
  }

  return (
    <section style={wrap}>
      <h2 style={{ marginTop: 0 }}>Pending for me</h2>

      {loading && <p role="status">Loading…</p>}
      {error && (
        <p role="alert" style={{ color: '#9B1C1C' }}>
          {error}
        </p>
      )}

      {!loading && !error && rows.length === 0 && (
        <p>Nothing is waiting for you.</p>
      )}

      {rows.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table style={table}>
            <thead>
              <tr>
                <th style={th}>EST. ID</th>
                <th style={th}>Location</th>
                <th style={th}>Structure</th>
                <th style={th}>Name of work</th>
                <th style={th}>Village</th>
                <th style={{ ...th, textAlign: 'right' }}>Cost (₹)</th>
                <th style={th}>Stage</th>
                <th style={th}>Remark</th>
                <th style={th}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td style={td}>{row.spsCode}</td>
                  <td style={td}>{row.locationName}</td>
                  <td style={td}>{row.structureName}</td>
                  <td style={{ ...td, whiteSpace: 'normal' }}>{row.workName}</td>
                  <td style={td}>{row.villageName}</td>
                  <td style={{ ...td, textAlign: 'right' }}>
                    {rupees(row.grandTotal)}
                  </td>
                  <td style={td}>{statusLabels[row.status] ?? row.status}</td>
                  <td style={{ ...td, whiteSpace: 'normal' }}>{row.remark}</td>
                  <td style={td}>
                    <button
                      type="button"
                      style={openButton}
                      onClick={() => setOpen(row)}
                    >
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

const wrap: CSSProperties = {
  padding: '24px 20px',
  fontFamily: 'Arial, sans-serif',
  color: '#173A32',
  background: '#F5F7F4',
  minHeight: '60vh',
}
const table: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  background: '#FFFFFF',
  fontSize: '14px',
}
const th: CSSProperties = {
  textAlign: 'left',
  padding: '8px',
  background: '#E8F2EB',
  borderBottom: '1px solid #B8D3C2',
}
const td: CSSProperties = {
  padding: '8px',
  borderBottom: '1px solid #E1ECE7',
  whiteSpace: 'nowrap',
}
const openButton: CSSProperties = {
  padding: '6px 14px',
  background: '#226C50',
  color: '#FFFFFF',
  border: 0,
  borderRadius: '6px',
  cursor: 'pointer',
}
