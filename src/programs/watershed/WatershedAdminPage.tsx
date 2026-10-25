import { useState } from 'react'
import StructureCategoryMasterPage from './masters/StructureCategoryMasterPage'

export default function WatershedAdminPage() {
  const [showCategories, setShowCategories] = useState(false)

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

        <button
          type="button"
          aria-expanded={showCategories}
          onClick={() => setShowCategories((current) => !current)}
          style={{
            padding: '20px',
            background: '#FFFFFF',
            color: '#173A32',
            border: '1px solid #B8D3C2',
            borderRadius: '10px',
            textAlign: 'left',
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontSize: '16px',
          }}
        >
          <strong>
            {showCategories
              ? 'Close Structure Category Master'
              : 'Open Structure Category Master →'}
          </strong>
        </button>

        {showCategories && (
          <div style={{ marginTop: '24px' }}>
            <StructureCategoryMasterPage />
          </div>
        )}
      </div>
    </main>
  )
}