import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import BackBar from '../common/BackBar'
import VillageMasterPage from '../masters/village/VillageMasterPage'
import PanchayatMasterPage from '../masters/panchayat/PanchayatMasterPage'
import HouseholdMasterPage from '../masters/household/HouseholdMasterPage'
import LandRecordMasterPage from '../programs/watershed/masters/LandRecordMasterPage'
import LocationProjectsPage from '../programs/watershed/projects/LocationProjectsPage'
import ReportsPage from '../programs/watershed/reports/ReportsPage'
import StructureEntryWorkspace from '../programs/watershed/structures/pages/StructureEntryWorkspace'
import EstimatesWorkspace from '../programs/watershed/estimates/pages/EstimatesWorkspace'
import FinancialEntryWorkspace from '../programs/watershed/financial/pages/FinancialEntryWorkspace'
import WeatherWorkspace from '../programs/watershed/weather/WeatherWorkspace'

type Location = {
  id: string
  spsCode: string
  name: string
  stateName?: string
}

// A Program that runs at the selected Location (Location Master decides).
type LocationProgram = {
  id: string
  code: string
  name: string
  status: string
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
  const [showGeneralEntry, setShowGeneralEntry] = useState(false)
  const [showReports, setShowReports] = useState(false)
  const [showStructureEntry, setShowStructureEntry] = useState(false)
  const [showFinancialEntry, setShowFinancialEntry] = useState(false)
  const [showWeatherEntry, setShowWeatherEntry] = useState(false)
  // Estimate chosen in Reports for its PDF; Return goes back to Reports.
  const [printEstimateId, setPrintEstimateId] = useState('')
  const [locationPrograms, setLocationPrograms] = useState<
    LocationProgram[] | null
  >(null)
  const [programsError, setProgramsError] = useState('')
  const [openProgram, setOpenProgram] = useState('')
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

  // The Program cards of the chosen Location come from the database, so a
  // Program added in Program Master and given to this Location in Location
  // Master appears here without any code change.
  useEffect(() => {
    if (!locationId) return

    const controller = new AbortController()

    async function loadPrograms() {
      setLocationPrograms(null)
      setProgramsError('')

      try {
        const response = await fetch(
          `/api/locations/${encodeURIComponent(locationId)}/programs`,
          { signal: controller.signal }
        )

        if (!response.ok) throw new Error('failed')

        const data: LocationProgram[] = await response.json()

        if (!controller.signal.aborted) setLocationPrograms(data)
      } catch {
        if (!controller.signal.aborted) {
          setProgramsError('Unable to load the Programs of this Location.')
          setLocationPrograms([])
        }
      }
    }

    void loadPrograms()

    return () => controller.abort()
  }, [locationId])

  // True while a Watershed form (Financial Entry, Structure Entry ...) is open.
  const inWorkspace =
    tab === 'programs' &&
    openProgram === 'WS' &&
    (showFinancialEntry ||
      showWeatherEntry ||
      showStructureEntry ||
      showEstimation ||
      showReports ||
      showGeneralEntry)

  // Full-page focus: the green page bar of these forms already shows the
  // trail and the Location name, so the SPS MIS strip, Programs / Masters
  // buttons and the "Watershed workspace" row are hidden. Back is in the bar.
  const focusPage =
    tab === 'programs' &&
    ((openProgram === 'WS' &&
      (showFinancialEntry || showWeatherEntry || showStructureEntry)) ||
      (openProgram !== '' && openProgram !== 'WS' && showWeatherEntry))

  // The Program (other than Watershed) whose workspace is open.
  const otherProgram =
    openProgram !== '' && openProgram !== 'WS'
      ? (locationPrograms ?? []).find(
          (program) => program.code === openProgram
        )
      : undefined

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#F5F7F4',
        color: '#173A32',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      {!focusPage && (
      <header
        style={{
          background: '#173A32',
          color: '#FFFFFF',
          padding: inWorkspace ? '8px 24px' : '24px',
        }}
      >
        <div style={{ maxWidth: '1500px', margin: '0 auto' }}>
          <h1 style={{ margin: inWorkspace ? 0 : '0 0 8px', fontSize: inWorkspace ? '18px' : undefined }}>SPS MIS</h1>
          {!inWorkspace && (
            <p style={{ margin: 0 }}>
              Integrated Management Information System
            </p>
          )}
        </div>
      </header>
      )}

      <div
        style={{
          maxWidth: '1500px',
          margin: '0 auto',
          padding: focusPage ? '10px 24px' : inWorkspace ? '12px 24px' : '32px 24px',
        }}
      >
        {!inWorkspace && <p>Location workspace</p>}
        {!inWorkspace && <h2>Select Location</h2>}

        {!inWorkspace && <label htmlFor="workspace-location">Location Name</label>}

        <select
          id="workspace-location"
          hidden={inWorkspace}
          value={locationId}
          disabled={loading || Boolean(error)}
          onChange={(event) => {
            setLocationId(event.target.value)
            setActiveMaster(null)
            setShowEstimation(false)
            setShowStructureEntry(false)
            setShowFinancialEntry(false)
            setOpenProgram('')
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
            {/* Inside a workspace the page header is kept short, so the
                form being used starts near the top of the screen. */}
            {!inWorkspace && (
              <>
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

              </>
            )}

            {!focusPage && (
            <nav
              aria-label="Location sections"
              style={{
                display: 'flex',
                gap: '12px',
                marginTop: inWorkspace ? '10px' : undefined,
                marginBottom: inWorkspace ? '10px' : '24px',
              }}
            >
              <button
                type="button"
                aria-pressed={tab === 'programs'}
                onClick={() => {
                  setTab('programs')
                  setActiveMaster(null)
                  setShowEstimation(false)
            setShowStructureEntry(false)
            setShowFinancialEntry(false)
                  setShowWeatherEntry(false)
                  setShowGeneralEntry(false)
                  setOpenProgram('')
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
            )}

            {tab === 'programs' && openProgram === '' && (
              <section aria-labelledby="location-programs-heading">
                <h2 id="location-programs-heading">Programs</h2>
                <p>Programs running at {selectedLocation.name}.</p>

                {locationPrograms === null && <p>Loading Programs...</p>}

                {programsError && <p role="alert">{programsError}</p>}

                {locationPrograms !== null &&
                  !programsError &&
                  locationPrograms.length === 0 && (
                    <p>
                      No Program is linked to this Location yet. Add one in
                      Admin View → Location Master.
                    </p>
                  )}

                <div style={gridStyle}>
                  {(locationPrograms ?? []).map((program) => (
                    <button
                      key={program.id}
                      type="button"
                      style={cardStyle}
                      onClick={() => {
                        if (program.code === 'WS') {
                          setMessage('')
                          setOpenProgram('WS')
                        } else if (program.status === 'Active') {
                          // Any other Active program opens its own workspace
                          // (for now only Weather Entry is in it).
                          setMessage('')
                          setShowWeatherEntry(false)
                          setOpenProgram(program.code)
                        } else {
                          setMessage(
                            `${program.name}: program scope to be confirmed.`
                          )
                        }
                      }}
                    >
                      <strong>{program.name}</strong>

                      <span
                        style={{
                          display: 'block',
                          marginTop: '10px',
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
            )}

            {tab === 'programs' && openProgram === 'WS' && (
              <section aria-labelledby="watershed-heading">
                {!focusPage && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    marginBottom: '10px',
                  }}
                >
                <button
                  type="button"
                  style={{ ...cardStyle, padding: '8px 14px' }}
                  onClick={() => {
                    setOpenProgram('')
                    setShowEstimation(false)
            setShowStructureEntry(false)
                    setShowFinancialEntry(false)
                    setShowWeatherEntry(false)
                    setShowGeneralEntry(false)
                    setShowReports(false)
                    setPrintEstimateId('')
                    setMessage('')
                  }}
                >
                  ← Programs
                </button>

                                <h2 id="watershed-heading" style={{ margin: 0, fontSize: '20px' }}>
                  Watershed workspace
                </h2>
                <span style={{ flexGrow: 1 }} />
                <span style={{ fontSize: '13px', color: '#52665C' }}>
                  {selectedLocation.name} · {selectedLocation.spsCode}
                </span>
                </div>
                )}

                {showWeatherEntry ? (
                  <WeatherWorkspace
                    key={selectedLocation.id}
                    locationId={selectedLocation.id}
                    locationName={selectedLocation.name}
                    onClose={() => setShowWeatherEntry(false)}
                  />
                ) : showFinancialEntry ? (
                  <FinancialEntryWorkspace
                    key={selectedLocation.id}
                    locationId={selectedLocation.id}
                    locationName={selectedLocation.name}
                    onClose={() => setShowFinancialEntry(false)}
                  />
                ) : showStructureEntry ? (
                  <StructureEntryWorkspace
                    key={selectedLocation.id}
                    locationId={selectedLocation.id}
                    locationName={selectedLocation.name}
                    locationSpsCode={selectedLocation.spsCode}
                    onClose={() => setShowStructureEntry(false)}
                  />
                ) : showEstimation ? (
                  <EstimatesWorkspace
                    key={selectedLocation.id}
                    locationId={selectedLocation.id}
                    locationName={selectedLocation.name}
                    locationSpsCode={selectedLocation.spsCode}
                    openEstimateId={printEstimateId || undefined}
                    autoPrint={printEstimateId !== ''}
                    onClose={() => {
                      setShowEstimation(false)
            setShowStructureEntry(false)

                      if (printEstimateId) {
                        setPrintEstimateId('')
                        setShowReports(true)
                      }
                    }}
                  />
                ) : showReports ? (
                  <div>
                    <button
                      type="button"
                      style={cardStyle}
                      onClick={() => setShowReports(false)}
                    >
                      ← Back
                    </button>
                    <h3>Reports</h3>
                    <ReportsPage
                      key={selectedLocation.id}
                      locationId={selectedLocation.id}
                      locationName={selectedLocation.name}
                      onPrintEstimate={(id) => {
                        setPrintEstimateId(id)
                        setShowReports(false)
                        setShowEstimation(true)
                      }}
                    />
                  </div>
                ) : showGeneralEntry ? (
                  <div>
                    <button
                      type="button"
                      style={cardStyle}
                      onClick={() => setShowGeneralEntry(false)}
                    >
                      ← Back
                    </button>
                    <h3>General Entry</h3>
                    <LocationProjectsPage
                      key={selectedLocation.id}
                      locationId={selectedLocation.id}
                      locationName={selectedLocation.name}
                    />
                  </div>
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
                          } else if (name === 'Structure Entry') {
                            setMessage('')
                            setShowStructureEntry(true)
                          } else if (name === 'Financial Entry') {
                            setMessage('')
                            setShowFinancialEntry(true)
                          } else if (name === 'Weather Entry') {
                            setMessage('')
                            setShowWeatherEntry(true)
                          } else if (name === 'Reports') {
                            setMessage('')
                            setShowReports(true)
                          } else if (name === 'General Entry') {
                            setMessage('')
                            setShowGeneralEntry(true)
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

            {tab === 'programs' && otherProgram && (
              <section aria-labelledby="program-workspace-heading">
                {showWeatherEntry ? (
                  <WeatherWorkspace
                    key={`${selectedLocation.id}-${otherProgram.code}`}
                    locationId={selectedLocation.id}
                    locationName={selectedLocation.name}
                    programCode={otherProgram.code}
                    programName={otherProgram.name}
                    onClose={() => setShowWeatherEntry(false)}
                  />
                ) : (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '14px',
                        marginBottom: '10px',
                      }}
                    >
                      <button
                        type="button"
                        style={{ ...cardStyle, padding: '8px 14px' }}
                        onClick={() => {
                          setOpenProgram('')
                          setShowWeatherEntry(false)
                          setMessage('')
                        }}
                      >
                        ← Programs
                      </button>

                      <h2
                        id="program-workspace-heading"
                        style={{ margin: 0, fontSize: '20px' }}
                      >
                        {otherProgram.name} workspace
                      </h2>
                      <span style={{ flexGrow: 1 }} />
                      <span style={{ fontSize: '13px', color: '#52665C' }}>
                        {selectedLocation.name} · {selectedLocation.spsCode}
                      </span>
                    </div>

                    <div style={gridStyle}>
                      <button
                        type="button"
                        style={cardStyle}
                        onClick={() => {
                          setMessage('')
                          setShowWeatherEntry(true)
                        }}
                      >
                        <strong>Weather Entry</strong>
                      </button>
                    </div>
                  </>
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
                      onBack={() => setActiveMaster(null)}
                      key={selectedLocation.id}
                      locationId={selectedLocation.id}
                      locationName={selectedLocation.name}
                      locationSpsCode={selectedLocation.spsCode}
                      stateName={selectedLocation.stateName}
                    />
                  </div>
                )}

                {activeMaster === 'panchayat' && (
                  <div style={{ marginTop: '24px' }}>
                    <BackBar
                      label="Back to Location masters"
                      onBack={() => setActiveMaster(null)}
                    />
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
                    <BackBar
                      label="Back to Location masters"
                      onBack={() => setActiveMaster(null)}
                    />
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
                    <BackBar
                      label="Back to Location masters"
                      onBack={() => setActiveMaster(null)}
                    />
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
