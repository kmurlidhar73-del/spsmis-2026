import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

// =====================================================================
// Sub-tabs of the Input Sheet.
//
// One sub-tab for each table behind the estimate:
//   Basic Information  -> common table (watershed_estimates)
//   Technical Details  -> the structure's own table
//   Participants       -> estimate_participants
//   Level Book         -> estimate_level_rows (only some structures)
//
// Only the open sub-tab is shown, but every sub-tab stays mounted (just
// hidden), so nothing typed is lost when staff move between them. All
// sub-tabs share the one draft kept by the estimate page and are saved
// together by the single Save button of the page; this frame has no Save
// button of its own.
// =====================================================================

export type SubTab = {
  key: string
  label: string
  // Number of things still to fill in this sub-tab (0 when complete).
  toFill: number
  content: ReactNode
  // A sub-tab that the structure does not need is left out completely.
  hidden?: boolean
}

type Props = {
  tabs: SubTab[]
}

export default function InputSubTabs({ tabs }: Props) {
  const shown = tabs.filter((tab) => !tab.hidden)
  const [openKey, setOpenKey] = useState(shown[0]?.key ?? '')
  const activeKey = shown.some((tab) => tab.key === openKey)
    ? openKey
    : (shown[0]?.key ?? '')

  return (
    <div>
      <nav aria-label="Input Sheet sections" style={rowStyle}>
        {shown.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={activeKey === tab.key}
            style={activeKey === tab.key ? activeStyle : subTabStyle}
            onClick={() => setOpenKey(tab.key)}
          >
            {tab.label}
            {tab.toFill > 0 ? (
              <span
                style={activeKey === tab.key ? activeCountStyle : countStyle}
                title={`${tab.toFill} still to fill`}
              >
                {tab.toFill}
              </span>
            ) : (
              <span
                style={activeKey === tab.key ? activeDoneStyle : doneStyle}
                title="Complete"
              >
                ✓
              </span>
            )}
          </button>
        ))}
      </nav>

      {tabs.map((tab) => (
        <div key={tab.key} hidden={tab.hidden || tab.key !== activeKey}>
          {tab.content}
        </div>
      ))}
    </div>
  )
}

const rowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '6px',
  margin: '0 0 14px',
  paddingBottom: '10px',
  borderBottom: '2px solid #D5DCD8',
}

const subTabStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
  padding: '8px 14px',
  background: '#F3F6F4',
  color: '#173A32',
  border: '1px solid #AAB9B0',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '14px',
  fontWeight: 600,
  cursor: 'pointer',
}

const activeStyle: CSSProperties = {
  ...subTabStyle,
  background: '#173A32',
  borderColor: '#173A32',
  color: '#FFFFFF',
}

const countStyle: CSSProperties = {
  minWidth: '20px',
  padding: '1px 6px',
  background: '#F6C453',
  color: '#4A3300',
  borderRadius: '10px',
  fontSize: '12px',
  fontWeight: 700,
  textAlign: 'center',
}

const activeCountStyle: CSSProperties = {
  ...countStyle,
  background: '#F6C453',
}

const doneStyle: CSSProperties = {
  color: '#2E8B57',
  fontWeight: 700,
}

const activeDoneStyle: CSSProperties = {
  ...doneStyle,
  color: '#9BE3BB',
}
