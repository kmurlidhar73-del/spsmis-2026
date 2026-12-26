import type { CSSProperties, ReactNode } from 'react'

// Shared page header for the Watershed working screens: one slim line that
// tells where you are (trail), then a green title bar naming the page.
// Used by Payment Entry, Community Contribution, Purchase Entry, ...

const GREEN = '#226C50'

export default function PageHeader({
  trail,
  title,
  locationName,
  onBack,
  right,
}: {
  // Path to this page, last item is the page you are on.
  trail: string[]
  // Text of the green bar (the name of the page).
  title: string
  locationName?: string
  // Shows ← Back as the first button at the right end of the green bar.
  onBack?: () => void
  // Extra buttons at the right end of the green bar, after Back.
  right?: ReactNode
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={trailRowStyle}>
        <nav aria-label="You are here" style={trailStyle}>
          {trail.map((item, index) => {
            const last = index === trail.length - 1

            return (
              <span key={`${item}-${index}`}>
                {index > 0 && <span style={{ margin: '0 6px' }}>›</span>}
                <span style={last ? trailLastStyle : undefined}>{item}</span>
              </span>
            )
          })}
        </nav>
        <span style={{ flexGrow: 1 }} />
        {locationName && <span style={locationStyle}>{locationName}</span>}
      </div>
      <div style={barStyle}>
        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600 }}>{title}</h3>
        {(onBack || right) && (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {onBack && (
              <button type="button" style={barButtonStyle} onClick={onBack}>
                ← Back
              </button>
            )}
            {right}
          </div>
        )}
      </div>
    </div>
  )
}

const trailRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  flexWrap: 'wrap',
}

const barButtonStyle: CSSProperties = {
  padding: '5px 14px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #FFFFFF',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '13px',
  fontWeight: 600,
  cursor: 'pointer',
}

const trailStyle: CSSProperties = {
  fontSize: '13px',
  color: '#52665C',
}

const trailLastStyle: CSSProperties = {
  color: GREEN,
  fontWeight: 700,
}

const locationStyle: CSSProperties = {
  fontSize: '12px',
  color: '#52665C',
}

const barStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
  padding: '8px 14px',
  background: GREEN,
  color: '#FFFFFF',
  borderRadius: '8px',
}
