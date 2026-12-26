import { useCallback, useEffect, useState } from 'react'
import AddStructure from './AddStructure'
import FindStructure from '../../common/FindStructure'
import type { FoundStructure } from '../../common/FindStructure'
import StructureView from './StructureView'
import type { StructureTab } from './StructureView'
import {
  GREEN,
  GREEN_DARK,
  MUTED,
  buttonStyle,
  chipStyle,
  primaryButtonStyle,
} from '../components/structureStyles'

// Structure Entry: choose sanctioned structures (standard list and filters),
// then work on them.
//
// - Click an Estimate No. to open ONE structure.
// - Tick several structures and press OPEN to work on them one after another
//   (for example to fill the Measurement Book of 5 structures). A strip of
//   chips with Prev / Next switches between them. Each open structure stays
//   exactly as it was (tab, entries, unsaved typing) while you are on another.

type Open = { id: string; name: string; village: string; sanction: string }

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
  const [opened, setOpened] = useState<Open[]>([])
  const [activeId, setActiveId] = useState('')
  const [tab, setTab] = useState<StructureTab>('overview')
  const [dirty, setDirty] = useState<Record<string, boolean>>({})
  const [adding, setAdding] = useState(false)
  const [reload, setReload] = useState(0)
  const [roleCode, setRoleCode] = useState('')

  useEffect(() => {
    fetch('/api/auth/me')
      .then((response) => (response.ok ? response.json() : null))
      .then((me) => setRoleCode(me?.roleCode ?? ''))
      .catch(() => setRoleCode(''))
  }, [])

  function describe(row: FoundStructure): Open {
    return {
      id: row.id,
      name: row.structureName,
      village: row.villageName,
      sanction: row.sanctionNumber ?? row.spsCode,
    }
  }

  function backToList(removedId?: string) {
    setOpened([])
    setActiveId('')
    setDirty({})
    if (removedId) setReload((value) => value + 1)
  }

  function closeOne(removedId: string) {
    const left = opened.filter((item) => item.id !== removedId)

    setReload((value) => value + 1)

    if (left.length === 0) {
      backToList()
      return
    }

    setOpened(left)
    if (activeId === removedId) setActiveId(left[0].id)
  }

  function askLeave() {
    const unsaved = Object.values(dirty).some(Boolean)

    return (
      (!unsaved && opened.length < 2) ||
      window.confirm(
        opened.length > 1
          ? 'Close all open structures and go back to the list? Unsaved typing will be lost.'
          : 'There are unsaved changes. Go back without saving them?'
      )
    )
  }

  const onDirty = useCallback(
    (id: string) => (value: boolean) =>
      setDirty((old) => (old[id] === value ? old : { ...old, [id]: value })),
    []
  )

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

  if (opened.length > 0) {
    const index = opened.findIndex((item) => item.id === activeId)
    const previous = index > 0 ? opened[index - 1] : null
    const next = index < opened.length - 1 ? opened[index + 1] : null

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {opened.length > 1 && (
          <div style={stripStyle} aria-label="Open structures">
            <button
              type="button"
              style={buttonStyle}
              disabled={!previous}
              onClick={() => previous && setActiveId(previous.id)}
            >
              ‹ Prev
            </button>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', flexGrow: 1 }}>
              {opened.map((item, position) => (
                <button
                  key={item.id}
                  type="button"
                  style={item.id === activeId ? chipActive : chipIdle}
                  onClick={() => setActiveId(item.id)}
                  title={`${item.name} · ${item.village} · ${item.sanction}`}
                >
                  {position + 1}. {item.name} · {item.village}
                  {dirty[item.id] ? ' •' : ''}
                </button>
              ))}
            </div>
            <span style={{ color: MUTED, fontSize: '13px' }}>
              {index + 1} of {opened.length}
            </span>
            <button
              type="button"
              style={buttonStyle}
              disabled={!next}
              onClick={() => next && setActiveId(next.id)}
            >
              Next ›
            </button>
            <button
              type="button"
              style={buttonStyle}
              onClick={() => askLeave() && backToList()}
            >
              Back to list
            </button>
          </div>
        )}

        {opened.map((item) => (
          <div key={item.id} style={item.id === activeId ? undefined : { display: 'none' }}>
            <StructureView
              estimateId={item.id}
              locationId={locationId}
              locationName={locationName}
              locationSpsCode={locationSpsCode}
              tab={tab}
              onTabChange={setTab}
              onDirtyChange={onDirty(item.id)}
              onChangeStructure={(removed) => {
                if (removed) closeOne(item.id)
                else if (askLeave()) backToList()
              }}
            />
          </div>
        ))}
      </div>
    )
  }

  return (
    <section aria-label="Structure Entry">
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap' }}>
        <strong>Structure Entry</strong>
        <span style={{ color: MUTED }}>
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
        Structures added for construction. Click the Estimate No. to open one,
        or tick several and press OPEN to work on them one after another. A
        new structure is added by Program Admin with + ADD STRUCTURE.
      </p>

      <FindStructure
        key={reload}
        showWorkStatus
        selectable
        locationId={locationId}
        locationName={locationName}
        title="Select a structure"
        listUrl={`/api/watershed/structure-entry?locationId=${encodeURIComponent(locationId)}`}
        onOpen={(row) => {
          setOpened([describe(row)])
          setActiveId(row.id)
          setTab('overview')
        }}
        actions={(selected) => (
          <button
            type="button"
            style={selected.length > 0 ? primaryButtonStyle : buttonStyle}
            disabled={selected.length === 0}
            onClick={() => {
              setOpened(selected.map(describe))
              setActiveId(selected[0].id)
              setTab('mb')
            }}
          >
            OPEN{selected.length > 0 ? ` (${selected.length})` : ''} · MEASUREMENT BOOK
          </button>
        )}
      />
    </section>
  )
}

const stripStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '10px',
  padding: '8px 12px',
  background: '#E8F2EB',
  border: `1px solid ${GREEN}`,
  borderRadius: '10px',
} as const

const chipIdle = {
  ...chipStyle,
  background: '#FFFFFF',
  color: GREEN_DARK,
  border: `1px solid ${GREEN}`,
  cursor: 'pointer',
  fontFamily: 'inherit',
  padding: '5px 12px',
} as const

const chipActive = {
  ...chipStyle,
  cursor: 'pointer',
  fontFamily: 'inherit',
  padding: '5px 12px',
} as const
