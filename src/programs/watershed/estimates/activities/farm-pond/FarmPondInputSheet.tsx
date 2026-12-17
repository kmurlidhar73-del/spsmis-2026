import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { FarmPondInputs } from './farmPondInputs'
import { CATCHMENT_WARNING_HA, calculateFarmPond } from './farmPondCalc'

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
  inputs: FarmPondInputs
  onChange: (next: FarmPondInputs) => void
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

export default function FarmPondInputSheet({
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
  const [stoneFilter, setStoneFilter] = useState('')
  const [soilFilter, setSoilFilter] = useState('')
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
  function visibleFor(filter: string, chosenId: string) {
    const text = filter.trim().toLowerCase()

    return tasks.filter(
      (task) =>
        task.id === chosenId ||
        text === '' ||
        `${task.taskNumber} ${task.description}`.toLowerCase().includes(text)
    )
  }

  const visibleStoneTasks = visibleFor(stoneFilter, inputs.transportTaskId)
  const visibleSoilTasks = visibleFor(soilFilter, inputs.soilTransportTaskId)

  function set(key: keyof FarmPondInputs, value: string) {
    onChange({ ...inputs, [key]: value })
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
      soilTransportTaskId: '',
    })
  }

  function chooseSor(sorId: string) {
    setStoneFilter('')
    setSoilFilter('')
    onChange({ ...inputs, sorId, transportTaskId: '', soilTransportTaskId: '' })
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
    (toNumber(inputs.murrumPct) ?? 0) +
    (toNumber(inputs.rockPct) ?? 0)

  if (soilSum > 100) {
    problems.push(
      'Soft + Hard + Murrum + Disintegrated rock cannot be more than 100%.'
    )
  }

  const labourPct = toNumber(inputs.labourPct)

  if (labourPct !== null && labourPct > 100) {
    problems.push('Excavation by labour cannot be more than 100%.')
  }

  const transportPct = toNumber(inputs.transportPct)

  if (transportPct !== null && transportPct > 100) {
    problems.push('Transportation required cannot be more than 100%.')
  }

  const soilTransportPct = toNumber(inputs.soilTransportPct)

  if (soilTransportPct !== null && soilTransportPct > 100) {
    problems.push('Soil transportation required cannot be more than 100%.')
  }

  const catchment = toNumber(inputs.catchmentHa)
  const catchmentWarning =
    catchment !== null && catchment > CATCHMENT_WARNING_HA

  const result = calculateFarmPond(inputs)
  const dickensReady =
    inputs.catchmentHa.trim() !== '' && inputs.dickensC.trim() !== ''
  const weirReady = dickensReady && inputs.flowHeight.trim() !== ''
  const shapeReady =
    inputs.topLength.trim() !== '' &&
    inputs.topWidth.trim() !== '' &&
    inputs.depth.trim() !== '' &&
    inputs.sideSlope.trim() !== ''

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
            id="fp-project"
            label="Project"
            value={inputs.projectName}
            onChange={(value) => set('projectName', value)}
          />
          <TextField
            id="fp-work"
            label="Name of work"
            value={inputs.workName}
            onChange={(value) => set('workName', value)}
          />
          <ReadOnly
            label="Location"
            value={`${locationName} (${locationSpsCode})`}
          />

          <SelectField
            id="fp-village"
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
            id="fp-khasra"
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
            id="fp-funder"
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
            id="fp-lat"
            label="Latitude"
            unit="decimal degrees"
            value={inputs.latitude}
            onChange={(value) => set('latitude', value)}
            allowNegative
          />
          <NumberField
            id="fp-lng"
            label="Longitude"
            unit="decimal degrees"
            value={inputs.longitude}
            onChange={(value) => set('longitude', value)}
            allowNegative
          />

          <SelectField
            id="fp-sor"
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

      {/* ---------------- Basic Detail: weir design ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Basic Detail</legend>
        <div style={gridStyle}>
          <NumberField
            id="fp-catchment"
            label="Catchment area"
            unit="ha"
            value={inputs.catchmentHa}
            onChange={(value) => set('catchmentHa', value)}
          />
          <NumberField
            id="fp-dickens"
            label="Dicken's coefficient (C)"
            value={inputs.dickensC}
            onChange={(value) => set('dickensC', value)}
          />
          <NumberField
            id="fp-flow-height"
            label="Height of flow over weir (h)"
            unit="m"
            value={inputs.flowHeight}
            onChange={(value) => set('flowHeight', value)}
          />
          <ReadOnly
            label="Peak discharge, Dicken's formula Q = C x A^3/4 (automatic)"
            value={
              dickensReady ? `${result.hydraulic.peakDischarge} cumec` : ''
            }
          />
          <ReadOnly
            label="Length of weir, L = Q / (1.84 x h^3/2) (automatic)"
            value={weirReady ? `${result.hydraulic.weirLength} m` : ''}
          />
          <ReadOnly
            label="Length of outlet, weir length rounded up to 0.50 (automatic)"
            value={weirReady ? `${result.hydraulic.outletLength} m` : ''}
          />
        </div>
        {catchmentWarning && (
          <p role="status" style={warningStyle}>
            Catchment area is more than {CATCHMENT_WARNING_HA} ha. Please check
            the site: a dugout farm pond is meant for a small catchment.
          </p>
        )}
      </fieldset>

      {/* ---------------- Size of the pond ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Size of Farm Pond</legend>
        <div style={gridStyle}>
          <NumberField
            id="fp-top-length"
            label="Top length of Farm Pond"
            unit="m"
            value={inputs.topLength}
            onChange={(value) => set('topLength', value)}
          />
          <NumberField
            id="fp-top-width"
            label="Top width of Farm Pond"
            unit="m"
            value={inputs.topWidth}
            onChange={(value) => set('topWidth', value)}
          />
          <NumberField
            id="fp-depth"
            label="Depth of Farm Pond"
            unit="m"
            value={inputs.depth}
            onChange={(value) => set('depth', value)}
          />
          <NumberField
            id="fp-slope"
            label="Side slope (V:H) 1 :"
            value={inputs.sideSlope}
            onChange={(value) => set('sideSlope', value)}
          />
          <ReadOnly
            label="Bottom length (automatic)"
            value={shapeReady ? `${result.bottomLength} m` : ''}
          />
          <ReadOnly
            label="Bottom width (automatic)"
            value={shapeReady ? `${result.bottomWidth} m` : ''}
          />
        </div>
      </fieldset>

      {/* ---------------- Excavation: labour and machine ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Excavation: labour and machine</legend>
        <div style={gridStyle}>
          <NumberField
            id="fp-deduction"
            label="Deduction quantity due to undulation / other excavation"
            unit="cum"
            value={inputs.deduction}
            onChange={(value) => set('deduction', value)}
          />
          <NumberField
            id="fp-labour"
            label="Excavation by labour"
            unit="%"
            value={inputs.labourPct}
            onChange={(value) => set('labourPct', value)}
          />
          <ReadOnly
            label="Excavation by machine (automatic)"
            value={
              labourPct !== null && labourPct <= 100
                ? `${Number((100 - labourPct).toFixed(2))} %`
                : ''
            }
          />
        </div>
        <p style={{ ...hintStyle, margin: '10px 0 8px', color: '#64756D' }}>
          Soil type of the labour excavation (% based on field survey). The
          five types together make 100%.
        </p>
        <div style={gridStyle}>
          <NumberField
            id="fp-soft"
            label="In soft soil / ordinary soil"
            unit="%"
            value={inputs.softPct}
            onChange={(value) => set('softPct', value)}
          />
          <NumberField
            id="fp-hard"
            label="In hard soil"
            unit="%"
            value={inputs.hardPct}
            onChange={(value) => set('hardPct', value)}
          />
          <NumberField
            id="fp-murrum"
            label="In murrum"
            unit="%"
            value={inputs.murrumPct}
            onChange={(value) => set('murrumPct', value)}
          />
          <NumberField
            id="fp-rock"
            label="In disintegrated rock"
            unit="%"
            value={inputs.rockPct}
            onChange={(value) => set('rockPct', value)}
          />
          <ReadOnly
            label="In hard rock requiring blasting (automatic)"
            value={
              soilSum <= 100 ? `${Number((100 - soilSum).toFixed(2))} %` : ''
            }
          />
        </div>
      </fieldset>

      {/* ---------------- Dressing of bund ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Dressing of bund</legend>
        <div style={gridStyle}>
          <NumberField
            id="fp-bund-length"
            label="Length of bund"
            unit="m"
            value={inputs.bundLength}
            onChange={(value) => set('bundLength', value)}
          />
          <NumberField
            id="fp-dressing-width"
            label="Bund dressing width"
            unit="m"
            value={inputs.dressingWidth}
            onChange={(value) => set('dressingWidth', value)}
          />
          <NumberField
            id="fp-dressing-thickness"
            label="Dressing thickness"
            unit="m"
            value={inputs.dressingThickness}
            onChange={(value) => set('dressingThickness', value)}
          />
        </div>
      </fieldset>

      {/* ---------------- Soil transportation and extra lift ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Soil transportation and extra lift</legend>
        <div style={transportGridStyle}>
          <NumberField
            id="fp-soil-lead"
            label="Lead"
            unit="km"
            value={inputs.soilLeadKm}
            onChange={(value) => set('soilLeadKm', value)}
          />
          <NumberField
            id="fp-soil-pct"
            label="Soil transportation required"
            unit="%"
            value={inputs.soilTransportPct}
            onChange={(value) => set('soilTransportPct', value)}
          />
          <TextField
            id="fp-soil-filter"
            label="Find soil transportation task (type to filter)"
            value={soilFilter}
            onChange={setSoilFilter}
            disabled={!inputs.sorId}
          />
          <SelectField
            id="fp-soil-task"
            label="Soil transportation task (from the chosen SOR)"
            value={inputs.soilTransportTaskId}
            onChange={(value) => set('soilTransportTaskId', value)}
            placeholder={inputs.sorId ? 'Select task' : 'Select SOR first'}
            disabled={!inputs.sorId}
            options={taskOptions(visibleSoilTasks)}
            hint={
              inputs.sorId && tasks.length === 0
                ? 'This SOR has no tasks yet. Add them in SOR Task Master.'
                : undefined
            }
          />
        </div>
        <div style={{ ...gridStyle, marginTop: '14px' }}>
          <NumberField
            id="fp-lift1"
            label="Lift 1.5 to 3 m (share of net excavation)"
            unit="%"
            value={inputs.lift1Pct}
            onChange={(value) => set('lift1Pct', value)}
          />
          <NumberField
            id="fp-lift2"
            label="Lift 3 to 4.5 m (share of net excavation)"
            unit="%"
            value={inputs.lift2Pct}
            onChange={(value) => set('lift2Pct', value)}
          />
        </div>
      </fieldset>

      {/* ---------------- Inlet and outlet ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Inlet and outlet</legend>
        <div style={gridStyle}>
          <NumberField
            id="fp-inlet-length"
            label="Length of inlet"
            unit="m"
            value={inputs.inletLength}
            onChange={(value) => set('inletLength', value)}
          />
          <NumberField
            id="fp-inlet-width"
            label="Width of inlet"
            unit="m"
            value={inputs.inletWidth}
            onChange={(value) => set('inletWidth', value)}
          />
          <NumberField
            id="fp-inlet-depth"
            label="Depth of inlet"
            unit="m"
            value={inputs.inletDepth}
            onChange={(value) => set('inletDepth', value)}
          />
          <ReadOnly
            label="Length of outlet (from Dicken's formula, automatic)"
            value={weirReady ? `${result.hydraulic.outletLength} m` : ''}
          />
          <NumberField
            id="fp-outlet-width"
            label="Width of outlet"
            unit="m"
            value={inputs.outletWidth}
            onChange={(value) => set('outletWidth', value)}
          />
          <NumberField
            id="fp-outlet-depth"
            label="Depth of outlet"
            unit="m"
            value={inputs.outletDepth}
            onChange={(value) => set('outletDepth', value)}
          />
        </div>
        <p style={{ ...hintStyle, margin: '10px 0 0', color: '#64756D' }}>
          15% extra stone is added for both side extensions of the inlet and
          the outlet.
        </p>
      </fieldset>

      {/* ---------------- Stone pitching at bund ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Stone pitching at bund</legend>
        <div style={gridStyle}>
          <NumberField
            id="fp-pitch-length"
            label="Length of stone pitching"
            unit="m"
            value={inputs.pitchLength}
            onChange={(value) => set('pitchLength', value)}
          />
          <NumberField
            id="fp-pitch-height"
            label="Height of stone pitching"
            unit="m"
            value={inputs.pitchHeight}
            onChange={(value) => set('pitchHeight', value)}
          />
          <NumberField
            id="fp-pitch-thickness"
            label="Thickness of stone pitching"
            unit="m"
            value={inputs.pitchThickness}
            onChange={(value) => set('pitchThickness', value)}
          />
        </div>
      </fieldset>

      {/* ---------------- Lead and transportation of stone ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Lead and transportation of stone</legend>
        <div style={transportGridStyle}>
          <NumberField
            id="fp-lead"
            label="Lead"
            unit="km"
            value={inputs.leadKm}
            onChange={(value) => set('leadKm', value)}
          />
          <NumberField
            id="fp-transport-pct"
            label="Transportation required"
            unit="%"
            value={inputs.transportPct}
            onChange={(value) => set('transportPct', value)}
          />
          <TextField
            id="fp-task-filter"
            label="Find transportation task (type to filter)"
            value={stoneFilter}
            onChange={setStoneFilter}
            disabled={!inputs.sorId}
          />
          <SelectField
            id="fp-task"
            label="Transportation task (from the chosen SOR)"
            value={inputs.transportTaskId}
            onChange={(value) => set('transportTaskId', value)}
            placeholder={inputs.sorId ? 'Select task' : 'Select SOR first'}
            disabled={!inputs.sorId}
            options={taskOptions(visibleStoneTasks)}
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

function taskOptions(list: SorTask[]) {
  return list.map((task) => ({
    value: task.id,
    label: `${task.taskNumber} — ${task.description.slice(0, 80)}${
      task.description.length > 80 ? '…' : ''
    } (${task.unit})${task.rate === null ? ' — rate not filled' : ''}`,
  }))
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

const warningStyle: CSSProperties = {
  margin: '12px 0 0',
  padding: '10px 14px',
  background: '#FFF8E1',
  border: '1px solid #E8D48A',
  borderRadius: '8px',
  fontSize: '14px',
  color: '#6B4E00',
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
