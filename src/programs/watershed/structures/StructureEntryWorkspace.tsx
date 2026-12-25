import { useEffect, useState } from 'react'
import AddStructure from './AddStructure'
import FindStructure from '../common/FindStructure'
import StructureView from './StructureView'
import { buttonStyle } from './structureStyles'

// Structure Entry: choose a sanctioned structure (standard list and filters),
// then work on it. Contour Bund (202) is the first structure.

export default function StructureEntryWorkspace({
  locationId,
  locationName,
  locationSpsCode,
  onClose,
}: {
  locationId: string
  locationName: string
  locationSpsCode: string
  onClose: () => void
}) {
  const [chosenId, setChosenId] = useState('')
  const [adding, setAdding] = useState(false)
  const [reload, setReload] = useState(0)
  const [roleCode, setRoleCode] = useState('')

  useEffect(() => {
    fetch('/api/auth/me')
      .then((response) => (response.ok ? response.json() : null))
      .then((me) => setRoleCode(me?.roleCode ?? ''))
      .catch(() => setRoleCode(''))
  }, [])

  if (adding) {
    return (
      <AddStructure
        locationId={locationId}
        locationName={locationName}
        onDone={() => {
          setAdding(false)
          setReload((value) => value + 1)
        }}
        onCancel={() => setAdding(false)}
      />
    )
  }

  if (chosenId) {
    return (
      <StructureView
        key={chosenId}
        estimateId={chosenId}
        locationId={locationId}
        locationName={locationName}
        locationSpsCode={locationSpsCode}
        onChangeStructure={(removed) => {
          setChosenId('')
          if (removed) setReload((value) => value + 1)
        }}
      />
    )
  }

  return (
    <section aria-label="Structure Entry">
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap' }}>
        <strong>Structure Entry</strong>
        <span style={{ color: '#64756D' }}>
          {locationName} ({locationSpsCode})
        </span>
        <span style={{ flexGrow: 1 }} />
        {roleCode === 'PROGRAM_ADMIN' && (
          <button type="button" style={buttonStyle} onClick={() => setAdding(true)}>
            + ADD STRUCTURE
          </button>
        )}
        <button type="button" style={buttonStyle} onClick={onClose}>
          RETURN
        </button>
      </div>

      <p style={{ margin: '0 0 12px', fontSize: '14px' }}>
        Structures added for construction. Click the Estimate No. to open one.
        A new structure is added by Program Admin with + ADD STRUCTURE.
      </p>

      <FindStructure
        key={reload}
        showWorkStatus
        locationId={locationId}
        locationName={locationName}
        title="Select a structure"
        listUrl={`/api/watershed/structure-entry?locationId=${encodeURIComponent(locationId)}`}
        onOpen={(row) => setChosenId(row.id)}
      />
    </section>
  )
}
