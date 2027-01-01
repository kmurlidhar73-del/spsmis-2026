
import { useEffect, useState } from 'react'

// The Program cards come from the Program Master (programs table).
type ProgramCard = {
  id: string
  code: string
  name: string
  status: string
}

const masters = [
  'State Master',
  'District Master',
  'Sub-District Master',
  'Block Master',
  'Federation Master',
  'Location Master',
  'Bank Master',
  'Program Master',
  'Funder Master',
  'Staff Master',
  'Vendor Master',
  'Material Master',
]

type AdminPageProps = {
  onOpenStateMaster: () => void
  onOpenDistrictMaster: () => void
  onOpenBlockMaster: () => void
  onOpenSubDistrictMaster: () => void
  onOpenFederationMaster: () => void
  onOpenLocationMaster: () => void
  onOpenBankMaster: () => void
  onOpenFunderMaster: () => void
  onOpenProgramMaster: () => void
  onOpenWatershed: () => void
  onOpenStaffMaster?: () => void
  onOpenVendorMaster: () => void
  onOpenMaterialMaster: () => void
}

export default function AdminPage({
  onOpenStateMaster,
  onOpenDistrictMaster,
  onOpenBlockMaster,
  onOpenSubDistrictMaster,
  onOpenFederationMaster,
  onOpenLocationMaster,
  onOpenBankMaster,
  onOpenFunderMaster,
  onOpenProgramMaster,
  onOpenWatershed,
  onOpenStaffMaster,
  onOpenVendorMaster,
  onOpenMaterialMaster,
}: AdminPageProps) {
  const [message, setMessage] = useState('')
  const [programs, setPrograms] = useState<ProgramCard[]>([])
  const [programsState, setProgramsState] = useState<
    'loading' | 'ready' | 'failed'
  >('loading')

  useEffect(() => {
    const controller = new AbortController()

    async function loadPrograms() {
      try {
        const response = await fetch('/api/programs', {
          signal: controller.signal,
        })

        if (!response.ok) throw new Error('failed')

        const data: ProgramCard[] = await response.json()

        if (!controller.signal.aborted) {
          setPrograms(data)
          setProgramsState('ready')
        }
      } catch {
        if (!controller.signal.aborted) setProgramsState('failed')
      }
    }

    void loadPrograms()
    return () => controller.abort()
  }, [])

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#F5F7F4',
        color: '#173A32',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <header
        style={{
          background: '#173A32',
          color: '#FFFFFF',
          padding: '24px',
        }}
      >
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          <h1 style={{ margin: '0 0 8px' }}>SPS MIS</h1>
          <p style={{ margin: 0 }}>
            Integrated Management Information System
          </p>
        </div>
      </header>

      <div
        style={{
          maxWidth: '1100px',
          margin: '0 auto',
          padding: '32px 24px',
        }}
      >
        <p style={{ color: '#52665C' }}>
          Administration / Overview
        </p>

        <h2 style={{ fontSize: '30px', marginBottom: '12px' }}>
          Admin overview
        </h2>

        <p style={{ lineHeight: 1.6 }}>
          Manage SPS programs and maintain shared master records
          across locations and village clusters.
        </p>

        <div
          style={{
            background: '#E8F2EB',
            border: '1px solid #B8D3C2',
            borderRadius: '10px',
            padding: '16px',
            margin: '24px 0',
            lineHeight: 1.5,
          }}
        >
          <strong>Development preview</strong>
          <br />
          Account verification and permissions are not connected yet.
          All master creation and editing will be managed at admin level.
        </div>

        <section aria-labelledby="programs-heading">
          <h2 id="programs-heading">Programs</h2>
          <p>Watershed is the first program being developed.</p>

          {programsState === 'loading' && <p>Loading Programs...</p>}

          {programsState === 'failed' && (
            <p role="alert" style={{ color: '#A12222' }}>
              Could not load the Programs. Check the backend and refresh.
            </p>
          )}

          <div style={gridStyle}>
            {programs.map((program) => (
              <button
                key={program.id}
                type="button"
                style={cardStyle}
                onClick={() => {
                  if (program.code === 'WS') {
                    onOpenWatershed()
                  } else {
                    setMessage(
                      `${program.name}: program scope to be confirmed.`
                    )
                  }
                }}
              >
                <strong style={{ fontSize: '18px' }}>
                  {program.name}
                </strong>

                <span
                  style={{
                    display: 'block',
                    marginTop: '12px',
                    fontSize: '13px',
                    color: '#52665C',
                  }}
                >
                  {program.status === 'Active'
                    ? 'Active program →'
                    : 'Future phase · Proposed program'}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="masters-heading"
          style={{ marginTop: '40px' }}
        >
          <h2 id="masters-heading">Shared masters</h2>

          <p>
            Common records used across SPS programs.
            Program-specific masters will sit within each program.
          </p>

          <div style={gridStyle}>
            {masters.map((master) => (
              <button
                key={master}
                type="button"
                style={cardStyle}
                onClick={() => {
                  if (master === 'State Master') {
                    onOpenStateMaster()
                  } else if (master === 'District Master') {
                    onOpenDistrictMaster()
                  } else if (master === 'Block Master') {
                    onOpenBlockMaster()
                  } else if (master === 'Sub-District Master') {
                    onOpenSubDistrictMaster()
                  } else if (master === 'Federation Master') {
                    onOpenFederationMaster()
                  } else if (master === 'Location Master') {
                    onOpenLocationMaster()
                  } else if (master === 'Bank Master') {
                    onOpenBankMaster()
                  } else if (master === 'Funder Master') {
                    onOpenFunderMaster()
                  } else if (master === 'Program Master') {
                    onOpenProgramMaster()
                  } else if (master === 'Staff Master') {
                    if (onOpenStaffMaster) {
                      onOpenStaffMaster()
                    } else {
                      setMessage(
                        'Staff Master screen is not connected yet.'
                      )
                    }
                  } else if (master === 'Vendor Master') {
                    onOpenVendorMaster()
                  } else if (master === 'Material Master') {
                    onOpenMaterialMaster()
                  } else {
                    setMessage(
                      `${master} selected. The master form is not connected yet.`
                    )
                  }
                }}
              >
                <strong>{master}</strong>

                <span
                  style={{
                    display: 'block',
                    marginTop: '10px',
                    fontSize: '13px',
                    color: '#52665C',
                  }}
                >
                  Admin management →
                </span>
              </button>
            ))}
          </div>
        </section>

        <p
          role="status"
          style={{
            minHeight: '48px',
            marginTop: '24px',
            lineHeight: 1.6,
            fontWeight: 'bold',
          }}
        >
          {message}
        </p>
      </div>
    </main>
  )
}

const gridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: '16px',
}

const cardStyle = {
  width: '100%',
  padding: '24px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #DFE6DF',
  borderRadius: '12px',
  textAlign: 'left' as const,
  cursor: 'pointer',
  fontFamily: 'inherit',
  lineHeight: 1.5,
}
