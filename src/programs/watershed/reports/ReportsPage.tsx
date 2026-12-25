import { useState } from 'react'
import type { CSSProperties } from 'react'
import FindStructure from '../common/FindStructure'
import { downloadSanctionLetters } from '../common/SanctionLetters'
import type { LetterType } from '../common/SanctionLetters'

// Reports of one Location. The structures are found with the common Find
// Structure window; the ticked ones are downloaded as ONE PDF of Technical or
// Administrative Sanction (one page per estimate).

type Props = {
  locationId: string
  locationName: string
  // Open one estimate and start its PDF (the estimate print window).
  onPrintEstimate: (estimateId: string) => void
}

export default function ReportsPage({
  locationId,
  locationName,
  onPrintEstimate,
}: Props) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  )

  async function download(type: LetterType, ids: string[]) {
    setBusy(true)
    setMessage(null)

    const result = await downloadSanctionLetters(type, ids)

    setBusy(false)
    setMessage({ ok: result.ok, text: result.message })
  }

  return (
    <div>
      <FindStructure
        key={locationId}
        locationId={locationId}
        locationName={locationName}
        title="Reports: find structures"
        selectable
        actions={(selected) => (
          <>
            <button
              type="button"
              style={buttonStyle}
              disabled={selected.length !== 1 || busy}
              title="Tick one structure"
              onClick={() => onPrintEstimate(selected[0].id)}
            >
              Estimate (PDF)
            </button>
            <button
              type="button"
              style={buttonStyle}
              disabled={selected.length === 0 || busy}
              onClick={() =>
                void download('ts', selected.map((row) => row.id))
              }
            >
              Technical Sanction (PDF)
            </button>
            <button
              type="button"
              style={buttonStyle}
              disabled={selected.length === 0 || busy}
              onClick={() =>
                void download('as', selected.map((row) => row.id))
              }
            >
              Administrative Sanction (PDF)
            </button>
            {selected.length > 1 && (
              <span style={{ fontSize: '12px', color: '#64756D' }}>
                Estimate (PDF) works for one structure at a time.
              </span>
            )}
            {busy && <span style={{ fontSize: '13px' }}>Making the PDF…</span>}
          </>
        )}
      />

      {message && (
        <p
          role={message.ok ? 'status' : 'alert'}
          style={{
            marginTop: '10px',
            fontSize: '13px',
            color: message.ok ? '#173A32' : '#8A1F1F',
          }}
        >
          {message.text}
        </p>
      )}
    </div>
  )
}

const buttonStyle: CSSProperties = {
  padding: '7px 14px',
  background: '#226C50',
  color: '#FFFFFF',
  border: 'none',
  borderRadius: '6px',
  cursor: 'pointer',
  fontSize: '13px',
  fontWeight: 600,
}
