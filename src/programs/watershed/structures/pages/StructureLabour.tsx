import { useEffect, useMemo, useState } from 'react'
import {
  GREEN,
  GREEN_DARK,
  GREEN_SOFT,
  MUTED,
  buttonStyle,
  cardStyle,
  chipSoftStyle,
  errTextStyle,
  noteStyle,
  okTextStyle,
  primaryButtonStyle,
} from '../components/structureStyles'
import type { LabourMember, StructureData } from '../components/structureTypes'

// ===== Labour tab ========================================================
// The workers of ONE structure, kept apart from the Participants. A Labour
// payment (financial entry) later offers only these people.
//
//   List view : the workers, A to Z by name. ADD / EDIT / DELETE change the
//               list on the screen; SAVE at the bottom keeps it, CANCEL
//               throws the changes away. BACK goes to the Overview tab.
//   Picker    : opens on this structure's own Location (like the Household
//               master list, with search). The Location box can be changed
//               to another Location that runs Watershed, for workers who
//               come from there. ADD ticks several people, EDIT chooses the
//               one person to use instead. BACK returns to the list.
//
// One person can be in the list only once.

type Message = { ok: boolean; text: string } | null
type LocationOption = { id: string; name: string; spsCode: string }

const MIN_ROWS = 10

const GRID_LINE = '#9DB5A8'

const cell = {
  padding: '8px 10px',
  border: `1px solid ${GRID_LINE}`,
  fontSize: '14px',
  textAlign: 'left' as const,
  verticalAlign: 'middle' as const,
}

const head = {
  ...cell,
  position: 'sticky' as const,
  top: 0,
  background: GREEN,
  color: '#FFFFFF',
  fontSize: '12px',
  fontWeight: 700,
  textTransform: 'uppercase' as const,
  letterSpacing: '0.04em',
  zIndex: 1,
}

const searchInput = {
  width: '100%',
  boxSizing: 'border-box' as const,
  padding: '8px 9px',
  marginTop: '4px',
  border: '1px solid #AAB9B0',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '13px',
}

function idOf(member: LabourMember) {
  return member.memberSssmId ?? member.jobCardMemberId ?? ''
}

function byName(a: LabourMember, b: LabourMember) {
  return (
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) ||
    a.fatherHusbandName.localeCompare(b.fatherHusbandName, undefined, {
      sensitivity: 'base',
    })
  )
}

function has(text: string | null | undefined, search: string) {
  return (text ?? '').toLowerCase().includes(search.trim().toLowerCase())
}

