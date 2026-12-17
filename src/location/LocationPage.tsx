import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import VillageMasterPage from '../masters/village/VillageMasterPage'
import PanchayatMasterPage from '../masters/panchayat/PanchayatMasterPage'
import HouseholdMasterPage from '../masters/household/HouseholdMasterPage'
import LandRecordMasterPage from '../programs/watershed/masters/LandRecordMasterPage'
import EstimatesWorkspace from '../programs/watershed/estimates/pages/EstimatesWorkspace'

type Location = {
  id: string
  spsCode: string
  name: string
}

const modules = [
  'General Entry',
  'Estimation',
  'Structure Entry',
  'Financial Entry',
  'Weather Entry',
  'Reports',
]

export default function LocationPage() {
  const [locations, setLocations] = useState<Location[]>([])
  const [locationId, setLocationId] = useState('')
  const [tab, setTab] = useState<'programs' | 'masters'>('programs')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showEstimation, setShowEstimation] = useState(false)
  const [activeMaster, setActiveMaster] = useState<
  'village' | 'panchayat' | 'household' | 'land-record' | null
  >(null)

  const selectedLocation = locations.find(
    (location) => location.id === locationId
  )

  useEffect(() => {
    const controller = new AbortController()

    async function loadLocations() {
      try {
        const response = await fetch('/api/locations', {
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error('Unable to load Locations. Check the backend.')
        }

        const data: Location[] = await response.json()

        if (!controller.signal.aborted) {
          setLocations(data)
        }
      } catch (error) {
        if (controller.signal.aborted) return

        setError(
          error instanceof Error
            ? error.message
            : 'Unable to load Locations.'
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadLocations()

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
        <div style={{ maxWidth: '1600px', margin: '0 auto' }}>
          <h1 style={{ margin: '0 0 8px' }}>SPS MIS</h1>
          <p style={{ margin: 0 }}>
            Integrated Management Information System
          </p>
        </div>
      </header>

      <div
        style={{
          maxWidth: '1600px',
          margin: '0 auto',
          padding: '32px 24px',
        }}
      >
        <p>Location workspace</p>
        <h2>Select Location</h2>

        <label htmlFor="workspace-location">Location Name</label>

        <select
          id="workspace-location"
          value={locationId}
          disabled={loading || Boolean(error)}
          onChange={(event) => {
            setLocationId(event.target.value)
            setActiveMaster(null)
            setShowEstimation(false)
            setTab('programs')
            setMessage('')
          }}
          style={{
            display: 'block',
            width: '100%',
            maxWidth: '550px',
            marginTop: '8px',
            padding: '12px',
            border: '1px solid #AAB9B0',
            borderRadius: '8px',
            background: '#FFFFFF',
            color: '#173A32',
            fontSize: '16px',
          }}
        >
          <option value="">
            {loading ? 'Loading Locations...' : 'Select a Location'}
          </option>

          {locations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.spsCode} — {location.name}
            </option>
          ))}
        </select>

        {error && <p role="alert">{error}</p>}

        {!loading && !error && locations.length === 0 && (
          <p>Add a Location through Admin View → Location Master first.</p>
        )}

        {selectedLocation && (
          <div key={selectedLocation.id}>
            <h2 style={{ marginTop: '32px' }}>
              {selectedLocation.name}
            </h2>

            <p>Location SPS Code: {selectedLocation.spsCode}</p>

            <div
              style={{
                padding: '16px',
                background: '#E8F2EB',
                border: '1px solid #B8D3C2',
                borderRadius: '10px',
                lineHeight: 1.6,
                margin: '24px 0',
              }}
            >
              Development preview: account verification and Location
              permissions will be connected through the Authority Matrix.
            </div>

            <nav
              aria-label="Location sections"
              style={{
                display: 'flex',
                gap: '12px',
                marginBottom: '24px',
              }}
            >
              <button
                type="button"
                aria-pressed={tab === 'programs'}
                onClick={() => {
                  setTab('programs')
                  setActiveMaster(null)
                  setShowEstimation(false)
                  setMessage('')
                }}
                style={cardStyle}
              >
                Programs
              </button>

              <button
                type="button"
                aria-pressed={tab === 'masters'}
                onClick={() => {
                  setTab('masters')
                  setActiveMaster(null)
                  setMessage('')
                }}
                style={cardStyle}
              >
                Masters
              </button>
            </nav>

            {tab === 'programs' && (
              <section aria-labelledby="watershed-heading">
                <h2 id="watershed-heading">Watershed workspace</h2>
                <p>Watershed is the first SPS program being developed.</p>

                {showEstimation ? (
                  <EstimatesWorkspace
                    key={selectedLocation.id}
                    locationId={selectedLocation.id}
                    locationName={selectedLocation.name}
                    locationSpsCode={selectedLocation.spsCode}
                    onClose={() => setShowEstimation(false)}
                  />
                ) : (
                  <div style={gridStyle}>
                    {modules.map((name) => (
                      <button
                        key={name}
                        type="button"
                        style={cardStyle}
                        onClick={() => {
                          if (name === 'Estimation') {
                            setMessage('')
                            setShowEstimation(true)
                          } else {
                            setMessage(
                              `${name}: its record list will be connected next.`
                            )
                          }
                        }}
                      >
                        <strong>{name}</strong>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {tab === 'masters' && (
              <section aria-labelledby="location-masters-heading">
                <h2 id="location-masters-heading">Location masters</h2>

                <p>
                  Manage Panchayats, villages, households and land records
                  belonging to {selectedLocation.name}.
                </p>

                <div style={gridStyle}>
                  <button
                    type="button"
                    style={cardStyle}
                    aria-pressed={activeMaster === 'panchayat'}
                    onClick={() => setActiveMaster('panchayat')}
                  >
                    <strong>Panchayat Master →</strong>
                  </button>

                  <button
                    type="button"
                    style={cardStyle}
                    aria-pressed={activeMaster === 'village'}
                    onClick={() => setActiveMaster('village')}
                  >
                    <strong>Village Master →</strong>
                  </button>

                  <button
                    type="button"
                    style={cardStyle}
                    aria-pressed={activeMaster === 'household'}
                    onClick={() => setActiveMaster('household')}
                  >
                    <strong>Household & Member Master →</strong>
                  </button>

                  <button
                    type="button"
                    style={cardStyle}
                    aria-pressed={activeMaster === 'land-record'}
                    onClick={() => setActiveMaster('land-record')}
                  >
                    <strong>Land Record Master →</strong>
                  </button>
                </div>

                {activeMaster === 'household' && (
                  <div style={{ marginTop: '24px' }}>
                    <HouseholdMasterPage
                      key={selectedLocation.id}
                      locationId={selectedLocation.id}
                      locationName={selectedLocation.name}
                      locationSpsCode={selectedLocation.spsCode}
                    />
                  </div>
                )}

                {activeMaster === 'panchayat' && (
                  <div style={{ marginTop: '24px' }}>
                    <PanchayatMasterPage
                      key={selectedLocation.id}
                      locationId={selectedLocation.id}
                      locationName={selectedLocation.name}
                      locationSpsCode={selectedLocation.spsCode}
                    />
                  </div>
                )}

                {activeMaster === 'village' && (
                  <div style={{ marginTop: '24px' }}>
                    <VillageMasterPage
                      key={selectedLocation.id}
                      locationId={selectedLocation.id}
                      locationName={selectedLocation.name}
                      locationSpsCode={selectedLocation.spsCode}
                    />
                  </div>
                )}

                {activeMaster === 'land-record' && (
                  <div style={{ marginTop: '24px' }}>
                    <LandRecordMasterPage
                      key={selectedLocation.id}
                      locationId={selectedLocation.id}
                      locationName={selectedLocation.name}
                      locationSpsCode={selectedLocation.spsCode}
                    />
                  </div>
                )}
              </section>
            )}

            <p role="status" style={{ marginTop: '24px' }}>
              {message}
            </p>
          </div>
        )}
      </div>
    </main>
  )
}

const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: '16px',
}

const cardStyle: CSSProperties = {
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
