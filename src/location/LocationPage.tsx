import { useState } from 'react'

export default function LocationPage() {
  const [message, setMessage] = useState('')

  const modules = [
    {
      name: 'General Entry',
      description: 'Project entries and other general records.',
    },
    {
      name: 'Structure Entry',
      description: 'Structures, participants and technical measurements.',
    },
    {
      name: 'Financial Entry',
      description: 'Labour, vendor payments and contributions.',
    },
    {
      name: 'Weather Entry',
      description: 'Rainfall and well readings.',
    },
    {
      name: 'Reports',
      description: 'View and export location reports.',
    },
  ]

  return (
    <main style={{
      minHeight: '100vh',
      background: '#F5F7F4',
      color: '#173A32',
      fontFamily: 'Arial, sans-serif',
    }}>
      <header style={{
        background: '#173A32',
        color: '#FFFFFF',
        padding: '24px',
      }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          <h1 style={{ margin: '0 0 8px' }}>SPS MIS</h1>
          <p style={{ margin: 0 }}>
            Integrated Management Information System
          </p>
        </div>
      </header>

      <div style={{
        maxWidth: '1100px',
        margin: '0 auto',
        padding: '32px 24px',
      }}>
        <p style={{ color: '#52665C' }}>
          Location workspace / Overview
        </p>

        <h2 style={{ fontSize: '30px', marginBottom: '12px' }}>
          Sample Cluster
        </h2>

        <p style={{ lineHeight: 1.6 }}>
          Work with program records for your selected SPS location.
        </p>

        <div style={{
          background: '#E8F2EB',
          border: '1px solid #B8D3C2',
          borderRadius: '10px',
          padding: '16px',
          margin: '24px 0',
          lineHeight: 1.5,
        }}>
          <strong>Development preview</strong>
          <br />
          This is a sample location. Real accounts, location restrictions
          and data saving are not connected yet.
        </div>

        <section aria-labelledby="program-heading">
          <h2 id="program-heading">Programs</h2>

          <div style={{
            background: '#FFFFFF',
            border: '1px solid #DFE6DF',
            borderRadius: '12px',
            padding: '24px',
          }}>
            <h3 style={{ marginTop: 0 }}>Watershed</h3>
            <p style={{ color: '#52665C', lineHeight: 1.6 }}>
              The first SPS program being developed.
              Its entry modules are shown below.
            </p>
            <p style={{ marginBottom: 0, fontSize: '13px' }}>
              Other programs will appear here as they are developed
              and assigned to this location.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="modules-heading"
          style={{ marginTop: '32px' }}
        >
          <h2 id="modules-heading">Watershed workspace</h2>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '16px',
          }}>
            {modules.map((module) => (
              <button
                key={module.name}
                type="button"
                onClick={() => setMessage(
                  `${module.name} selected. Its record list will be connected next.`
                )}
                style={{
                  width: '100%',
                  padding: '24px',
                  background: '#FFFFFF',
                  color: '#173A32',
                  border: '1px solid #DFE6DF',
                  borderRadius: '12px',
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  lineHeight: 1.5,
                }}
              >
                <strong style={{ fontSize: '18px' }}>
                  {module.name}
                </strong>

                <span style={{
                  display: 'block',
                  marginTop: '12px',
                  color: '#52665C',
                  fontSize: '14px',
                }}>
                  {module.description}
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