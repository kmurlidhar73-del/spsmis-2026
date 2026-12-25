import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

// =====================================================================
// Project Entry (Admin → Watershed → Project Entry).
//
// The Program Admin creates a project ONCE for the whole project:
// Funder, name, dates and the Particulars grid with the project TOTAL of
// every intervention (an intervention is a structure of the Structure
// Master). Project Cost is the total of the Amount column.
//
// After the project is saved, the Locations panel on the right gives each
// Location its share of every column (with the balance that is left) and
// the villages of the project at that Location.
//
// Same pattern as every form: a list first (Add New), then the form with
// Save and Return in the top bar. Funder, intervention, Location and
// village are chosen in a full window (no small drop-down).
//
//   1. Types and helpers
//   2. Full-window picker
//   3. Project list
//   4. Project form (header + Particulars)
//   5. Locations panel (shares + villages)
// =====================================================================

// ---- 1. Types and helpers -------------------------------------------

type Funder = { id: string; name: string; shortName: string }
type Structure = { id: string; code: string; name: string }
type LocationRow = { id: string; spsCode: string; name: string }
type VillageRow = { id: string; name: string; censusCode: string }

type ProjectSummary = {
  id: string
  spsCode: string
  funderName: string
  name: string
  startDate: string | null
  endDate: string | null
  remark: string
  projectCost: string
}

// The six amount columns: key used by the server, heading on the screen.
const COLUMNS = [
  ['quantity', 'Quantity'],
  ['amount', 'Amount'],
  ['coFund', 'Co-Fund'],
  ['communityContribution', 'Commun. Contri.'],
  ['projectContribution', 'Proj. Contrib.'],
  ['employment', 'Employment'],
] as const

type ColumnKey = (typeof COLUMNS)[number][0]

type Amounts = Record<ColumnKey, string>

type ItemRow = Amounts & {
  structureId: string
  unit: string
}

type ShareRow = Amounts & { structureId: string }

type ProjectLocation = {
  locationId: string
  locationSpsCode: string
  locationName: string
  items: ShareRow[]
  villages: { villageId: string; name: string; censusCode: string }[]
}

type ProjectFull = {
  id: string
  spsCode: string
  funderId: string
  funderName: string
  name: string
  startDate: string | null
  endDate: string | null
  remark: string
  projectCost: string
  items: (ItemRow & { structureCode: string; structureName: string })[]
  locations: ProjectLocation[]
}

type Header = {
  funderId: string
  name: string
  startDate: string
  endDate: string
  remark: string
}

const emptyHeader: Header = {
  funderId: '',
  name: '',
  startDate: '',
  endDate: '',
  remark: '',
}

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(body?.message || 'Request failed. Please try again.')
  }

  return body as T
}

async function send<T>(method: string, url: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (response.status === 204) return null as T

  return readResponse<T>(response)
}

// Money / quantity are kept in whole paise so that sums are exact.
function toUnits(value: string): number {
  const number = Number(value.trim() === '' ? '0' : value)

  return Number.isFinite(number) ? Math.round(number * 100) : 0
}

function fromUnits(units: number): string {
  return (units / 100).toFixed(2)
}

function moneyText(value: string | number): string {
  const number = Number(value)

  return Number.isFinite(number)
    ? number.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : ''
}

function dateText(value: string | null): string {
  if (!value) return ''

  const [year, month, day] = value.split('-')

  return `${day}-${month}-${year}`
}

// Digits and one decimal point only (2 decimals).
function cleanNumber(value: string): string {
  const cleaned = value.replace(/[^0-9.]/g, '')
  const [whole, ...rest] = cleaned.split('.')

  return rest.length === 0 ? whole : `${whole}.${rest.join('').slice(0, 2)}`
}

// Project Contribution = Amount - Co-Fund - Community Contribution.
// It is worked out, never typed (can be below zero while typing: shown red).
function contributionUnits(row: Amounts): number {
  return (
    toUnits(row.amount) - toUnits(row.coFund) - toUnits(row.communityContribution)
  )
}

const zeroAmounts: Amounts = {
  quantity: '',
  amount: '',
  coFund: '',
  communityContribution: '',
  projectContribution: '',
  employment: '',
}

// ---- 2. Full-window picker ------------------------------------------

type PickerColumn<T> = { heading: string; value: (row: T) => string }

