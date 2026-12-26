import { useState } from 'react'
import FindStructure from '../../common/FindStructure'
import { buttonStyle } from '../components/structureStyles'

// Add Structure (Program Admin only): pick sanctioned estimates that are
// ready for construction and not added yet, then add them to Structure
// Entry. Nothing is listed until a Structure is chosen.

export default function AddStructure({
  locationId,
  locationName,
  onDone,
  onCancel,
}: {
  locationId: string
  locationName: string
  onDone: () => void
  onCancel: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function addRows(ids: string[]) {
    setBusy(true)
    setMessage('')

    for (const id of ids) {
      const response = await fetch('/api/watershed/structure-entry/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locationId, estimateId: id }),
      })

      if (!response.ok) {
        const body = await response.json().catch(() => null)
        setMessage(body?.message ?? 'Unable to add the structure.')
        setBusy(false)
        return
      }
    }

    setBusy(false)
    onDone()
  }

  return (
    <section aria-label="Add Structure">
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap' }}>
        <strong>Add Structure</strong>
        <span style={{ flexGrow: 1 }} />
        <button type="button" style={buttonStyle} onClick={onCancel}>
          BACK
        </button>
      </div>

      <p style={{ margin: '0 0 12px', fontSize: '14px' }}>
        Estimates ready for construction (approved at SPS level; above 20 lakh
        also approved by the Competent Authority) and not added yet. Choose a
        Structure, tick the estimates and click Add.
      </p>

      {message && (
        <p role="alert" style={{ color: '#9B2C2C', margin: '0 0 8px' }}>
          {message}
        </p>
      )}

      <FindStructure
        key="add"
        locationId={locationId}
        locationName={locationName}
        title="Estimates ready to add"
        listUrl={`/api/watershed/structure-entry/addable?locationId=${encodeURIComponent(locationId)}`}
        selectable
        requireStructure
        chooseText="Choose a Structure above to see the estimates ready to add."
        actions={(selected) => (
          <button
            type="button"
            style={buttonStyle}
            disabled={busy || selected.length === 0}
            onClick={() => addRows(selected.map((row) => row.id))}
          >
            {busy ? 'Adding…' : 'ADD'}
          </button>
        )}
      />
    </section>
  )
}
