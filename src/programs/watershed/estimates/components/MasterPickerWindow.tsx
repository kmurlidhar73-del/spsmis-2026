import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { areaText, ownershipText } from './participants'
import type { LandRecordLite, MemberLite } from './participants'

// Full-size windows that show the Land Record master and the Saved Members
// master (same columns and same search fields as the master screens).
// Click a name to choose it. The window closes after the choice.

// ---- Land Record master window --------------------------------------------

export function LandRecordPickerWindow({
  records,
  usedIds,
  currentId,
  onPick,
  onClose,
}: {
  records: LandRecordLite[]
  // Land Records already used in other rows of this estimate.
  usedIds: Set<string>
  currentId: string
  onPick: (id: string) => void
  onClose: () => void
}) {
  const [searchVillage, setSearchVillage] = useState('')
  const [searchKhasra, setSearchKhasra] = useState('')
  const [searchName, setSearchName] = useState('')

  const visible = records.filter(
    (record) =>
      record.villageName
        .toLowerCase()
        .includes(searchVillage.trim().toLowerCase()) &&
      (record.khasraNo ?? '')
        .toLowerCase()
        .includes(searchKhasra.trim().toLowerCase()) &&
      record.landOwner.toLowerCase().includes(searchName.trim().toLowerCase())
  )

  return (
    <Window title="Land Record Master" onClose={onClose}>
      <div style={tableAreaStyle}>
        {visible.length === 0 ? (
          <p style={emptyStyle}>
            {records.length === 0
              ? 'No Land Records in this Location yet.'
              : 'No Land Records match your search.'}
          </p>
        ) : (
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thStyle}>Khasra No.</th>
                <th style={thStyle}>Type</th>
                <th style={thStyle}>Village</th>
                <th style={thStyle}>Land / Owner</th>
                <th style={thStyle}>Area (ha)</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((record) => {
                const used = usedIds.has(record.id) && record.id !== currentId

                return (
                  <tr key={record.id} style={used ? usedRowStyle : undefined}>
                    <td style={tdStyle}>{record.khasraNo ?? '—'}</td>
                    <td style={tdStyle}>{ownershipText(record.landType)}</td>
                    <td style={tdStyle}>{record.villageName}</td>
                    <td style={tdStyle}>
                      {used ? (
                        <span>
                          {record.landOwner}{' '}
                          <small>(already used in this estimate)</small>
                        </span>
                      ) : (
                        <button
                          type="button"
                          style={nameButtonStyle}
                          onClick={() => onPick(record.id)}
                        >
                          {record.landOwner}
                        </button>
                      )}
                    </td>
                    <td style={tdStyle}>{areaText(record.areaHa)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      <div style={searchAreaStyle}>
        <div style={searchGridStyle}>
          <label style={searchLabelStyle}>
            Village
            <input
              type="search"
              value={searchVillage}
              onChange={(event) => setSearchVillage(event.target.value)}
              placeholder="Village..."
              style={searchInputStyle}
            />
          </label>
          <label style={searchLabelStyle}>
            Khasra
            <input
              type="search"
              value={searchKhasra}
              onChange={(event) => setSearchKhasra(event.target.value)}
              placeholder="Khasra No..."
              style={searchInputStyle}
              autoFocus
            />
          </label>
          <label style={searchLabelStyle}>
            Name
            <input
              type="search"
              value={searchName}
              onChange={(event) => setSearchName(event.target.value)}
              placeholder="Land owner name..."
              style={searchInputStyle}
            />
          </label>
        </div>
        <p style={noteStyle}>
          Showing {visible.length} of {records.length} records. Click a Land /
          Owner name to choose it. Search fields can be used together.
        </p>
      </div>
    </Window>
  )
}

// ---- Saved Members master window -------------------------------------------

export function MemberPickerWindow({
  members,
  onPick,
  onClose,
}: {
  members: MemberLite[]
  onPick: (id: string) => void
  onClose: () => void
}) {
  const [searchName, setSearchName] = useState('')
  const [searchVillage, setSearchVillage] = useState('')
  const [searchAccount, setSearchAccount] = useState('')

  const visible = members.filter(
    (member) =>
      member.name.toLowerCase().includes(searchName.trim().toLowerCase()) &&
      member.villageName
        .toLowerCase()
        .includes(searchVillage.trim().toLowerCase()) &&
      (member.accountNumber ?? '').includes(searchAccount.trim())
  )

  return (
    <Window title="Saved Members" onClose={onClose}>
      <div style={tableAreaStyle}>
        {visible.length === 0 ? (
          <p style={emptyStyle}>
            {members.length === 0
              ? 'No Members added to this Location yet.'
              : 'No Members match your search.'}
          </p>
        ) : (
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thStyle}>Member Name</th>
                <th style={thStyle}>Father/Husband</th>
                <th style={thStyle}>Village</th>
                <th style={thStyle}>Category</th>
                <th style={thStyle}>Account Number</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((member) => (
                <tr key={member.id}>
                  <td style={tdStyle}>
                    <button
                      type="button"
                      style={nameButtonStyle}
                      onClick={() => onPick(member.id)}
                    >
                      {member.name}
                    </button>
                  </td>
                  <td style={tdStyle}>{member.fatherHusbandName}</td>
                  <td style={tdStyle}>{member.villageName}</td>
                  <td style={tdStyle}>{member.category}</td>
                  <td style={tdStyle}>{member.accountNumber ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div style={searchAreaStyle}>
        <div style={searchGridStyle}>
          <label style={searchLabelStyle}>
            Search Name
            <input
              type="search"
              value={searchName}
              onChange={(event) => setSearchName(event.target.value)}
              placeholder="Member Name..."
              style={searchInputStyle}
              autoFocus
            />
          </label>
          <label style={searchLabelStyle}>
            Search Village
            <input
              type="search"
              value={searchVillage}
              onChange={(event) => setSearchVillage(event.target.value)}
              placeholder="Village..."
              style={searchInputStyle}
            />
          </label>
          <label style={searchLabelStyle}>
            Search Account
            <input
              type="search"
              value={searchAccount}
              onChange={(event) => setSearchAccount(event.target.value)}
              placeholder="Account Number..."
              style={searchInputStyle}
            />
          </label>
        </div>
        <p style={noteStyle}>
          Showing {visible.length} of {members.length} Members. Click a Member
          Name to choose it. Search fields can be used together.
        </p>
      </div>
    </Window>
  )
}

// ---- shared window frame ----------------------------------------------------

function Window({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', onKey)

    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div style={backdropStyle} role="dialog" aria-modal="true" aria-label={title}>
      <div style={panelStyle}>
        <div style={headerStyle}>
          <h3 style={titleStyle}>{title}</h3>
          <button type="button" style={closeButtonStyle} onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

const backdropStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 1000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'rgba(16, 36, 43, 0.55)',
  padding: '24px',
}

const panelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  width: 'min(1000px, 100%)',
  height: 'min(86vh, 760px)',
  background: '#FFFFFF',
  border: '1px solid #B8D3C2',
  borderRadius: '10px',
  overflow: 'hidden',
}

const headerStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '12px 18px',
  background: '#226C50',
  color: '#FFFFFF',
}

const titleStyle: CSSProperties = {
  margin: 0,
  fontSize: '18px',
}

const closeButtonStyle: CSSProperties = {
  padding: '6px 16px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #FFFFFF',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '14px',
  fontWeight: 600,
  cursor: 'pointer',
}

const tableAreaStyle: CSSProperties = {
  flex: 1,
  overflow: 'auto',
}

const tableStyle: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '14px',
}

const thStyle: CSSProperties = {
  position: 'sticky',
  top: 0,
  padding: '10px 14px',
  background: '#EAF1ED',
  borderBottom: '1px solid #B8D3C2',
  textAlign: 'left',
  fontWeight: 700,
}

const tdStyle: CSSProperties = {
  padding: '9px 14px',
  borderBottom: '1px solid #E3E8E5',
}

const usedRowStyle: CSSProperties = {
  background: '#F1F3F2',
  color: '#8A968F',
}

const nameButtonStyle: CSSProperties = {
  padding: 0,
  background: 'none',
  border: 'none',
  color: '#1B5E8A',
  fontFamily: 'inherit',
  fontSize: '14px',
  fontWeight: 600,
  textAlign: 'left',
  textDecoration: 'underline',
  cursor: 'pointer',
}

const emptyStyle: CSSProperties = {
  padding: '24px',
  color: '#64756D',
}

const searchAreaStyle: CSSProperties = {
  padding: '12px 18px 14px',
  background: '#F7FAF8',
  borderTop: '1px solid #B8D3C2',
}

const searchGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
  gap: '12px 16px',
}

const searchLabelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
  fontSize: '13px',
  fontWeight: 700,
}

const searchInputStyle: CSSProperties = {
  padding: '9px 10px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #AAB9B0',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '14px',
}

const noteStyle: CSSProperties = {
  margin: '8px 0 0',
  fontSize: '12px',
  color: '#64756D',
}
