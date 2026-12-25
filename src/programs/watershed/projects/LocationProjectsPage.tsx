import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'

// =====================================================================
// Location → General Entry → Project (READ ONLY).
//
// The Program Admin enters the project and each Location's share in
// Watershed Administration → General Entry → Project Entry. Here a
// Location sees only the projects that include it: the list at the
// bottom, and for the opened project its own share and its villages.
// =====================================================================

type ProjectOption = {
  id: string
  spsCode: string
  name: string
  funderName: string
}

type Share = {
  structureId: string
  quantity: string
  amount: string
  coFund: string
  communityContribution: string
  projectContribution: string
  employment: string
}

type ProjectFull = {
  id: string
  spsCode: string
  funderName: string
  name: string
  startDate: string | null
  endDate: string | null
  remark: string
  projectCost: string
  items: { structureId: string; structureCode: string; structureName: string; unit: string }[]
  locations: {
    locationId: string
    items: Share[]
    villages: { villageId: string; name: string; censusCode: string }[]
  }[]
}

const COLUMNS = [
  ['quantity', 'Quantity'],
  ['amount', 'Amount'],
  ['coFund', 'Co-Fund'],
  ['communityContribution', 'Commun. Contri.'],
  ['projectContribution', 'Proj. Contrib.'],
  ['employment', 'Employment'],
] as const

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(body?.message || 'Request failed. Please try again.')
  }

  return body as T
}

function moneyText(value: string): string {
  const number = Number(value)

  return Number.isFinite(number)
    ? number.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : ''
}

// Whole rupees for the narrow share table (the full amounts are in Project Entry).
function wholeText(value: string): string {
  const number = Number(value)

  return Number.isFinite(number)
    ? Math.round(number).toLocaleString('en-IN')
    : ''
}

function dateText(value: string | null): string {
  if (!value) return ''

  const [year, month, day] = value.split('-')

  return `${day}-${month}-${year}`
}

export default function LocationProjectsPage({
  locationId,
  locationName,
}: {
  locationId: string
  locationName: string
}) {
  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [opened, setOpened] = useState<ProjectFull | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const rows = await readResponse<ProjectOption[]>(
          await fetch(
            `/api/watershed/projects/for-location/${encodeURIComponent(locationId)}`,
            { signal: controller.signal }
          )
        )

        if (!controller.signal.aborted) setProjects(rows)
      } catch (loadError) {
        if (controller.signal.aborted) return

        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load the Projects.'
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()

    return () => controller.abort()
  }, [locationId])

  async function open(id: string) {
    setError('')

    try {
      setOpened(
        await readResponse<ProjectFull>(
          await fetch(`/api/watershed/projects/${id}`)
        )
      )
    } catch (openError) {
      setError(
        openError instanceof Error
          ? openError.message
          : 'Unable to open the Project.'
      )
    }
  }

  if (loading) return <p role="status">Loading Projects…</p>

  const mine = opened?.locations.find((item) => item.locationId === locationId)

  return (
    <section>
      <h3>Project — {locationName}</h3>
      <p>
        View only. The Program Admin enters projects and Location shares in
        Watershed Administration → General Entry → Project Entry.
      </p>

      {error && (
        <p role="alert" style={errorStyle}>
          {error}
        </p>
      )}

      {opened && (
        <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
        <div style={{ ...boxStyle, flex: '1 1 0', minWidth: 0 }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <h3 style={{ margin: 0, flex: 1 }}>
              {opened.spsCode} — {opened.name}
            </h3>
            <button type="button" style={buttonStyle} onClick={() => setOpened(null)}>
              Close
            </button>
          </div>

          <p>
            Funder: <strong>{opened.funderName}</strong> · Project Cost: ₹{' '}
            <strong>{moneyText(opened.projectCost)}</strong> · Start:{' '}
            {dateText(opened.startDate)} · Completion: {dateText(opened.endDate)}
            {opened.remark ? ` · ${opened.remark}` : ''}
          </p>

          <div>
            <div style={{ overflowX: 'auto' }}>
              <strong>Share of {locationName}</strong>
              <table style={tableStyle}>
                <thead>
                  <tr>
                    <th style={thStyle}>Intervention</th>
                    <th style={thStyle}>Unit</th>
                    {COLUMNS.map(([key, heading]) => (
                      <th key={key} style={thStyle}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {opened.items.map((item) => {
                    const share = mine?.items.find(
                      (row) => row.structureId === item.structureId
                    )

                    return (
                      <tr key={item.structureId}>
                        <td style={tdStyle}>
                          {item.structureCode} {item.structureName}
                        </td>
                        <td style={tdStyle}>{item.unit}</td>
                        {COLUMNS.map(([key]) => (
                          <td key={key} style={{ ...tdStyle, textAlign: 'right' }}>
                            {share ? (key === 'quantity' || key === 'employment' ? moneyText(share[key]) : wholeText(share[key])) : '—'}
                          </td>
                        ))}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

          </div>
        </div>
            <aside style={panelStyle}>
              <strong>Villages</strong>
              {!mine || mine.villages.length === 0 ? (
                <p>No villages chosen yet.</p>
              ) : (
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Village Name</th>
                      <th style={thStyle}>Code</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mine.villages.map((village) => (
                      <tr key={village.villageId}>
                        <td style={tdStyle}>{village.name}</td>
                        <td style={tdStyle}>{village.censusCode}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </aside>
        </div>
      )}

      <h4>Projects of {locationName}</h4>

      {projects.length === 0 ? (
        <p>No Project includes this Location yet.</p>
      ) : (
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={thStyle}>Code</th>
              <th style={thStyle}>Name of Project</th>
              <th style={thStyle}>Funder</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <tr key={project.id}>
                <td style={tdStyle}>{project.spsCode}</td>
                <td style={tdStyle}>
                  <button
                    type="button"
                    style={linkStyle}
                    onClick={() => void open(project.id)}
                  >
                    {project.name}
                  </button>
                </td>
                <td style={tdStyle}>{project.funderName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

const tableStyle: CSSProperties = {
  borderCollapse: 'collapse',
  width: '100%',
  fontSize: '12px',
  marginTop: '6px',
}

const thStyle: CSSProperties = {
  textAlign: 'left',
  padding: '4px 5px',
  background: '#E4EFE7',
  border: '1px solid #B8D3C2',
}

const tdStyle: CSSProperties = {
  padding: '4px 5px',
  border: '1px solid #D5E4DA',
  verticalAlign: 'top',
}

const boxStyle: CSSProperties = {
  border: '1px solid #B8D3C2',
  borderRadius: '10px',
  padding: '12px',
  margin: '12px 0',
  background: '#FFFFFF',
}

const buttonStyle: CSSProperties = {
  padding: '8px 14px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #B8D3C2',
  borderRadius: '8px',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '14px',
}

const linkStyle: CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#0B5A8A',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '14px',
  padding: 0,
  textDecoration: 'underline',
}

const errorStyle: CSSProperties = {
  color: '#B3261E',
  background: '#FDECEA',
  padding: '8px 12px',
  borderRadius: '8px',
}

// Villages sit in their own panel, apart from the project data. A long
// list scrolls inside the panel and never pushes the project data around.
const panelStyle: CSSProperties = {
  flex: '0 0 220px',
  width: '220px',
  border: '1px solid #B8D3C2',
  borderRadius: '10px',
  padding: '12px',
  margin: '12px 0',
  background: '#FFFFFF',
  maxHeight: '70vh',
  overflowY: 'auto',
  boxSizing: 'border-box',
}