export default function StructureLabour({
  data,
  labour,
  canEdit,
  dirty,
  saving,
  message,
  onChange,
  onSave,
  onReset,
  onBack,
  label = 'Labour',
}: {
  // 'Labour' or 'S-Labour' (skilled labour): the same list format, kept
  // as a separate record list.
  label?: string
  data: StructureData
  labour: LabourMember[]
  canEdit: boolean
  dirty: boolean
  saving: boolean
  message: Message
  onChange: (labour: LabourMember[]) => void
  onSave: () => void
  onReset: () => void
  onBack: () => void
}) {
  const base = `/api/watershed/structure-entry/${encodeURIComponent(data.estimateId)}`
  const [locations, setLocations] = useState<LocationOption[]>([])
  const [ownLocationId, setOwnLocationId] = useState(data.locationId)
  const [fromLocationId, setFromLocationId] = useState(data.locationId)
  const [members, setMembers] = useState<LabourMember[]>([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [mode, setMode] = useState<'list' | 'add' | 'edit'>('list')
  const [selectedId, setSelectedId] = useState('')
  const [ticked, setTicked] = useState<string[]>([])
  const [problem, setProblem] = useState('')
  const [searchName, setSearchName] = useState('')
  const [searchVillage, setSearchVillage] = useState('')
  const [searchId, setSearchId] = useState('')

  // The Locations that can be chosen in the picker.
  useEffect(() => {
    fetch(`${base}/labour-locations`)
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (!body) return
        setLocations(body.locations as LocationOption[])
        setOwnLocationId(body.ownLocationId as string)
        setFromLocationId(body.ownLocationId as string)
      })
      .catch(() => undefined)
  }, [base])

  // The Members of the Location chosen in the picker.
  useEffect(() => {
    if (mode === 'list') return

    const controller = new AbortController()

    setLoading(true)
    setLoadError('')

    fetch(`${base}/labour-members?from=${encodeURIComponent(fromLocationId)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json().catch(() => null)
        if (!response.ok) throw new Error(body?.message ?? 'Unable to load the Members.')
        return body as LabourMember[]
      })
      .then((rows) => {
        setMembers(rows)
        setLoading(false)
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setMembers([])
        setLoadError(error instanceof Error ? error.message : 'Unable to load the Members.')
        setLoading(false)
      })

    return () => controller.abort()
  }, [base, fromLocationId, mode])

  const rows = useMemo(() => [...labour].sort(byName), [labour])

  const eligible = useMemo(() => {
    const used = new Set(labour.map((item) => item.memberId))

    return members
      .filter((m) => !used.has(m.memberId))
      .filter(
        (m) =>
          has(m.name, searchName) &&
          has(m.villageName, searchVillage) &&
          (searchId.trim() === '' ||
            has(m.memberSssmId, searchId) ||
            has(m.jobCardMemberId, searchId))
      )
      .sort(byName)
  }, [members, labour, searchName, searchVillage, searchId])

  function backToList() {
    setMode('list')
    setTicked([])
    setProblem('')
    setSearchName('')
    setSearchVillage('')
    setSearchId('')
    setFromLocationId(ownLocationId)
  }

  function noAccountMessage(name: string) {
    return `${name} has no account number, so cannot be added. Add the account number in the Household Master first.`
  }

  function pick(m: LabourMember, on: boolean, adding: boolean) {
    if (!m.accountNumber) {
      setProblem(noAccountMessage(m.name))
      return
    }

    setProblem('')

    if (adding) {
      setTicked(on ? ticked.filter((id) => id !== m.memberId) : [...ticked, m.memberId])
    } else {
      replaceSelected(m)
    }
  }

  function addTicked() {
    if (ticked.length === 0) {
      setProblem('Tick at least one person to add.')
      return
    }

    const picked = members.filter((m) => ticked.includes(m.memberId))
    const missing = picked.filter((m) => !m.accountNumber)

    if (missing.length > 0) {
      setProblem(
        `${missing.map((m) => m.name).join(', ')} ${missing.length === 1 ? 'has' : 'have'} no account number, so cannot be added. Add the account number in the Household Master first.`
      )
      return
    }

    onChange([...labour, ...picked])
    backToList()
  }

  function replaceSelected(person: LabourMember) {
    onChange(labour.map((item) => (item.memberId === selectedId ? person : item)))
    setSelectedId(person.memberId)
    backToList()
  }

  function deleteSelected() {
    const person = labour.find((item) => item.memberId === selectedId)

    if (!person) return

    if (!window.confirm(`Remove ${person.name} from the ${label} list? Press Save to keep the change.`)) {
      return
    }

    onChange(labour.filter((item) => item.memberId !== selectedId))
    setSelectedId('')
  }

  const editable = canEdit && !saving
  const disabledStyle = { ...buttonStyle, opacity: 0.5, cursor: 'not-allowed' }
  const own = (item: LabourMember) => item.locationId === ownLocationId
  const selectedPerson = labour.find((item) => item.memberId === selectedId)

  // ----- Picker (Add / Edit) --------------------------------------------
  if (mode !== 'list') {
    const adding = mode === 'add'

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" style={buttonStyle} onClick={backToList}>
            ← Back
          </button>
          <strong style={{ color: GREEN_DARK, fontSize: '16px' }}>
            {adding
              ? `Add ${label}: tick the people who worked on this structure`
              : `Edit ${label}: choose the person to use instead of ${selectedPerson?.name ?? ''}`}
          </strong>
        </div>

        {problem && (
          <p role="alert" style={errTextStyle}>
            {problem}
          </p>
        )}

        <div style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
          <div
            style={{
              background: GREEN,
              color: '#FFFFFF',
              padding: '12px 16px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '10px',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <strong style={{ fontSize: '17px' }}>Members</strong>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' }}>
              Location
              <select
                value={fromLocationId}
                onChange={(event) => {
                  setFromLocationId(event.target.value)
                  setTicked([])
                  setProblem('')
                }}
                style={{ padding: '6px 8px', borderRadius: '6px', fontFamily: 'inherit', fontSize: '14px' }}
              >
                {locations.length === 0 && <option value={fromLocationId}>This structure's Location</option>}
                {locations.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                    {item.id === ownLocationId ? ' (this structure)' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {loadError && (
            <p role="alert" style={{ ...errTextStyle, padding: '10px 16px', margin: 0 }}>
              {loadError}
            </p>
          )}

          <div style={{ maxHeight: '420px', minHeight: '240px', overflow: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ ...head, width: '44px' }} />
                  <th style={head}>Name</th>
                  <th style={head}>F/H</th>
                  <th style={head}>Village</th>
                  <th style={head}>M-SSSM ID</th>
                  <th style={head}>A/C No.</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td style={cell} colSpan={6}>Loading Members…</td>
                  </tr>
                ) : eligible.length === 0 ? (
                  <tr>
                    <td style={cell} colSpan={6}>
                      {members.length === 0
                        ? 'No Members are saved in this Location.'
                        : 'No more people match. Everyone who matches is already in the list.'}
                    </td>
                  </tr>
                ) : (
                  eligible.map((m) => {
                    const on = ticked.includes(m.memberId)
                    const noAccount = !m.accountNumber

                    return (
                      <tr
                        key={m.memberId}
                        style={{
                          background: on ? GREEN_SOFT : noAccount ? '#FDECEA' : undefined,
                          cursor: 'pointer',
                        }}
                        onClick={() => pick(m, on, adding)}
                      >
                        <td style={cell}>
                          {adding ? (
                            <input
                              type="checkbox"
                              checked={on}
                              disabled={noAccount}
                              onChange={() => undefined}
                              aria-label={`Select ${m.name}`}
                            />
                          ) : (
                            <span style={{ color: GREEN, fontWeight: 700 }}>Use</span>
                          )}
                        </td>
                        <td style={{ ...cell, color: noAccount ? '#B42318' : undefined, fontWeight: noAccount ? 700 : undefined }}>
                          {m.name}
                        </td>
                        <td style={cell}>{m.fatherHusbandName}</td>
                        <td style={cell}>{m.villageName}</td>
                        <td style={cell}>{idOf(m) || '—'}</td>
                        <td style={cell}>
                          {m.accountNumber ?? (
                            <span style={{ color: '#B42318', fontWeight: 700 }}>No A/C</span>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '10px',
              padding: '12px 16px',
              background: '#F5F7F4',
              borderTop: '1px solid #B8D3C2',
            }}
          >
            <label style={{ fontSize: '12px', fontWeight: 700, color: MUTED }}>
              Name
              <input
                style={searchInput}
                value={searchName}
                onChange={(event) => setSearchName(event.target.value)}
                placeholder="Name"
              />
            </label>
            <label style={{ fontSize: '12px', fontWeight: 700, color: MUTED }}>
              Village
              <input
                style={searchInput}
                value={searchVillage}
                onChange={(event) => setSearchVillage(event.target.value)}
                placeholder="Village"
              />
            </label>
            <label style={{ fontSize: '12px', fontWeight: 700, color: MUTED }}>
              M-SSSM ID
              <input
                style={searchInput}
                value={searchId}
                onChange={(event) => setSearchId(event.target.value)}
                placeholder="Number"
              />
            </label>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          {adding && (
            <button type="button" style={primaryButtonStyle} onClick={addTicked}>
              Add selected ({ticked.length})
            </button>
          )}
          <button type="button" style={buttonStyle} onClick={backToList}>
            Cancel
          </button>
          <span style={{ color: MUTED, fontSize: '13px' }}>
            {fromLocationId !== ownLocationId
              ? 'Showing another Location. People added from here keep their own Location. '
              : ''}
            People already in the list are not shown. Press Save on the list to keep the change.
          </span>
        </div>
      </div>
    )
  }

  // ----- List view --------------------------------------------------------
  const blanks = Math.max(0, MIN_ROWS - rows.length)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <button type="button" style={buttonStyle} onClick={onBack}>
          ← Back
        </button>
        <strong style={{ color: GREEN_DARK, fontSize: '16px' }}>
          {label} of this structure ({rows.length})
        </strong>
        <span style={{ flexGrow: 1 }} />
        <button
          type="button"
          style={editable ? primaryButtonStyle : disabledStyle}
          disabled={!editable}
          onClick={() => {
            setProblem('')
            setMode('add')
          }}
        >
          Add
        </button>
        <button
          type="button"
          style={editable && selectedId ? buttonStyle : disabledStyle}
          disabled={!editable || !selectedId}
          onClick={() => {
            setProblem('')
            setMode('edit')
          }}
        >
          Edit
        </button>
        <button
          type="button"
          style={editable && selectedId ? buttonStyle : disabledStyle}
          disabled={!editable || !selectedId}
          onClick={deleteSelected}
        >
          Delete
        </button>
      </div>

      <p style={noteStyle}>
        Only these people will be offered when a {label} payment is made for
        this structure. A person can be added once. Click a row to select it
        for Edit or Delete. Workers from another Location are marked in the
        Location column.
      </p>

      <div style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
        <div style={{ maxHeight: '460px', overflow: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ ...head, width: '56px' }}>S.No</th>
                <th style={head}>Village</th>
                <th style={head}>M-SSSM ID</th>
                <th style={head}>Name</th>
                <th style={head}>F/H</th>
                <th style={head}>A/C No.</th>
                <th style={head}>Location</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m, index) => (
                <tr
                  key={m.memberId}
                  onClick={() => setSelectedId(m.memberId === selectedId ? '' : m.memberId)}
                  style={{
                    background: m.memberId === selectedId ? GREEN_SOFT : undefined,
                    cursor: 'pointer',
                    outline: m.memberId === selectedId ? `2px solid ${GREEN}` : undefined,
                    outlineOffset: '-2px',
                  }}
                >
                  <td style={cell}>{index + 1}</td>
                  <td style={cell}>{m.villageName}</td>
                  <td style={cell}>{idOf(m) || '—'}</td>
                  <td style={cell}>{m.name}</td>
                  <td style={cell}>{m.fatherHusbandName}</td>
                  <td style={cell}>{m.accountNumber ?? '—'}</td>
                  <td style={cell}>
                    {own(m) ? m.locationName : <span style={chipSoftStyle}>{m.locationName}</span>}
                  </td>
                </tr>
              ))}
              {Array.from({ length: blanks }).map((_, index) => (
                <tr key={`blank-${index}`}>
                  {Array.from({ length: 7 }).map((_, column) => (
                    <td key={column} style={{ ...cell, height: '37px' }}>
                      &nbsp;
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ ...cardStyle, display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
        <button
          type="button"
          style={canEdit && dirty && !saving ? primaryButtonStyle : disabledStyle}
          disabled={!canEdit || !dirty || saving}
          onClick={onSave}
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          style={dirty && !saving ? buttonStyle : disabledStyle}
          disabled={!dirty || saving}
          onClick={() => {
            onReset()
            setSelectedId('')
          }}
        >
          Cancel
        </button>
        {!canEdit && (
          <span style={{ color: MUTED }}>
            Only the Program Officer and Data Entry can change the {label} list.
          </span>
        )}
        {message && (
          <span role={message.ok ? 'status' : 'alert'} style={message.ok ? okTextStyle : errTextStyle}>
            {message.text}
          </span>
        )}
      </div>
    </div>
  )
}
