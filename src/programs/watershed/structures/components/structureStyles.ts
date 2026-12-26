import type { CSSProperties } from 'react'

// Look of the Structure Entry screens: green cards, grey = filled by itself.

export const GREEN = '#226C50'
export const GREEN_DARK = '#173A32'
export const GREEN_SOFT = '#E8F2EB'
export const GREY_FILL = '#EEF1EF'
export const GREY_LINE = '#D5DCD8'
export const MUTED = '#64756D'

export const pageStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
}

export const headerStyle: CSSProperties = {
  padding: '12px 16px',
  background: `linear-gradient(135deg, ${GREEN_SOFT}, #FFFFFF)`,
  border: `1px solid ${GREEN}`,
  borderRadius: '12px',
}

export const headerTopStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '10px',
  marginBottom: '8px',
}

export const headerGridStyle: CSSProperties = {
  display: 'grid',
  // One row only: Name of work, Village, Admin Sanction, Project, Structure ID.
  gridTemplateColumns: '1.5fr 1fr 2fr 0.9fr 0.9fr',
  gap: '10px 14px',
}

export const buttonStyle: CSSProperties = {
  padding: '9px 16px',
  background: '#FFFFFF',
  color: GREEN_DARK,
  border: `1px solid ${GREEN}`,
  borderRadius: '8px',
  fontFamily: 'inherit',
  fontSize: '14px',
  fontWeight: 600,
  cursor: 'pointer',
}

export const primaryButtonStyle: CSSProperties = {
  ...buttonStyle,
  background: GREEN,
  color: '#FFFFFF',
}

export const disabledButtonStyle: CSSProperties = {
  ...buttonStyle,
  background: GREY_FILL,
  color: '#8A968F',
  borderColor: '#C3CCC7',
  cursor: 'not-allowed',
}

export const tabRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px',
}

export const tabStyle: CSSProperties = { ...buttonStyle }

export const tabActiveStyle: CSSProperties = {
  ...buttonStyle,
  background: GREEN,
  color: '#FFFFFF',
}

export const cardStyle: CSSProperties = {
  padding: '16px 18px',
  background: '#FFFFFF',
  border: '1px solid #B8C4BE',
  borderRadius: '12px',
  boxShadow: '0 1px 3px rgba(23, 58, 50, 0.08)',
}

export const cardGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
  gap: '14px',
}

export const bigNumberStyle: CSSProperties = {
  margin: '4px 0',
  fontSize: '26px',
  fontWeight: 700,
  color: GREEN_DARK,
}

export const smallLabelStyle: CSSProperties = {
  fontSize: '12px',
  fontWeight: 700,
  color: MUTED,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
}

export const chipStyle: CSSProperties = {
  display: 'inline-block',
  padding: '3px 10px',
  background: GREEN,
  color: '#FFFFFF',
  borderRadius: '999px',
  fontSize: '12px',
  fontWeight: 700,
}

export const chipSoftStyle: CSSProperties = {
  ...chipStyle,
  background: '#FFF1C9',
  color: '#6B4A00',
  border: '1px solid #E8C766',
}

export const greyBoxStyle: CSSProperties = {
  padding: '9px 10px',
  background: GREY_FILL,
  color: GREEN_DARK,
  border: `1px solid ${GREY_LINE}`,
  borderRadius: '6px',
  fontSize: '15px',
  minHeight: '20px',
  textAlign: 'right',
}

export const inputBoxStyle: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '9px 10px',
  background: '#FFFFFF',
  color: GREEN_DARK,
  border: '1px solid #AAB9B0',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '15px',
  textAlign: 'right',
}

export const tableStyle: CSSProperties = {
  width: '100%',
  borderCollapse: 'separate',
  borderSpacing: '0 8px',
}

export const thStyle: CSSProperties = {
  padding: '4px 8px',
  textAlign: 'left',
  fontSize: '12px',
  fontWeight: 700,
  color: MUTED,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
}

export const tdLabelStyle: CSSProperties = {
  padding: '4px 8px',
  fontSize: '14px',
  fontWeight: 600,
  verticalAlign: 'middle',
}

export const tdBoxStyle: CSSProperties = {
  padding: '0 6px',
  minWidth: '150px',
  verticalAlign: 'middle',
}

export const noteStyle: CSSProperties = {
  margin: '0',
  padding: '10px 14px',
  background: '#FFF8E1',
  border: '1px solid #E8D48A',
  borderRadius: '8px',
  fontSize: '14px',
}

export const errorBoxStyle: CSSProperties = {
  padding: '12px 14px',
  background: '#FDECEA',
  border: '1px solid #E5A5A0',
  borderRadius: '8px',
  color: '#8A1C14',
}

export const okTextStyle: CSSProperties = { color: GREEN, fontWeight: 600 }
export const errTextStyle: CSSProperties = { color: '#8A1C14', fontWeight: 600 }

// A progress bar: `percent` 0..100.
export function barTrackStyle(): CSSProperties {
  return {
    height: '10px',
    background: GREY_FILL,
    borderRadius: '999px',
    overflow: 'hidden',
    border: `1px solid ${GREY_LINE}`,
  }
}

export function barFillStyle(percent: number): CSSProperties {
  return {
    width: `${Math.max(0, Math.min(100, percent))}%`,
    height: '100%',
    background: GREEN,
  }
}
