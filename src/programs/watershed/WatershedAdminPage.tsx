import { useState } from 'react'
import type { CSSProperties } from 'react'
import StructureCategoryMasterPage from './masters/StructureCategoryMasterPage'
import StructureMasterPage from './masters/StructureMasterPage'

export default function WatershedAdminPage() {
  const [activeMaster, setActiveMaster] =
    useState<'category' | 'structure' | null>(null)

  return (
    <main
      style={{
        minHeight: '100vh',
        padding: '32px 24px',
        boxSizing: 'border-box',
        background: '#F5F7F4',
        color: '#173A32',
        fontFamily: 'Arial, sans-serif',
        lineHeight: 1.5,
      }}
    >
      <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
        <p>SPS MIS / Admin / Watershed</p>
        <h1>Watershed Administration</h1>

        <p>
          Manage shared Watershed settings and masters used across
          SPS Locations.
        </p>

        <h2>Masters</h2>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '16px',
          }}
        >
          <button
            type="button"
            aria-pressed={activeMaster === 'category'}
            onClick={() => setActiveMaster('category')}
            style={buttonStyle}
          >
            <strong>Structure Category Master →</strong>
          </button>

          <button
            type="button"
            aria-pressed={activeMaster === 'structure'}
            onClick={() => setActiveMaster('structure')}
            style={buttonStyle}
          >
            <strong>Structure Master →</strong>
          </button>
        </div>

        {activeMaster !== null && (
          <div style={{ marginTop: '24px' }}>
            <button
              type="button"
              onClick={() => setActiveMaster(null)}
              style={buttonStyle}
            >
              Close Master
            </button>
          </div>
        )}

        {activeMaster === 'category' && (
          <div style={{ marginTop: '24px' }}>
            <StructureCategoryMasterPage />
          </div>
        )}

        {activeMaster === 'structure' && (
          <div style={{ marginTop: '24px' }}>
            <StructureMasterPage />
          </div>
        )}
      </div>
    </main>
  )
}

const buttonStyle: CSSProperties = {
  padding: '20px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #B8D3C2',
  borderRadius: '10px',
  textAlign: 'left',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '16px',
}