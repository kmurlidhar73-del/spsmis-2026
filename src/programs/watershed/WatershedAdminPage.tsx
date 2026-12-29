
import { useState } from 'react'
import type { CSSProperties } from 'react'
import StructureCategoryMasterPage from './masters/StructureCategoryMasterPage'
import StructureMasterPage from './masters/StructureMasterPage'
import SorEntryMasterPage from './masters/SorEntryMasterPage'
import SorTaskMasterPage from './masters/SorTaskMasterPage'
import WellMasterPage from './masters/WellMasterPage'
import RainGaugeMasterPage from './masters/RainGaugeMasterPage'
import ProjectEntryPage from './projects/ProjectEntryPage'


type ActiveMaster =
  | 'category'
  | 'structure'
  | 'sor-entry'
  | 'sor-task'
  | 'well'
  | 'rain-gauge'
  | 'project'
  | null

export default function WatershedAdminPage() {
  const [activeMaster, setActiveMaster] = useState<ActiveMaster>(null)

  const closeSections = () => {
    setActiveMaster(null)
  }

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
      <div style={{ maxWidth: '1500px', margin: '0 auto' }}>
        <p>SPS MIS / Admin / Watershed</p>
        <h1>Watershed Administration</h1>

        <p>
          Manage shared Watershed settings, masters and projects
          used across SPS Locations.
        </p>

        <h2>Masters</h2>

        <div style={buttonContainerStyle}>
          <button
            type="button"
            onClick={() => {
              closeSections()
              setActiveMaster('category')
            }}
            style={buttonStyle}
          >
            <strong>Structure Category Master →</strong>
          </button>

          <button
            type="button"
            onClick={() => {
              closeSections()
              setActiveMaster('structure')
            }}
            style={buttonStyle}
          >
            <strong>Structure Master →</strong>
          </button>

          <button
            type="button"
            onClick={() => {
              closeSections()
              setActiveMaster('sor-entry')
            }}
            style={buttonStyle}
          >
            <strong>SOR Entry Master →</strong>
          </button>

          <button
            type="button"
            onClick={() => {
              closeSections()
              setActiveMaster('sor-task')
            }}
            style={buttonStyle}
          >
            <strong>SOR Task Master →</strong>
          </button>

          <button
            type="button"
            onClick={() => {
              closeSections()
              setActiveMaster('well')
            }}
            style={buttonStyle}
          >
            <strong>Well Master →</strong>
          </button>

          <button
            type="button"
            onClick={() => {
              closeSections()
              setActiveMaster('rain-gauge')
            }}
            style={buttonStyle}
          >
            <strong>Rain Gauge Master →</strong>
          </button>
        </div>

        <h2 style={{ marginTop: '32px' }}>General Entry</h2>

        <button
          type="button"
          onClick={() => {
            closeSections()
            setActiveMaster('project')
          }}
          style={buttonStyle}
        >
          <strong>Project Entry →</strong>
        </button>

        {activeMaster !== null && (
          <div style={{ marginTop: '24px' }}>
            <button onClick={closeSections} style={buttonStyle}>
              ← Back to Watershed
            </button>

            {activeMaster === 'category' && <StructureCategoryMasterPage />}
            {activeMaster === 'structure' && <StructureMasterPage />}
            {activeMaster === 'sor-entry' && <SorEntryMasterPage />}
            {activeMaster === 'sor-task' && <SorTaskMasterPage />}
            {activeMaster === 'well' && <WellMasterPage />}
            {activeMaster === 'rain-gauge' && <RainGaugeMasterPage />}
            {activeMaster === 'project' && <ProjectEntryPage />}
          </div>
        )}

      </div>
    </main>
  )
}

const buttonContainerStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '16px',
}

const buttonStyle: CSSProperties = {
  padding: '16px 20px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #B8D3C2',
  borderRadius: '10px',
  textAlign: 'left',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '15px',
}