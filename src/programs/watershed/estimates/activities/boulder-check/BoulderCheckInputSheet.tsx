import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { BoulderCheckInputs } from './boulderCheckInputs'
import { emptyReadingRow } from './boulderCheckInputs'
import { readingPoints } from './boulderCheckCalc'
import { round2 } from '../../components/rounding'

// Input Sheet: the only sheet the field staff fill in.
// Village, Khasra, Funding Agency, SOR and the transportation task are
// chosen from the masters. Panchayat, Block and Landowner fill in
// automatically and cannot be edited.

type Village = {
  id: string
  name: string
  panchayatId: string
}

type Panchayat = {
  id: string
  name: string
  districtId: string
  districtName: string
  blockName: string
}

type LandRecord = {
  id: string
  villageId: string
  landType: string
  khasraNo: string | null
  landOwner: string
}

type Funder = {
  id: string
  name: string
}

type Sor = {
  id: string
  spsCode: string
  appliedDate: string
  districtId: string
  taskCount: number
}

type SorTask = {
  id: string
  taskNumber: string
  description: string
  unit: string
  rate: string | null
}

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: BoulderCheckInputs
  onChange: (next: BoulderCheckInputs) => void
}

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(body?.message || 'Request failed. Please try again.')
  }

  if (body === null) {
    throw new Error('The server returned an invalid response.')
  }

  return body as T
}

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function BoulderCheckInputSheet({
  locationId,
  locationName,
  locationSpsCode,
  inputs,
  onChange,
}: Props) {
  const [villages, setVillages] = useState<Village[]>([])
  const [panchayats, setPanchayats] = useState<Panchayat[]>([])
  const [landRecords, setLandRecords] = useState<LandRecord[]>([])
  const [funders, setFunders] = useState<Funder[]>([])
  const [sors, setSors] = useState<Sor[]>([])
  const [taskList, setTaskList] = useState<{
    sorId: string
    rows: SorTask[]
  }>({ sorId: '', rows: [] })
  const [taskFilter, setTaskFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const location = encodeURIComponent(locationId)

    async function load() {
      const get = <T,>(url: string) =>
        fetch(url, { signal: controller.signal }).then((response) =>
          readResponse<T>(response)
        )

      try {
        const [
          villageRows,
          panchayatRows,
          landRows,
          funderRows,
          sorRows,
        ] = await Promise.all([
          get<Village[]>(`/api/locations/${location}/villages`),
          get<Panchayat[]>(`/api/locations/${location}/panchayats`),
          get<LandRecord[]>(
            `/api/watershed/land-records?locationId=${location}`
          ),
          get<Funder[]>('/api/funders'),
          get<Sor[]>('/api/watershed/sor-entries'),
        ])

        if (controller.signal.aborted) return

        setVillages(villageRows)
        setPanchayats(panchayatRows)
        setLandRecords(landRows)
        setFunders(funderRows)
        setSors(sorRows)
      } catch (loadError) {
        if (controller.signal.aborted) return

        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load the Input Sheet lists.'
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()

    return () => controller.abort()
  }, [locationId])

  // Load the tasks of the chosen SOR (for the transportation task).
  useEffect(() => {
    if (!inputs.sorId) return

    const controller = new AbortController()

    fetch(
      `/api/watershed/sor-entries/${encodeURIComponent(inputs.sorId)}/tasks`,
      { signal: controller.signal }
    )
      .then((response) => readResponse<SorTask[]>(response))
      .then((rows) => {
        if (!controller.signal.aborted) {
          setTaskList({ sorId: inputs.sorId, rows })
        }
      })
      .catch((taskError) => {
        if (controller.signal.aborted) return

        setError(
          taskError instanceof Error
            ? taskError.message
            : 'Unable to load SOR tasks.'
        )
      })

    return () => controller.abort()
  }, [inputs.sorId])

  const village = villages.find((item) => item.id === inputs.villageId)
  const panchayat = village
    ? panchayats.find((item) => item.id === village.panchayatId)
    : undefined

  const khasraList = landRecords.filter(
    (item) =>
      item.villageId === inputs.villageId &&
      item.landType !== 'forest' &&
      item.khasraNo
  )

  const landRecord = khasraList.find(
    (item) => item.id === inputs.landRecordId
  )

  // SORs are per District: show only the District of the chosen village.
  const districtSors = panchayat
    ? sors.filter((item) => item.districtId === panchayat.districtId)
    : []

  const tasks = taskList.sorId === inputs.sorId ? taskList.rows : []
  const filterText = taskFilter.trim().toLowerCase()
  const visibleTasks = tasks.filter(
    (task) =>
      task.id === inputs.transportTaskId ||
      filterText === '' ||
      `${task.taskNumber} ${task.description}`
        .toLowerCase()
        .includes(filterText)
  )

  function set(
    key: Exclude<keyof BoulderCheckInputs, 'readings'>,
    value: string
  ) {
    onChange({ ...inputs, [key]: value })
  }

  // ---- Measurement Sheet rows ----
  function setReading(
    index: number,
    key: 'chainage' | 'height',
    value: string
  ) {
    onChange({
      ...inputs,
      readings: inputs.readings.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row
      ),
    })
  }

  function addReading() {
    onChange({ ...inputs, readings: [...inputs.readings, { ...emptyReadingRow }] })
  }

  function removeReading(index: number) {
    onChange({
      ...inputs,
      readings: inputs.readings.filter((_, rowIndex) => rowIndex !== index),
    })
  }

  function chooseVillage(villageId: string) {
    const chosen = villages.find((item) => item.id === villageId)
    const chosenPanchayat = chosen
      ? panchayats.find((item) => item.id === chosen.panchayatId)
      : undefined

    // Default SOR: the latest one already applied for this District.
    const today = new Date().toLocaleDateString('en-CA')
    const options = chosenPanchayat
      ? sors.filter((item) => item.districtId === chosenPanchayat.districtId)
      : []
    const defaultSor =
      options.find((item) => item.appliedDate <= today) ?? options[0]

    onChange({
      ...inputs,
      villageId,
      landRecordId: '',
      sorId: defaultSor?.id ?? '',
      transportTaskId: '',
    })
  }

  function chooseSor(sorId: string) {
    setTaskFilter('')
    onChange({ ...inputs, sorId, transportTaskId: '' })
  }

  // ---- Checks shown to the staff while they type --------------------
  const problems: string[] = []

  const latitude = toNumber(inputs.latitude)
  const longitude = toNumber(inputs.longitude)

  if (latitude !== null && (latitude < -90 || latitude > 90)) {
    problems.push('Latitude must be between -90 and 90 (decimal degrees).')
  }

  if (longitude !== null && (longitude < -180 || longitude > 180)) {
    problems.push('Longitude must be between -180 and 180 (decimal degrees).')
  }

  const soilSum =
    (toNumber(inputs.softPct) ?? 0) +
    (toNumber(inputs.hardPct) ?? 0) +
    (toNumber(inputs.murrumPct) ?? 0)

  if (soilSum > 100) {
    problems.push('Soft + Hard + Murrum soil cannot be more than 100%.')
  }

  const transportPct = toNumber(inputs.transportPct)

  if (transportPct !== null && transportPct > 100) {
    problems.push('Transportation required cannot be more than 100%.')
  }

  const readings = readingPoints(inputs)

  if (readings.problem) {
    problems.push(`Measurement Sheet: ${readings.problem}`)
  }

  // Size of the Boulder Check, taken from the Measurement Sheet.
  const checkLength =
    readings.points.length >= 2
      ? round2(
          readings.points[readings.points.length - 1].chainage -
            readings.points[0].chainage
        )
      : null
  const checkHeight =
    readings.points.length >= 1
      ? Math.max(...readings.points.map((point) => point.height))
      : null

  if (loading) return <p role="status">Loading Input Sheet…</p>

  return (
    <div>
      {error && (
        <p role="alert" style={errorStyle}>
          {error}
        </p>
      )}

      <p style={noteStyle}>
        Fill in this sheet only. Basic Detail, Quantity Sheet, Abstract and
        Drawing are generated from it. Saving is added in a later step.
      </p>

      {/* ---------------- Basic details ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Basic details</legend>
        <div style={gridStyle}>
          <TextField
            id="bc-project"
            label="Project"
            value={inputs.projectName}
            onChange={(value) => set('projectName', value)}
          />
          <TextField
            id="bc-work"
            label="Name of work"
            value={inputs.workName}
            onChange={(value) => set('workName', value)}
          />
          <ReadOnly
            label="Location"
            value={`${locationName} (${locationSpsCode})`}
          />

          <SelectField
            id="bc-village"
            label="Village"
            value={inputs.villageId}
            onChange={chooseVillage}
            placeholder="Select village"
            options={villages.map((item) => ({
              value: item.id,
              label: item.name,
            }))}
            hint={
              villages.length === 0
                ? 'No villages yet. Add them in Location → Masters → Village Master.'
                : undefined
            }
          />
          <ReadOnly label="Panchayat" value={panchayat?.name ?? ''} />
          <ReadOnly label="Block" value={panchayat?.blockName ?? ''} />

          <SelectField
            id="bc-khasra"
            label="Survey / Khasra number"
            value={inputs.landRecordId}
            onChange={(value) => set('landRecordId', value)}
            placeholder={
              inputs.villageId ? 'Select Khasra' : 'Select village first'
            }
            disabled={!inputs.villageId}
            options={khasraList.map((item) => ({
              value: item.id,
              label: item.khasraNo ?? '',
            }))}
            hint={
              inputs.villageId && khasraList.length === 0
                ? 'No Khasra for this village. Add it in Land Record Master.'
                : undefined
            }
          />
          <ReadOnly label="Farmer / Landowner" value={landRecord?.landOwner ?? ''} />

          <SelectField
            id="bc-funder"
            label="Funding agency"
            value={inputs.funderId}
            onChange={(value) => set('funderId', value)}
            placeholder="Select funding agency"
            options={funders.map((item) => ({
              value: item.id,
              label: item.name,
            }))}
          />

          <NumberField
            id="bc-lat"
            label="Latitude"
            unit="decimal degrees"
            value={inputs.latitude}
            onChange={(value) => set('latitude', value)}
            allowNegative
          />
          <NumberField
            id="bc-lng"
            label="Longitude"
            unit="decimal degrees"
            value={inputs.longitude}
            onChange={(value) => set('longitude', value)}
            allowNegative
          />

          <SelectField
            id="bc-sor"
            label="SOR"
            value={inputs.sorId}
            onChange={chooseSor}
            placeholder={
              inputs.villageId ? 'Select SOR' : 'Select village first'
            }
            disabled={!inputs.villageId}
            options={districtSors.map((item) => ({
              value: item.id,
              label: `${item.spsCode} — applied ${item.appliedDate}`,
            }))}
            hint={
              inputs.villageId && districtSors.length === 0
                ? `No SOR for ${panchayat?.districtName ?? 'this district'}. Add it in SOR Master (Admin View → Watershed).`
                : undefined
            }
          />
        </div>
      </fieldset>

      {/* ---------------- Measurement Sheet ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Measurement Sheet (cross section of the nala)</legend>
        <p style={{ ...hintStyle, margin: '0 0 10px', color: '#64756D' }}>
          Add one row for each reading taken in the field: the chainage
          (distance from the start of the cross section) and the height of
          the Boulder Check at that point. Chainage must increase row by row.
        </p>

        <table style={readingTableStyle}>
          <thead>
            <tr>
              <th style={readingThStyle}>Sr. No.</th>
              <th style={readingThStyle}>Chainage (m)</th>
              <th style={readingThStyle}>Height (m)</th>
              <th style={readingThStyle}></th>
            </tr>
          </thead>
          <tbody>
            {inputs.readings.map((row, index) => (
              <tr key={index}>
                <td style={readingTdStyle}>{index + 1}</td>
                <td style={readingTdStyle}>
                  <input
                    aria-label={`Chainage of reading ${index + 1}`}
                    type="text"
                    inputMode="decimal"
                    value={row.chainage}
                    onChange={(event) => {
                      if (/^\d*\.?\d*$/.test(event.target.value)) {
                        setReading(index, 'chainage', event.target.value)
                      }
                    }}
                    style={inputStyle}
                  />
                </td>
                <td style={readingTdStyle}>
                  <input
                    aria-label={`Height of reading ${index + 1}`}
                    type="text"
                    inputMode="decimal"
                    value={row.height}
                    onChange={(event) => {
                      if (/^\d*\.?\d*$/.test(event.target.value)) {
                        setReading(index, 'height', event.target.value)
                      }
                    }}
                    style={inputStyle}
                  />
                </td>
                <td style={readingTdStyle}>
                  <button
                    type="button"
                    style={removeButtonStyle}
                    onClick={() => removeReading(index)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
            {inputs.readings.length === 0 && (
              <tr>
                <td style={readingTdStyle} colSpan={4}>
                  No readings yet. Press “Add row”.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <button type="button" style={addButtonStyle} onClick={addReading}>
          + Add row
        </button>

        <div style={{ ...gridStyle, marginTop: '16px' }}>
          <ReadOnly
            label="Length of Boulder Check (automatic)"
            value={checkLength === null ? '' : `${checkLength} m`}
          />
          <ReadOnly
            label="Height of Boulder Check (highest point, automatic)"
            value={checkHeight === null ? '' : `${checkHeight} m`}
          />
        </div>
      </fieldset>

      {/* ---------------- Boulder Check ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Boulder Check (filled one time)</legend>
        <div style={gridStyle}>
          <NumberField
            id="bc-area"
            label="Area for treatment"
            unit="ha"
            value={inputs.areaHa}
            onChange={(value) => set('areaHa', value)}
          />
          <NumberField
            id="bc-top"
            label="Top width of Boulder Check"
            unit="m"
            value={inputs.topWidth}
            onChange={(value) => set('topWidth', value)}
          />
          <NumberField
            id="bc-us"
            label="Upstream (US) side slope (V:H), 1 :"
            unit="horizontal per 1 m height"
            value={inputs.usSlope}
            onChange={(value) => set('usSlope', value)}
          />
          <NumberField
            id="bc-ds"
            label="Downstream (DS) side slope (V:H), 1 :"
            unit="horizontal per 1 m height"
            value={inputs.dsSlope}
            onChange={(value) => set('dsSlope', value)}
          />
          <NumberField
            id="bc-fdepth"
            label="Depth of foundation trench"
            unit="m"
            value={inputs.foundationDepth}
            onChange={(value) => set('foundationDepth', value)}
          />
          <NumberField
            id="bc-fwidth"
            label="Width of foundation trench"
            unit="m"
            value={inputs.foundationWidth}
            onChange={(value) => set('foundationWidth', value)}
          />
          <NumberField
            id="bc-number"
            label="Number of Boulder Checks"
            value={inputs.numberOfChecks}
            onChange={(value) => set('numberOfChecks', value)}
          />
        </div>
        <p style={{ ...hintStyle, margin: '10px 0 0', color: '#64756D' }}>
          A foundation trench is dug on both sides, upstream and downstream, to
          fix the boulders in place against flood. So the excavation is worked
          out for two trenches.
        </p>
      </fieldset>

      {/* ---------------- Soil type of the foundation ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Soil type of the foundation excavation</legend>
        <p style={{ ...hintStyle, margin: '0 0 8px', color: '#64756D' }}>
          % based on field survey. The four types together make 100%.
        </p>
        <div style={gridStyle}>
          <NumberField
            id="bc-soft"
            label="In soft soil / ordinary soil"
            unit="%"
            value={inputs.softPct}
            onChange={(value) => set('softPct', value)}
          />
          <NumberField
            id="bc-hard"
            label="In hard soil"
            unit="%"
            value={inputs.hardPct}
            onChange={(value) => set('hardPct', value)}
          />
          <NumberField
            id="bc-murrum"
            label="In murrum"
            unit="%"
            value={inputs.murrumPct}
            onChange={(value) => set('murrumPct', value)}
          />
          <ReadOnly
            label="In disintegrated rock (automatic)"
            value={
              soilSum <= 100 ? `${Number((100 - soilSum).toFixed(2))} %` : ''
            }
          />
        </div>
      </fieldset>

      {/* ---------------- Lead and transportation ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Lead and transportation</legend>
        <div style={transportGridStyle}>
          <NumberField
            id="bc-lead"
            label="Lead"
            unit="km"
            value={inputs.leadKm}
            onChange={(value) => set('leadKm', value)}
          />
          <NumberField
            id="bc-transport-pct"
            label="Transportation required"
            unit="%"
            value={inputs.transportPct}
            onChange={(value) => set('transportPct', value)}
          />
          <TextField
            id="bc-task-filter"
            label="Find transportation task (type to filter)"
            value={taskFilter}
            onChange={setTaskFilter}
            disabled={!inputs.sorId}
          />
          <SelectField
            id="bc-task"
            label="Transportation task (from the chosen SOR)"
            value={inputs.transportTaskId}
            onChange={(value) => set('transportTaskId', value)}
            placeholder={
              inputs.sorId ? 'Select task' : 'Select SOR first'
            }
            disabled={!inputs.sorId}
            options={visibleTasks.map((task) => ({
              value: task.id,
              label: `${task.taskNumber} — ${task.description.slice(0, 80)}${
                task.description.length > 80 ? '…' : ''
              } (${task.unit})${task.rate === null ? ' — rate not filled' : ''}`,
            }))}
            hint={
              inputs.sorId && tasks.length === 0
                ? 'This SOR has no tasks yet. Add them in SOR Task Master.'
                : undefined
            }
          />
        </div>
      </fieldset>

      {problems.length > 0 && (
        <ul role="alert" style={problemListStyle}>
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ---- small field components -------------------------------------------

function TextField({
  id,
  label,
  value,
  onChange,
  disabled,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  return (
    <div style={fieldStyle}>
      <label htmlFor={id} style={labelStyle}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        style={inputStyle}
      />
    </div>
  )
}

function NumberField({
  id,
  label,
  unit,
  value,
  onChange,
  allowNegative,
}: {
  id: string
  label: string
  unit?: string
  value: string
  onChange: (value: string) => void
  allowNegative?: boolean
}) {
  const pattern = allowNegative ? /^-?\d*\.?\d*$/ : /^\d*\.?\d*$/

  return (
    <div style={fieldStyle}>
      <label htmlFor={id} style={labelStyle}>
        {label}
        {unit && <span style={unitStyle}> ({unit})</span>}
      </label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(event) => {
          if (pattern.test(event.target.value)) {
            onChange(event.target.value)
          }
        }}
        style={inputStyle}
      />
    </div>
  )
}

function SelectField({
  id,
  label,
  value,
  onChange,
  placeholder,
  options,
  disabled,
  hint,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  options: { value: string; label: string }[]
  disabled?: boolean
  hint?: string
}) {
  return (
    <div style={fieldStyle}>
      <label htmlFor={id} style={labelStyle}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        style={inputStyle}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && <span style={hintStyle}>{hint}</span>}
    </div>
  )
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div style={fieldStyle}>
      <span style={labelStyle}>{label}</span>
      <div style={readOnlyStyle}>{value || '—'}</div>
    </div>
  )
}

const noteStyle: CSSProperties = {
  margin: '0 0 16px',
  padding: '10px 14px',
  background: '#FFF8E1',
  border: '1px solid #E8D48A',
  borderRadius: '8px',
  fontSize: '14px',
}

const sectionStyle: CSSProperties = {
  margin: '0 0 20px',
  padding: '16px 18px 18px',
  background: '#FFFFFF',
  border: '1px solid #B8C4BE',
  borderRadius: '8px',
}

const legendStyle: CSSProperties = {
  padding: '0 8px',
  fontWeight: 700,
}

const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
  gap: '14px 20px',
}

// Lead, transportation % and the task fit in one row (narrower columns).
const transportGridStyle: CSSProperties = {
  ...gridStyle,
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
}

const fieldStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
}

const labelStyle: CSSProperties = {
  flexGrow: 1,
  fontSize: '13px',
  fontWeight: 700,
}

const unitStyle: CSSProperties = {
  fontWeight: 400,
  color: '#64756D',
}

const inputStyle: CSSProperties = {
  padding: '9px 10px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #AAB9B0',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '15px',
}

const readOnlyStyle: CSSProperties = {
  padding: '9px 10px',
  background: '#EEF1EF',
  color: '#173A32',
  border: '1px solid #D5DCD8',
  borderRadius: '6px',
  fontSize: '15px',
  minHeight: '20px',
}

const hintStyle: CSSProperties = {
  margin: '4px 0 0',
  fontSize: '12px',
  color: '#8A5A00',
}

const errorStyle: CSSProperties = {
  padding: '12px 14px',
  background: '#FDECEA',
  border: '1px solid #E5A5A0',
  borderRadius: '8px',
  color: '#8A1C14',
}

const problemListStyle: CSSProperties = {
  margin: 0,
  padding: '12px 14px 12px 32px',
  background: '#FDECEA',
  border: '1px solid #E5A5A0',
  borderRadius: '8px',
  color: '#8A1C14',
  fontSize: '14px',
}

const readingTableStyle: CSSProperties = {
  width: '100%',
  maxWidth: '560px',
  borderCollapse: 'collapse',
  fontSize: '14px',
}

const readingThStyle: CSSProperties = {
  padding: '6px 8px',
  textAlign: 'left',
  background: '#E4EAE7',
  borderBottom: '1px solid #8C9A94',
  fontSize: '12px',
}

const readingTdStyle: CSSProperties = {
  padding: '4px 8px',
  borderBottom: '1px solid #E3E8E5',
}

const addButtonStyle: CSSProperties = {
  marginTop: '10px',
  padding: '8px 14px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #226C50',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '14px',
  fontWeight: 700,
  cursor: 'pointer',
}

const removeButtonStyle: CSSProperties = {
  padding: '6px 10px',
  background: '#FFFFFF',
  color: '#8A1C14',
  border: '1px solid #E5A5A0',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '13px',
  cursor: 'pointer',
}