function PickerWindow<T extends { id: string }>({
  title,
  rows,
  columns,
  emptyText,
  onPick,
  onClose,
}: {
  title: string
  rows: T[]
  columns: PickerColumn<T>[]
  emptyText: string
  onPick: (row: T) => void
  onClose: () => void
}) {
  const [search, setSearch] = useState('')

  const visible = rows.filter((row) =>
    columns.some((column) =>
      column.value(row).toLowerCase().includes(search.trim().toLowerCase())
    )
  )

  return (
    <div style={overlayStyle}>
      <div style={windowStyle}>
        <div style={windowBarStyle}>
          <strong>{title}</strong>
          <button type="button" style={buttonStyle} onClick={onClose}>
            Close
          </button>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '12px' }}>
          {visible.length === 0 ? (
            <p>{rows.length === 0 ? emptyText : 'Nothing matches your search.'}</p>
          ) : (
            <table style={tableStyle}>
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th key={column.heading} style={thStyle}>
                      {column.heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id}>
                    {columns.map((column, index) => (
                      <td key={column.heading} style={tdStyle}>
                        {index === 0 ? (
                          <button
                            type="button"
                            style={linkButtonStyle}
                            onClick={() => onPick(row)}
                          >
                            {column.value(row)}
                          </button>
                        ) : (
                          column.value(row)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div style={{ padding: '12px', borderTop: '1px solid #B8D3C2' }}>
          <label>
            Search{' '}
            <input
              type="search"
              value={search}
              autoFocus
              onChange={(event) => setSearch(event.target.value)}
              style={inputStyle}
            />
          </label>
        </div>
      </div>
    </div>
  )
}

// ---- 3. Page: project list and form ---------------------------------

export default function ProjectEntryPage() {
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [funders, setFunders] = useState<Funder[]>([])
  const [structures, setStructures] = useState<Structure[]>([])
  const [locations, setLocations] = useState<LocationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // null = list; 'new' = new project; otherwise the id being edited.
  const [openId, setOpenId] = useState<string | null>(null)

  const [searchName, setSearchName] = useState('')
  const [searchFunder, setSearchFunder] = useState('')

  async function loadList() {
    const rows = await readResponse<ProjectSummary[]>(
      await fetch('/api/watershed/projects')
    )

    setProjects(rows)
  }

  useEffect(() => {
    async function load() {
      try {
        const [funderRows, structureRows, locationRows] = await Promise.all([
          readResponse<Funder[]>(await fetch('/api/funders')),
          readResponse<Structure[]>(await fetch('/api/watershed/structures')),
          readResponse<LocationRow[]>(await fetch('/api/locations')),
          loadList(),
        ])

        setFunders(funderRows)
        setStructures(structureRows)
        setLocations(locationRows)
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load Projects.'
        )
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [])

  if (loading) return <p role="status">Loading Projects…</p>

  if (openId !== null) {
    return (
      <ProjectForm
        projectId={openId === 'new' ? null : openId}
        funders={funders}
        structures={structures}
        locations={locations}
        onClose={() => {
          setOpenId(null)
          void loadList()
        }}
      />
    )
  }

  const visible = projects.filter(
    (project) =>
      project.name.toLowerCase().includes(searchName.trim().toLowerCase()) &&
      project.funderName
        .toLowerCase()
        .includes(searchFunder.trim().toLowerCase())
  )

  async function deleteProject(project: ProjectSummary) {
    if (!window.confirm(`Delete Project "${project.name}"?`)) return

    try {
      await send('DELETE', `/api/watershed/projects/${project.id}`)
      setError('')
      await loadList()
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : 'Unable to delete the Project.'
      )
    }
  }

  return (
    <section>
      <div style={barStyle}>
        <h2 style={{ margin: 0, flex: 1 }}>Project Entry</h2>
        <button
          type="button"
          style={primaryButtonStyle}
          onClick={() => setOpenId('new')}
        >
          + Add New
        </button>
      </div>

      {error && (
        <p role="alert" style={errorStyle}>
          {error}
        </p>
      )}

      <div style={{ ...barStyle, marginTop: '12px' }}>
        <label>
          Funder{' '}
          <input
            type="search"
            value={searchFunder}
            onChange={(event) => setSearchFunder(event.target.value)}
            style={inputStyle}
          />
        </label>
        <label>
          Name of Project{' '}
          <input
            type="search"
            value={searchName}
            onChange={(event) => setSearchName(event.target.value)}
            style={inputStyle}
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <p>
          {projects.length === 0
            ? 'No Projects yet. Click + Add New.'
            : 'No Projects match your search.'}
        </p>
      ) : (
        <table style={{ ...tableStyle, marginTop: '12px' }}>
          <thead>
            <tr>
              <th style={thStyle}>Code</th>
              <th style={thStyle}>Funder</th>
              <th style={thStyle}>Project Cost</th>
              <th style={thStyle}>Name of Project</th>
              <th style={thStyle}>Start Date</th>
              <th style={thStyle}>End Date</th>
              <th style={thStyle}>Remarks</th>
              <th style={thStyle}></th>
            </tr>
          </thead>
          <tbody>
            {visible.map((project) => (
              <tr key={project.id}>
                <td style={tdStyle}>{project.spsCode}</td>
                <td style={tdStyle}>{project.funderName}</td>
                <td style={{ ...tdStyle, textAlign: 'right' }}>
                  {moneyText(project.projectCost)}
                </td>
                <td style={tdStyle}>{project.name}</td>
                <td style={tdStyle}>{dateText(project.startDate)}</td>
                <td style={tdStyle}>{dateText(project.endDate)}</td>
                <td style={tdStyle}>{project.remark}</td>
                <td style={tdStyle}>
                  <button
                    type="button"
                    style={buttonStyle}
                    onClick={() => setOpenId(project.id)}
                  >
                    Open
                  </button>{' '}
                  <button
                    type="button"
                    style={buttonStyle}
                    onClick={() => void deleteProject(project)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

// ---- 4. Project form --------------------------------------------------

function ProjectForm({
  projectId,
  funders,
  structures,
  locations,
  onClose,
}: {
  projectId: string | null
  funders: Funder[]
  structures: Structure[]
  locations: LocationRow[]
  onClose: () => void
}) {
  const [saved, setSaved] = useState<ProjectFull | null>(null)
  const [header, setHeader] = useState<Header>(emptyHeader)
  const [rows, setRows] = useState<ItemRow[]>([])
  const [snapshot, setSnapshot] = useState('')
  const [loading, setLoading] = useState(projectId !== null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  )
  const [picker, setPicker] = useState<
    'funder' | { structureRow: number } | null
  >(null)

  function applyProject(project: ProjectFull) {
    const nextHeader: Header = {
      funderId: project.funderId,
      name: project.name,
      startDate: project.startDate ?? '',
      endDate: project.endDate ?? '',
      remark: project.remark,
    }

    const nextRows: ItemRow[] = project.items.map((item) => ({
      structureId: item.structureId,
      unit: item.unit,
      quantity: item.quantity,
      amount: item.amount,
      coFund: item.coFund,
      communityContribution: item.communityContribution,
      projectContribution: item.projectContribution,
      employment: item.employment,
    }))

    setSaved(project)
    setHeader(nextHeader)
    setRows(nextRows)
    setSnapshot(JSON.stringify({ nextHeader, nextRows }))
  }

  useEffect(() => {
    if (projectId === null) {
      setSnapshot(JSON.stringify({ nextHeader: emptyHeader, nextRows: [] }))
      return
    }

    const controller = new AbortController()

    async function load() {
      try {
        const project = await readResponse<ProjectFull>(
          await fetch(`/api/watershed/projects/${projectId}`, {
            signal: controller.signal,
          })
        )

        if (!controller.signal.aborted) applyProject(project)
      } catch (loadError) {
        if (controller.signal.aborted) return

        setMessage({
          ok: false,
          text:
            loadError instanceof Error
              ? loadError.message
              : 'Unable to open the Project.',
        })
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()

    return () => controller.abort()
  }, [projectId])

  const dirty =
    snapshot !== JSON.stringify({ nextHeader: header, nextRows: rows })

  const funder = funders.find((item) => item.id === header.funderId)

  const projectCostUnits = rows.reduce(
    (sum, row) => sum + toUnits(row.amount),
    0
  )

  function setRow(index: number, patch: Partial<ItemRow>) {
    setRows((current) =>
      current.map((row, at) => (at === index ? { ...row, ...patch } : row))
    )
  }

  function addRow() {
    setRows((current) => [
      ...current,
      { structureId: '', unit: '', ...zeroAmounts },
    ])
  }

  function deleteRow(index: number) {
    setRows((current) => current.filter((_, at) => at !== index))
  }

  function close() {
    if (dirty && !window.confirm('Close without saving your changes?')) return

    onClose()
  }

  async function save() {
    setSaving(true)
    setMessage(null)

    try {
      const body = {
        ...header,
        items: rows.map((row) => ({
          ...row,
          projectContribution: fromUnits(contributionUnits(row)),
        })),
      }
      const project = await send<ProjectFull>(
        saved ? 'PUT' : 'POST',
        saved
          ? `/api/watershed/projects/${saved.id}`
          : '/api/watershed/projects',
        body
      )

      applyProject(project)
      setMessage({
        ok: true,
        text: `Saved as ${project.spsCode}. Project Cost ₹ ${moneyText(project.projectCost)}.`,
      })
    } catch (saveError) {
      setMessage({
        ok: false,
        text:
          saveError instanceof Error
            ? saveError.message
            : 'Unable to save the Project.',
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p role="status">Opening Project…</p>

  const usedStructureIds = new Set(rows.map((row) => row.structureId))

  return (
    <section>
      <div style={barStyle}>
        <h2 style={{ margin: 0, flex: 1 }}>
          Project Entry{saved ? ` — ${saved.spsCode}` : ' — New'}
        </h2>
        <button
          type="button"
          style={primaryButtonStyle}
          disabled={saving}
          onClick={() => void save()}
        >
          {saving ? 'Saving…' : saved ? 'Save changes' : 'Save'}
        </button>
        <button type="button" style={buttonStyle} onClick={close}>
          RETURN
        </button>
      </div>

      {message && (
        <p role={message.ok ? 'status' : 'alert'} style={message.ok ? okStyle : errorStyle}>
          {message.text}
        </p>
      )}

      {saved ? (
        <LocationsPanel
          key={saved.id}
          project={saved}
          locations={locations}
          structures={structures}
          disabled={dirty}
          onProject={setSaved}
        >
          <fieldset style={sectionStyle}>
            <legend style={legendStyle}>Project</legend>
            <div style={gridStyle}>
              <Field label="Funder">
                <button
                  type="button"
                  style={{ ...inputStyle, textAlign: 'left', cursor: 'pointer' }}
                  onClick={() => setPicker('funder')}
                >
                  {funder ? funder.name : 'Select Funder…'}
                </button>
              </Field>
              <Field label="Project Cost (total of Amount)">
                <input
                  readOnly
                  value={moneyText(fromUnits(projectCostUnits))}
                  style={{ ...inputStyle, background: '#EEF3EF' }}
                />
              </Field>
              <Field label="Name of Project">
                <input
                  value={header.name}
                  maxLength={300}
                  onChange={(event) =>
                    setHeader({ ...header, name: event.target.value })
                  }
                  style={inputStyle}
                />
              </Field>
              <Field label="Starting Date">
                <input
                  type="date"
                  value={header.startDate}
                  onChange={(event) =>
                    setHeader({ ...header, startDate: event.target.value })
                  }
                  style={inputStyle}
                />
              </Field>
              <Field label="Completion Date">
                <input
                  type="date"
                  value={header.endDate}
                  onChange={(event) =>
                    setHeader({ ...header, endDate: event.target.value })
                  }
                  style={inputStyle}
                />
              </Field>
              <Field label="Remarks">
                <input
                  value={header.remark}
                  maxLength={1000}
                  onChange={(event) =>
                    setHeader({ ...header, remark: event.target.value })
                  }
                  style={inputStyle}
                />
              </Field>
            </div>
          </fieldset>

          <fieldset style={sectionStyle}>
            <legend style={legendStyle}>Particulars (project totals)</legend>

            <div style={{ overflowX: 'auto' }}>
              <table style={tableStyle}>
                <thead>
                  <tr>
                    <th style={thStyle}>Interventions</th>
                    <th style={thStyle}>Unit</th>
                    {COLUMNS.map(([key, heading]) => (
                      <th key={key} style={thStyle}>
                        {heading}
                      </th>
                    ))}
                    <th style={thStyle}></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const structure = structures.find(
                      (item) => item.id === row.structureId
                    )

                    return (
                      <tr key={index}>
                        <td style={tdStyle}>
                          <button
                            type="button"
                            style={{ ...linkButtonStyle, minWidth: '150px', textAlign: 'left' }}
                            onClick={() => setPicker({ structureRow: index })}
                          >
                            {structure
                              ? `${structure.code} ${structure.name}`
                              : 'Select…'}
                          </button>
                        </td>
                        <td style={tdStyle}>
                          <input
                            list="project-unit-options"
                            value={row.unit}
                            maxLength={10}
                            onChange={(event) =>
                              setRow(index, { unit: event.target.value })
                            }
                            style={{ ...inputStyle, width: '90px' }}
                          />
                        </td>
                        {COLUMNS.map(([key]) => (
                          <td key={key} style={tdStyle}>
                            {key === 'projectContribution' ? (
                              <input
                                readOnly
                                tabIndex={-1}
                                value={fromUnits(contributionUnits(row))}
                                style={{
                                  ...inputStyle,
                                  width: '100px',
                                  textAlign: 'right',
                                  background: '#EEF3EF',
                                  color: contributionUnits(row) < 0 ? '#B3261E' : undefined,
                                }}
                              />
                            ) : (
                            <input
                              inputMode="decimal"
                              value={row[key]}
                              onChange={(event) =>
                                setRow(index, { [key]: cleanNumber(event.target.value) })
                              }
                              style={{ ...inputStyle, width: '100px', textAlign: 'right' }}
                            />
                            )}
                          </td>
                        ))}
                        <td style={tdStyle}>
                          <button
                            type="button"
                            style={buttonStyle}
                            onClick={() => deleteRow(index)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                  {rows.length > 0 && (
                    <tr>
                      <td style={{ ...tdStyle, fontWeight: 700 }} colSpan={2}>
                        Total
                      </td>
                      {COLUMNS.map(([key]) => (
                        <td
                          key={key}
                          style={{ ...tdStyle, textAlign: 'right', fontWeight: 700 }}
                        >
                          {key === 'quantity'
                            ? ''
                            : moneyText(
                                fromUnits(
                                  rows.reduce(
                                    (sum, row) =>
                                      sum +
                                      (key === 'projectContribution'
                                        ? contributionUnits(row)
                                        : toUnits(row[key])),
                                    0
                                  )
                                )
                              )}
                        </td>
                      ))}
                      <td style={tdStyle}></td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <datalist id="project-unit-options">
              {['CUM', 'SQM', 'RM', 'KM', 'KG', 'MT', 'Number', 'Litre', 'Hectare'].map(
                (unit) => (
                  <option key={unit} value={unit} />
                )
              )}
            </datalist>

            <button type="button" style={{ ...buttonStyle, marginTop: '8px' }} onClick={addRow}>
              + ADD
            </button>
          </fieldset>
        </LocationsPanel>
      ) : (
        <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
          <div style={{ flex: '1 1 0', minWidth: 0 }}>
          <fieldset style={sectionStyle}>
            <legend style={legendStyle}>Project</legend>
            <div style={gridStyle}>
              <Field label="Funder">
                <button
                  type="button"
                  style={{ ...inputStyle, textAlign: 'left', cursor: 'pointer' }}
                  onClick={() => setPicker('funder')}
                >
                  {funder ? funder.name : 'Select Funder…'}
                </button>
              </Field>
              <Field label="Project Cost (total of Amount)">
                <input
                  readOnly
                  value={moneyText(fromUnits(projectCostUnits))}
                  style={{ ...inputStyle, background: '#EEF3EF' }}
                />
              </Field>
              <Field label="Name of Project">
                <input
                  value={header.name}
                  maxLength={300}
                  onChange={(event) =>
                    setHeader({ ...header, name: event.target.value })
                  }
                  style={inputStyle}
                />
              </Field>
              <Field label="Starting Date">
                <input
                  type="date"
                  value={header.startDate}
                  onChange={(event) =>
                    setHeader({ ...header, startDate: event.target.value })
                  }
                  style={inputStyle}
                />
              </Field>
              <Field label="Completion Date">
                <input
                  type="date"
                  value={header.endDate}
                  onChange={(event) =>
                    setHeader({ ...header, endDate: event.target.value })
                  }
                  style={inputStyle}
                />
              </Field>
              <Field label="Remarks">
                <input
                  value={header.remark}
                  maxLength={1000}
                  onChange={(event) =>
                    setHeader({ ...header, remark: event.target.value })
                  }
                  style={inputStyle}
                />
              </Field>
            </div>
          </fieldset>

          <fieldset style={sectionStyle}>
            <legend style={legendStyle}>Particulars (project totals)</legend>

            <div style={{ overflowX: 'auto' }}>
              <table style={tableStyle}>
                <thead>
                  <tr>
                    <th style={thStyle}>Interventions</th>
                    <th style={thStyle}>Unit</th>
                    {COLUMNS.map(([key, heading]) => (
                      <th key={key} style={thStyle}>
                        {heading}
                      </th>
                    ))}
                    <th style={thStyle}></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const structure = structures.find(
                      (item) => item.id === row.structureId
                    )

                    return (
                      <tr key={index}>
                        <td style={tdStyle}>
                          <button
                            type="button"
                            style={{ ...linkButtonStyle, minWidth: '150px', textAlign: 'left' }}
                            onClick={() => setPicker({ structureRow: index })}
                          >
                            {structure
                              ? `${structure.code} ${structure.name}`
                              : 'Select…'}
                          </button>
                        </td>
                        <td style={tdStyle}>
                          <input
                            list="project-unit-options"
                            value={row.unit}
                            maxLength={10}
                            onChange={(event) =>
                              setRow(index, { unit: event.target.value })
                            }
                            style={{ ...inputStyle, width: '90px' }}
                          />
                        </td>
                        {COLUMNS.map(([key]) => (
                          <td key={key} style={tdStyle}>
                            {key === 'projectContribution' ? (
                              <input
                                readOnly
                                tabIndex={-1}
                                value={fromUnits(contributionUnits(row))}
                                style={{
                                  ...inputStyle,
                                  width: '100px',
                                  textAlign: 'right',
                                  background: '#EEF3EF',
                                  color: contributionUnits(row) < 0 ? '#B3261E' : undefined,
                                }}
                              />
                            ) : (
                            <input
                              inputMode="decimal"
                              value={row[key]}
                              onChange={(event) =>
                                setRow(index, { [key]: cleanNumber(event.target.value) })
                              }
                              style={{ ...inputStyle, width: '100px', textAlign: 'right' }}
                            />
                            )}
                          </td>
                        ))}
                        <td style={tdStyle}>
                          <button
                            type="button"
                            style={buttonStyle}
                            onClick={() => deleteRow(index)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                  {rows.length > 0 && (
                    <tr>
                      <td style={{ ...tdStyle, fontWeight: 700 }} colSpan={2}>
                        Total
                      </td>
                      {COLUMNS.map(([key]) => (
                        <td
                          key={key}
                          style={{ ...tdStyle, textAlign: 'right', fontWeight: 700 }}
                        >
                          {key === 'quantity'
                            ? ''
                            : moneyText(
                                fromUnits(
                                  rows.reduce(
                                    (sum, row) =>
                                      sum +
                                      (key === 'projectContribution'
                                        ? contributionUnits(row)
                                        : toUnits(row[key])),
                                    0
                                  )
                                )
                              )}
                        </td>
                      ))}
                      <td style={tdStyle}></td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <datalist id="project-unit-options">
              {['CUM', 'SQM', 'RM', 'KM', 'KG', 'MT', 'Number', 'Litre', 'Hectare'].map(
                (unit) => (
                  <option key={unit} value={unit} />
                )
              )}
            </datalist>

            <button type="button" style={{ ...buttonStyle, marginTop: '8px' }} onClick={addRow}>
              + ADD
            </button>
          </fieldset>
          </div>
          <aside style={{ flex: '0 0 300px', width: '300px' }}>
            <fieldset style={sectionStyle}>
              <legend style={legendStyle}>Locations</legend>
              <p>Save the Project first. Then add Locations and villages here.</p>
            </fieldset>
          </aside>
        </div>
      )}

      {picker === 'funder' && (
        <PickerWindow
          title="Funder Master"
          rows={funders}
          columns={[
            { heading: 'Funder', value: (row) => row.name },
            { heading: 'Short Name', value: (row) => row.shortName },
          ]}
          emptyText="No Funders yet. Add them in Funder Master."
          onPick={(row) => {
            setHeader({ ...header, funderId: row.id })
            setPicker(null)
          }}
          onClose={() => setPicker(null)}
        />
      )}

      {picker !== null && typeof picker === 'object' && (
        <PickerWindow
          title="Structure Master (Interventions)"
          rows={structures.filter(
            (item) =>
              !usedStructureIds.has(item.id) ||
              item.id === rows[picker.structureRow]?.structureId
          )}
          columns={[
            { heading: 'Code', value: (row) => row.code },
            { heading: 'Structure', value: (row) => row.name },
          ]}
          emptyText="No Structures yet."
          onPick={(row) => {
            setRow(picker.structureRow, { structureId: row.id })
            setPicker(null)
          }}
          onClose={() => setPicker(null)}
        />
      )}
    </section>
  )
}

// ---- 5. Locations panel ---------------------------------------------

function LocationsPanel({
  project,
  locations,
  structures,
  disabled,
  onProject,
  children,
}: {
  children?: ReactNode
  project: ProjectFull
  locations: LocationRow[]
  structures: Structure[]
  // True while the totals on the left have unsaved changes: the shares
  // are checked against the SAVED totals, so save the totals first.
  disabled: boolean
  onProject: (project: ProjectFull) => void
}) {
  const [selected, setSelected] = useState<string | null>(
    project.locations[0]?.locationId ?? null
  )
  const [shares, setShares] = useState<Record<string, Amounts>>({})
  const [picker, setPicker] = useState<'location' | 'village' | null>(null)
  const [villageRows, setVillageRows] = useState<VillageRow[]>([])
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  )
  const [busy, setBusy] = useState(false)

  const current = project.locations.find(
    (location) => location.locationId === selected
  )

  // Start the share boxes from what is saved for the chosen Location.
  useEffect(() => {
    if (!current) {
      setShares({})
      return
    }

    const next: Record<string, Amounts> = {}

    for (const item of project.items) {
      const own = current.items.find(
        (share) => share.structureId === item.structureId
      )

      next[item.structureId] = own
        ? {
            quantity: own.quantity,
            amount: own.amount,
            coFund: own.coFund,
            communityContribution: own.communityContribution,
            projectContribution: own.projectContribution,
            employment: own.employment,
          }
        : { ...zeroAmounts }
    }

    setShares(next)
    setMessage(null)
  }, [current, project.items])

  // What other Locations already hold of one cell.
  function heldByOthers(structureId: string, key: ColumnKey): number {
    return project.locations
      .filter((location) => location.locationId !== selected)
      .reduce((sum, location) => {
        const share = location.items.find((item) => item.structureId === structureId)

        return sum + (share ? toUnits(share[key]) : 0)
      }, 0)
  }

  function leftFor(structureId: string, key: ColumnKey): number {
    const item = project.items.find((row) => row.structureId === structureId)

    return (item ? toUnits(item[key]) : 0) - heldByOthers(structureId, key)
  }

  const overAllocated = project.items.some((item) =>
    COLUMNS.some(
      ([key]) =>
        key !== 'projectContribution' &&
        toUnits(shares[item.structureId]?.[key] ?? '') >
          leftFor(item.structureId, key)
    )
  )

  const negativeContribution = project.items.some(
    (item) => contributionUnits(shares[item.structureId] ?? zeroAmounts) < 0
  )

  async function run(work: () => Promise<ProjectFull>, okText: string) {
    setBusy(true)
    setMessage(null)

    try {
      const next = await work()

      onProject(next)
      setMessage({ ok: true, text: okText })
    } catch (runError) {
      setMessage({
        ok: false,
        text:
          runError instanceof Error ? runError.message : 'Unable to complete.',
      })
    } finally {
      setBusy(false)
    }
  }

  async function addLocation(row: LocationRow) {
    setPicker(null)

    await run(
      () =>
        send<ProjectFull>(
          'PUT',
          `/api/watershed/projects/${project.id}/locations/${row.id}`,
          { items: [] }
        ),
      `${row.name} added. Enter its share and choose its villages.`
    )

    setSelected(row.id)
  }

  async function saveShare() {
    if (!current) return

    await run(
      () =>
        send<ProjectFull>(
          'PUT',
          `/api/watershed/projects/${project.id}/locations/${current.locationId}`,
          {
            items: project.items.map((item) => ({
              structureId: item.structureId,
              ...(shares[item.structureId] ?? zeroAmounts),
              projectContribution: fromUnits(
                contributionUnits(shares[item.structureId] ?? zeroAmounts)
              ),
            })),
          }
        ),
      `Share of ${current.locationName} saved.`
    )
  }

  async function removeLocation() {
    if (!current) return

    if (!window.confirm(`Remove ${current.locationName} from this Project?`)) {
      return
    }

    await run(
      () =>
        send<ProjectFull>(
          'DELETE',
          `/api/watershed/projects/${project.id}/locations/${current.locationId}`
        ),
      `${current.locationName} removed.`
    )

    setSelected(null)
  }

  async function openVillagePicker() {
    if (!current) return

    try {
      setVillageRows(
        await readResponse<VillageRow[]>(
          await fetch(`/api/locations/${current.locationId}/villages`)
        )
      )
      setPicker('village')
    } catch (loadError) {
      setMessage({
        ok: false,
        text:
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load the villages.',
      })
    }
  }

  async function setVillages(villageIds: string[], okText: string) {
    if (!current) return

    await run(
      () =>
        send<ProjectFull>(
          'PUT',
          `/api/watershed/projects/${project.id}/locations/${current.locationId}/villages`,
          { villageIds }
        ),
      okText
    )
  }

  const chosenIds = new Set(current?.villages.map((item) => item.villageId))
  const takenLocationIds = new Set(
    project.locations.map((location) => location.locationId)
  )

  return (
    <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
      <div style={{ flex: '1 1 0', minWidth: 0 }}>
        {children}

        <fieldset style={sectionStyle}>
          <legend style={legendStyle}>
            Location share{current ? ` — ${current.locationName}` : ''}
          </legend>

      {disabled && (
        <p style={noteStyle}>
          The project totals have unsaved changes. Save the Project before
          changing the Location shares.
        </p>
      )}

      {message && (
        <p role={message.ok ? 'status' : 'alert'} style={message.ok ? okStyle : errorStyle}>
          {message.text}
        </p>
      )}

      {current ? (
        <div style={{ marginTop: '12px' }}>
          <h3 style={{ margin: '0 0 6px' }}>
            {current.locationName} ({current.locationSpsCode}) — share
          </h3>

          {project.items.length === 0 ? (
            <p>Add interventions to the project totals first.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={tableStyle}>
                <thead>
                  <tr>
                    <th style={thStyle}>Intervention</th>
                    {COLUMNS.map(([key, heading]) => (
                      <th key={key} style={thStyle}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {project.items.map((item) => {
                    const structure = structures.find(
                      (row) => row.id === item.structureId
                    )

                    return (
                      <tr key={item.structureId}>
                        <td style={tdStyle}>
                          {structure?.name ?? item.structureName}
                          <br />
                          <small>{item.unit}</small>
                        </td>
                        {COLUMNS.map(([key]) => {
                          if (key === 'projectContribution') {
                            const own = contributionUnits(
                              shares[item.structureId] ?? zeroAmounts
                            )

                            return (
                              <td key={key} style={tdStyle}>
                                <input
                                  readOnly
                                  tabIndex={-1}
                                  value={fromUnits(own)}
                                  style={{
                                    ...inputStyle,
                                    width: '96px',
                                    textAlign: 'right',
                                    background: '#EEF3EF',
                                    color: own < 0 ? '#B3261E' : undefined,
                                  }}
                                />
                                <div style={{ fontSize: '12px', color: '#4D6B5F' }}>
                                  worked out
                                </div>
                              </td>
                            )
                          }

                          const value = shares[item.structureId]?.[key] ?? ''
                          const left = leftFor(item.structureId, key)
                          const over = toUnits(value) > left

                          return (
                            <td key={key} style={tdStyle}>
                              <input
                                inputMode="decimal"
                                value={value}
                                disabled={disabled}
                                onChange={(event) =>
                                  setShares((currentShares) => ({
                                    ...currentShares,
                                    [item.structureId]: {
                                      ...(currentShares[item.structureId] ?? zeroAmounts),
                                      [key]: cleanNumber(event.target.value),
                                    },
                                  }))
                                }
                                style={{
                                  ...inputStyle,
                                  width: '96px',
                                  textAlign: 'right',
                                  borderColor: over ? '#B3261E' : '#B8D3C2',
                                }}
                              />
                              <div style={{ fontSize: '12px', color: over ? '#B3261E' : '#4D6B5F' }}>
                                left {moneyText(fromUnits(left - toUnits(value)))}
                              </div>
                              <button
                                type="button"
                                style={miniButtonStyle}
                                disabled={disabled}
                                onClick={() =>
                                  setShares((currentShares) => ({
                                    ...currentShares,
                                    [item.structureId]: {
                                      ...(currentShares[item.structureId] ?? zeroAmounts),
                                      [key]: fromUnits(Math.max(left, 0)),
                                    },
                                  }))
                                }
                              >
                                Fill balance
                              </button>
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {negativeContribution && (
            <p role="alert" style={errorStyle}>
              Co-Fund plus Community Contribution is more than Amount.
            </p>
          )}

          {overAllocated && (
            <p role="alert" style={errorStyle}>
              A box has more than what is left in the project. Reduce it.
            </p>
          )}

          <div style={{ ...barStyle, marginTop: '8px' }}>
            <button
              type="button"
              style={primaryButtonStyle}
              disabled={
                busy ||
                disabled ||
                overAllocated ||
                negativeContribution ||
                project.items.length === 0
              }
              onClick={() => void saveShare()}
            >
              Save share
            </button>
            <button
              type="button"
              style={buttonStyle}
              disabled={busy}
              onClick={() => void removeLocation()}
            >
              Remove Location
            </button>
          </div>

        </div>
      ) : (
        <p style={{ marginTop: '12px' }}>
          {project.locations.length === 0
            ? 'No Locations yet. Click + ADD Location.'
            : 'Select a Location above.'}
        </p>
      )}
        </fieldset>
      </div>

      <aside style={{ flex: '0 0 300px', width: '300px', minWidth: 0 }}>
        <fieldset style={sectionStyle}>
          <legend style={legendStyle}>Locations</legend>
      <div style={{ display: 'grid', gap: '6px' }}>
        {project.locations.map((location) => (
          <button
            key={location.locationId}
            type="button"
            style={
              location.locationId === selected
                ? chosenButtonStyle
                : buttonStyle
            }
            onClick={() => setSelected(location.locationId)}
          >
            {location.locationName}
          </button>
        ))}
        <button
          type="button"
          style={buttonStyle}
          disabled={busy || disabled}
          onClick={() => setPicker('location')}
        >
          + ADD Location
        </button>
      </div>

        </fieldset>

        <fieldset style={sectionStyle}>
          <legend style={legendStyle}>Villages</legend>
          {current ? (
            <div style={{ maxHeight: '60vh', overflowY: 'auto' }}>

          <button
            type="button"
            style={buttonStyle}
            disabled={busy}
            onClick={() => void openVillagePicker()}
          >
            + ADD Village
          </button>

          {current.villages.length === 0 ? (
            <p>No villages chosen yet.</p>
          ) : (
            <table style={{ ...tableStyle, marginTop: '8px' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Village Name</th>
                  <th style={thStyle}>Code</th>
                  <th style={thStyle}></th>
                </tr>
              </thead>
              <tbody>
                {current.villages.map((village) => (
                  <tr key={village.villageId}>
                    <td style={tdStyle}>{village.name}</td>
                    <td style={tdStyle}>{village.censusCode}</td>
                    <td style={tdStyle}>
                      <button
                        type="button"
                        style={buttonStyle}
                        disabled={busy}
                        onClick={() =>
                          void setVillages(
                            current.villages
                              .filter((item) => item.villageId !== village.villageId)
                              .map((item) => item.villageId),
                            `${village.name} removed.`
                          )
                        }
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
            </div>
          ) : (
            <p>Select a Location.</p>
          )}
        </fieldset>
      </aside>

      {picker === 'location' && (
        <PickerWindow
          title="Location Master"
          rows={locations.filter((row) => !takenLocationIds.has(row.id))}
          columns={[
            { heading: 'Location', value: (row) => row.name },
            { heading: 'Code', value: (row) => row.spsCode },
          ]}
          emptyText="Every Location is already in this Project."
          onPick={(row) => void addLocation(row)}
          onClose={() => setPicker(null)}
        />
      )}

      {picker === 'village' && current && (
        <PickerWindow
          title={`Village Master — ${current.locationName}`}
          rows={villageRows.filter((row) => !chosenIds.has(row.id))}
          columns={[
            { heading: 'Village', value: (row) => row.name },
            { heading: 'Census Code', value: (row) => row.censusCode },
          ]}
          emptyText="No more villages in this Location."
          onPick={(row) => {
            setPicker(null)
            void setVillages(
              [...current.villages.map((item) => item.villageId), row.id],
              `${row.name} added.`
            )
          }}
          onClose={() => setPicker(null)}
        />
      )}
    </div>
  )
}

// ---- Small pieces and styles ------------------------------------------

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: 'grid', gap: '4px', fontSize: '14px' }}>
      <span style={{ fontWeight: 600 }}>{label}</span>
      {children}
    </label>
  )
}

const barStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px',
  alignItems: 'center',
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

const chosenButtonStyle: CSSProperties = {
  ...buttonStyle,
  background: '#D8EEDD',
  borderColor: '#2E7D4F',
  fontWeight: 700,
}

const primaryButtonStyle: CSSProperties = {
  ...buttonStyle,
  background: '#1F6B4A',
  color: '#FFFFFF',
  borderColor: '#1F6B4A',
}

const miniButtonStyle: CSSProperties = {
  ...buttonStyle,
  padding: '2px 6px',
  fontSize: '11px',
}

const linkButtonStyle: CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#0B5A8A',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '14px',
  padding: 0,
  textDecoration: 'underline',
}

const inputStyle: CSSProperties = {
  padding: '7px 9px',
  border: '1px solid #B8D3C2',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '14px',
  boxSizing: 'border-box',
  background: '#FFFFFF',
}

const sectionStyle: CSSProperties = {
  // A fieldset never shrinks below its content unless minWidth is 0; without
  // it a wide grid pushes under the side panel.
  minWidth: 0,
  border: '1px solid #B8D3C2',
  borderRadius: '10px',
  padding: '12px',
  margin: '12px 0',
  background: '#FFFFFF',
}

const legendStyle: CSSProperties = { fontWeight: 700, padding: '0 6px' }

const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
  gap: '12px',
}

const tableStyle: CSSProperties = {
  borderCollapse: 'collapse',
  width: '100%',
  fontSize: '14px',
}

const thStyle: CSSProperties = {
  textAlign: 'left',
  padding: '6px 8px',
  background: '#E4EFE7',
  border: '1px solid #B8D3C2',
  whiteSpace: 'nowrap',
}

const tdStyle: CSSProperties = {
  padding: '6px 8px',
  border: '1px solid #D5E4DA',
  verticalAlign: 'top',
}

const errorStyle: CSSProperties = {
  color: '#B3261E',
  background: '#FDECEA',
  padding: '8px 12px',
  borderRadius: '8px',
}

const okStyle: CSSProperties = {
  color: '#1F5E3A',
  background: '#E6F4EA',
  padding: '8px 12px',
  borderRadius: '8px',
}

const noteStyle: CSSProperties = {
  background: '#FFF6DD',
  padding: '8px 12px',
  borderRadius: '8px',
}

const overlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(23, 58, 50, 0.45)',
  zIndex: 1000,
  display: 'flex',
}

const windowStyle: CSSProperties = {
  background: '#FFFFFF',
  margin: '24px',
  borderRadius: '10px',
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
}

const windowBarStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '10px 12px',
  borderBottom: '1px solid #B8D3C2',
  background: '#E4EFE7',
}
