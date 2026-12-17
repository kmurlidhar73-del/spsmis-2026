import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { EarthenDamInputs, LevelRow } from './earthenDamInputs'
import { emptyLevelRow } from './earthenDamInputs'
import {
  TRENCH_DEPTH_PCT,
  WATER_FACTOR,
  calculateEarthenDam,
  roundUpHalf,
} from './earthenDamCalc'

// Input Sheet: the only sheet the field staff fill in.
// Village, Khasra, Funding Agency, SOR and the transportation tasks are
// chosen from the masters. Panchayat, Block and Landowner fill in
// automatically and cannot be edited.
// A box marked "Adopted" is for a value that comes from a formula: the
// calculated (designed) value is shown, and the value typed in Adopted
// (when filled) is the one used everywhere.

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
  inputs: EarthenDamInputs
  onChange: (next: EarthenDamInputs) => void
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

type TaskKey = 'clayTaskId' | 'leadTaskId' | 'stoneTaskId'

export default function EarthenDamInputSheet({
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
  const [filters, setFilters] = useState<Record<TaskKey, string>>({
    clayTaskId: '',
    leadTaskId: '',
    stoneTaskId: '',
  })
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
        const [villageRows, panchayatRows, landRows, funderRows, sorRows] =
          await Promise.all([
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

  // Load the tasks of the chosen SOR (for the transportation tasks).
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

  const landRecord = khasraList.find((item) => item.id === inputs.landRecordId)

  // SORs are per District: show only the District of the chosen village.
  const districtSors = panchayat
    ? sors.filter((item) => item.districtId === panchayat.districtId)
    : []

  const tasks = taskList.sorId === inputs.sorId ? taskList.rows : []

  function visibleFor(key: TaskKey) {
    const text = filters[key].trim().toLowerCase()
    const chosenId = inputs[key]

    return tasks.filter(
      (task) =>
        task.id === chosenId ||
        text === '' ||
        `${task.taskNumber} ${task.description}`.toLowerCase().includes(text)
    )
  }

  function set(key: keyof EarthenDamInputs, value: string) {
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
      clayTaskId: '',
      leadTaskId: '',
      stoneTaskId: '',
    })
  }

  function chooseSor(sorId: string) {
    setFilters({ clayTaskId: '', leadTaskId: '', stoneTaskId: '' })
    onChange({
      ...inputs,
      sorId,
      clayTaskId: '',
      leadTaskId: '',
      stoneTaskId: '',
    })
  }

  // ---- Level book rows ----
  function setReading(index: number, key: keyof LevelRow, value: string) {
    onChange({
      ...inputs,
      levelRows: inputs.levelRows.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row
      ),
    })
  }

  function addReading() {
    onChange({ ...inputs, levelRows: [...inputs.levelRows, { ...emptyLevelRow }] })
  }

  function removeReading(index: number) {
    onChange({
      ...inputs,
      levelRows: inputs.levelRows.filter((_, rowIndex) => rowIndex !== index),
    })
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

  const sum = (...keys: (keyof EarthenDamInputs)[]) =>
    keys.reduce((total, key) => total + (toNumber(String(inputs[key])) ?? 0), 0)

  const trenchSoil = sum('trenchSoftPct', 'trenchHardPct', 'trenchMurrumPct')
  const embSoil = sum('embSoftPct', 'embHardPct', 'embMurrumPct')
  const exitSoil = sum('exitSoftPct', 'exitHardPct', 'exitMurrumPct')
  const lifts = sum('lift1Pct', 'lift2Pct', 'lift3Pct', 'lift4Pct')

  if (trenchSoil > 100) problems.push('Puddle trench: soft + hard + murrum cannot be more than 100%.')
  if (embSoil > 100) problems.push('Embankment: soft + hard + murrum cannot be more than 100%.')
  if (exitSoil > 100) problems.push('Exit weir: soft + hard + murrum cannot be more than 100%.')
  if (lifts > 100) problems.push('The four lifts together cannot be more than 100%.')

  for (const [key, label] of [
    ['leadPct', 'Extra lead required'],
    ['clayPct', 'Clay transportation required'],
    ['stonePct', 'Stone transportation required'],
    ['trenchDepthPctAdopted', 'Adopted depth of puddle trench'],
  ] as [keyof EarthenDamInputs, string][]) {
    const value = toNumber(String(inputs[key]))

    if (value !== null && value > 100) problems.push(`${label} cannot be more than 100%.`)
  }

  const chainages = inputs.levelRows
    .map((row) => toNumber(row.chainage))
    .filter((value): value is number => value !== null)

  chainages.forEach((value, index) => {
    if (index > 0 && value <= chainages[index - 1]) {
      problems.push('Level book: chainage must increase row by row.')
    }
  })

  inputs.levelRows.forEach((row, index) => {
    if (row.is.trim() !== '' && row.fs.trim() !== '') {
      problems.push(
        `Level book row ${index + 1}: type either IS or FS, not both (a change point has FS and BS).`
      )
    }
  })

  const result = calculateEarthenDam(inputs)
  const bookOk = result.missing.every(
    (m) => !m.startsWith('Level book') && !m.startsWith('Bench mark')
  )
  const levelsReady = bookOk && inputs.freeboard.trim() !== ''
  const frlReady = levelsReady && inputs.flowDepth.trim() !== ''
  const dickensReady =
    inputs.catchmentHa.trim() !== '' && inputs.dickensC.trim() !== ''
  const weirReady = dickensReady && inputs.flowDepth.trim() !== ''
  const bookReady = result.stations.length >= 2 && bookOk
  const shown = problems.filter((text, index) => problems.indexOf(text) === index)

  const N = (
    id: string,
    label: string,
    key: keyof EarthenDamInputs,
    unit?: string
  ) => (
    <NumberField
      id={`ed-${id}`}
      label={label}
      unit={unit}
      value={String(inputs[key])}
      onChange={(value) => set(key, value)}
    />
  )

  const YesNo = (id: string, label: string, key: keyof EarthenDamInputs) => (
    <SelectField
      id={`ed-${id}`}
      label={label}
      value={String(inputs[key])}
      onChange={(value) => set(key, value)}
      placeholder="Select"
      options={[
        { value: '1', label: 'Yes' },
        { value: '0', label: 'No' },
      ]}
    />
  )

  const TopLevel = (id: string, label: string, key: keyof EarthenDamInputs) => (
    <SelectField
      id={`ed-${id}`}
      label={label}
      value={String(inputs[key])}
      onChange={(value) => set(key, value)}
      placeholder="Select"
      options={[
        { value: '0', label: 'FRL' },
        { value: '1', label: 'MFL' },
      ]}
    />
  )

  const TaskPick = (
    id: string,
    label: string,
    key: TaskKey
  ) => (
    <>
      <TextField
        id={`ed-${id}-filter`}
        label={`Find ${label.toLowerCase()} (type to filter)`}
        value={filters[key]}
        onChange={(value) => setFilters({ ...filters, [key]: value })}
        disabled={!inputs.sorId}
      />
      <SelectField
        id={`ed-${id}`}
        label={`${label} (from the chosen SOR)`}
        value={inputs[key]}
        onChange={(value) => set(key, value)}
        placeholder={inputs.sorId ? 'Select task' : 'Select SOR first'}
        disabled={!inputs.sorId}
        options={taskOptions(visibleFor(key))}
        hint={
          inputs.sorId && tasks.length === 0
            ? 'This SOR has no tasks yet. Add them in SOR Task Master.'
            : undefined
        }
      />
    </>
  )

  const core = inputs.coreYes !== '0'
  const pitch = inputs.pitchYes !== '0'
  const grass = inputs.grassYes !== '0'
  const designed = (value: number, ready: boolean, unit: string) =>
    ready ? `${value} ${unit}` : ''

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
        Drawing are generated from it. Where a value comes from a formula, its
        calculated (designed) value is shown. Type in the Adopted box only if
        you want to use a different value.
      </p>

      {/* ---------------- Basic details ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Basic details</legend>
        <div style={gridStyle}>
          <TextField
            id="ed-project"
            label="Project"
            value={inputs.projectName}
            onChange={(value) => set('projectName', value)}
          />
          <TextField
            id="ed-work"
            label="Name of work"
            value={inputs.workName}
            onChange={(value) => set('workName', value)}
          />
          <ReadOnly
            label="Location"
            value={`${locationName} (${locationSpsCode})`}
          />

          <SelectField
            id="ed-village"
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
            id="ed-khasra"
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
            id="ed-funder"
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
            id="ed-lat"
            label="Latitude"
            unit="decimal degrees"
            value={inputs.latitude}
            onChange={(value) => set('latitude', value)}
            allowNegative
          />
          <NumberField
            id="ed-lng"
            label="Longitude"
            unit="decimal degrees"
            value={inputs.longitude}
            onChange={(value) => set('longitude', value)}
            allowNegative
          />

          <SelectField
            id="ed-sor"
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

      {/* ---------------- Catchment and peak discharge ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Catchment and Peak Discharge</legend>
        <div style={gridStyle}>
          {N('catchment', 'Catchment area', 'catchmentHa', 'ha')}
          {N('dickens', "Dicken's coefficient (C)", 'dickensC')}
          <ReadOnly
            label="Peak discharge, Dicken's formula Q = C x A^3/4 (automatic)"
            value={designed(result.hydraulic.peakDischarge, dickensReady, 'cumec')}
          />
        </div>
      </fieldset>

      {/* ---------------- Level book ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Level Book (cross section of the nala)</legend>
        <p style={{ ...hintStyle, margin: '0 0 10px', color: '#64756D' }}>
          First row is the bench mark (BM): type its back sight (BS) and its
          RL. The BM is only used for the calculation. Then the first point
          is the TBL point (top of the dam, height 0) at chainage 0, followed
          by A, B, C ... Type an IS for a normal point. The last point of a
          station has an FS. A change point (where the instrument is moved)
          has an FS and a BS in the same row. HI = RL + BS and stays the same
          until the next BS. RL = HI - IS (or FS). Height of dam = TBL - RL.
          Chainage must increase row by row.
        </p>

        <table style={readingTableStyle}>
          <colgroup>
            <col style={{ width: '70px' }} />
            <col style={{ width: '64px' }} />
            <col style={{ width: '100px' }} />
            <col style={{ width: '90px' }} />
            <col style={{ width: '90px' }} />
            <col style={{ width: '90px' }} />
            <col style={{ width: '90px' }} />
            <col style={{ width: '100px' }} />
            <col style={{ width: '130px' }} />
            <col style={{ width: '96px' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={readingThStyle}>Station</th>
              <th style={readingThStyle}>Point</th>
              <th style={readingThStyle}>Chainage (m)</th>
              <th style={readingThStyle}>BS</th>
              <th style={readingThStyle}>IS</th>
              <th style={readingThStyle}>FS</th>
              <th style={readingThStyle}>HI (m)</th>
              <th style={readingThStyle}>RL (m)</th>
              <th style={readingThStyle}>Height of dam (TBL - RL) (m)</th>
              <th style={readingThStyle}></th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={readingTdStyle}>1</td>
              <td style={readingTdStyle}>BM</td>
              <td style={readingTdStyle}>—</td>
              <td style={readingTdStyle}>
                <input
                  aria-label="Bench mark back sight"
                  type="text"
                  inputMode="decimal"
                  value={inputs.bmBs}
                  onChange={(event) => {
                    if (/^\d*\.?\d*$/.test(event.target.value)) {
                      set('bmBs', event.target.value)
                    }
                  }}
                  style={tableInputStyle}
                />
              </td>
              <td style={readingTdStyle}></td>
              <td style={readingTdStyle}></td>
              <td style={readingTdStyle}>
                {inputs.bmBs.trim() !== '' && inputs.bmRl.trim() !== ''
                  ? Number((Number(inputs.bmRl) + Number(inputs.bmBs)).toFixed(2))
                  : ''}
              </td>
              <td style={readingTdStyle}>
                <input
                  aria-label="Bench mark RL"
                  type="text"
                  inputMode="decimal"
                  value={inputs.bmRl}
                  onChange={(event) => {
                    if (/^\d*\.?\d*$/.test(event.target.value)) {
                      set('bmRl', event.target.value)
                    }
                  }}
                  style={tableInputStyle}
                />
              </td>
              <td style={readingTdStyle}></td>
              <td style={readingTdStyle}></td>
            </tr>
            {inputs.levelRows.map((row, index) => {
              const info = result.book[index]
              const station = result.stations.find(
                (item) => item.point === info?.point
              )
              const cell = (key: keyof LevelRow, label: string) => (
                <td style={readingTdStyle}>
                  <input
                    aria-label={`${label} of point ${info?.point}`}
                    type="text"
                    inputMode="decimal"
                    value={row[key]}
                    onChange={(event) => {
                      if (/^\d*\.?\d*$/.test(event.target.value)) {
                        setReading(index, key, event.target.value)
                      }
                    }}
                    style={tableInputStyle}
                  />
                </td>
              )

              return (
                <tr key={index}>
                  <td style={readingTdStyle}>{info?.station ?? ''}</td>
                  <td style={readingTdStyle}>{info?.point ?? ''}</td>
                  {cell('chainage', 'Chainage')}
                  {cell('bs', 'BS')}
                  {cell('is', 'IS')}
                  {cell('fs', 'FS')}
                  <td style={readingTdStyle}>{station ? station.hi : ''}</td>
                  <td style={readingTdStyle}>{info?.rl ?? ''}</td>
                  <td style={readingTdStyle}>{station && bookOk ? station.height : ''}</td>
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
              )
            })}
          </tbody>
        </table>

        <button type="button" style={addButtonStyle} onClick={addReading}>
          + Add row
        </button>

        <div style={{ ...gridStyle, marginTop: '16px' }}>
          <ReadOnly
            label="Length of dam (automatic)"
            value={designed(result.design.damLength, bookReady, 'm')}
          />
          <ReadOnly
            label="Height of dam, maximum (automatic)"
            value={designed(result.design.maxHeight, bookReady && levelsReady, 'm')}
          />
        </div>
      </fieldset>

      {/* ---------------- Dam levels ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Dam Levels</legend>
        <div style={gridStyle}>
          <ReadOnly
            label="TBL (top bund level) = RL of the TBL point in the Level Book (automatic)"
            value={designed(result.levels.tbl, bookOk, 'm')}
          />
          {N('freeboard', 'Freeboard', 'freeboard', 'm')}
          <ReadOnly
            label="MFL = TBL - Freeboard (automatic)"
            value={designed(result.levels.mfl, levelsReady, 'm')}
          />
          {N('settlement', 'Settlement allowance (information only, not used in cost)', 'settlementPct', '%')}
        </div>
      </fieldset>

      {/* ---------------- Exit weir design ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Exit Weir Design</legend>
        <div style={gridStyle}>
          {N('flow-depth', 'Depth of flow over weir (h)', 'flowDepth', 'm')}
          <ReadOnly
            label="FRL = MFL - Depth of flow (automatic)"
            value={designed(result.levels.frl, frlReady, 'm')}
          />
          <ReadOnly
            label="Width of exit weir, designed: W = Q / (1.84 x h^3/2) (automatic)"
            value={designed(result.hydraulic.weirWidthDesigned, weirReady, 'm')}
          />
          <NumberField
            id="ed-exit-width"
            label="Width of exit weir, Adopted (used when filled)"
            unit="m"
            value={inputs.exitWidthAdopted}
            onChange={(value) => set('exitWidthAdopted', value)}
            hint={
              weirReady
                ? `Rounded up to 0.50 this would be ${roundUpHalf(result.hydraulic.weirWidthDesigned)} m.`
                : undefined
            }
          />
          {N('exit-length', 'Length of exit weir', 'exitLength', 'm')}
          {N('exit-depth', 'Average depth of exit weir', 'exitDepth', 'm')}
        </div>
        <p style={{ ...hintStyle, margin: '10px 0 8px', color: '#64756D' }}>
          Soil type of the exit weir excavation (%). The rest is disintegrated rock.
        </p>
        <div style={gridStyle}>
          {N('exit-soft', 'In soft soil / ordinary soil', 'exitSoftPct', '%')}
          {N('exit-hard', 'In hard soil', 'exitHardPct', '%')}
          {N('exit-murrum', 'In murrum', 'exitMurrumPct', '%')}
          <ReadOnly
            label="In disintegrated rock (automatic)"
            value={exitSoil <= 100 ? `${Number((100 - exitSoil).toFixed(2))} %` : ''}
          />
        </div>
      </fieldset>

      {/* ---------------- Dam body ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Dam Body (Embankment)</legend>
        <div style={gridStyle}>
          <ReadOnly
            label="Top width, designed: 0.4 x H + 1 (automatic)"
            value={designed(result.design.topWidthDesigned, bookReady && levelsReady, 'm')}
          />
          {N('tw-adopted', 'Top width, Adopted (used when filled)', 'topWidthAdopted', 'm')}
          {N('us-slope', 'Upstream slope (1 : )', 'usSlope')}
          {N('ds-slope', 'Downstream slope (1 : )', 'dsSlope')}
        </div>
        <p style={{ ...hintStyle, margin: '10px 0 8px', color: '#64756D' }}>
          Soil type of the embankment excavation (%). The rest is disintegrated rock.
        </p>
        <div style={gridStyle}>
          {N('emb-soft', 'In soft soil / ordinary soil', 'embSoftPct', '%')}
          {N('emb-hard', 'In hard soil', 'embHardPct', '%')}
          {N('emb-murrum', 'In murrum', 'embMurrumPct', '%')}
          <ReadOnly
            label="In disintegrated rock (automatic)"
            value={embSoil <= 100 ? `${Number((100 - embSoil).toFixed(2))} %` : ''}
          />
        </div>
        <div style={{ ...transportGridStyle, marginTop: '14px' }}>
          {N('lead-pct', 'Extra lead required (share of net embankment)', 'leadPct', '%')}
          {N('lead-km', 'Extra lead distance', 'leadKm', 'km')}
          {TaskPick('lead-task', 'Extra lead task', 'leadTaskId')}
        </div>
        <p style={{ ...hintStyle, margin: '14px 0 8px', color: '#64756D' }}>
          Extra lift (share of the net embankment, by the depth of the borrow pit).
        </p>
        <div style={gridStyle}>
          {N('lift1', 'Lift 1.5 to 3 m', 'lift1Pct', '%')}
          {N('lift2', 'Lift 3 to 4.5 m', 'lift2Pct', '%')}
          {N('lift3', 'Lift 4.5 to 6 m', 'lift3Pct', '%')}
          {N('lift4', 'Lift 6 to 7.5 m', 'lift4Pct', '%')}
        </div>
        <div style={{ ...gridStyle, marginTop: '14px' }}>
          <ReadOnly
            label="Water for compaction, designed (cum per cum of net embankment)"
            value={String(WATER_FACTOR)}
          />
          {N('water-adopted', 'Water for compaction, Adopted (used when filled)', 'waterAdopted', 'cum / cum')}
        </div>
      </fieldset>

      {/* ---------------- Site clearance and stripping ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Site Clearance and Stripping</legend>
        <div style={gridStyle}>
          {N('strip-depth', 'Depth of stripping', 'strippingDepth', 'm')}
          <ReadOnly
            label="Jungle clearance area: (length of dam + 10 m) x (maximum base width + 10 m) (automatic)"
            value={designed(result.quantities.jungle, bookReady && levelsReady && inputs.usSlope.trim() !== '' && inputs.dsSlope.trim() !== '', 'sq m')}
          />
        </div>
      </fieldset>

      {/* ---------------- Cut-off / puddle trench ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Cut-off / Puddle Trench</legend>
        <div style={gridStyle}>
          {N('trench-bottom', 'Bottom width of puddle trench', 'trenchBottomWidth', 'm')}
          {N('trench-top', 'Top width of puddle trench', 'trenchTopWidth', 'm')}
          <ReadOnly
            label="Depth of trench, designed (share of the height of dam, manual)"
            value={`${TRENCH_DEPTH_PCT} %`}
          />
          {N('trench-depth', 'Depth of trench, Adopted (used when filled)', 'trenchDepthPctAdopted', '% of height')}
        </div>
        <p style={{ ...hintStyle, margin: '10px 0 8px', color: '#64756D' }}>
          Soil type of the trench excavation (%). The rest is disintegrated rock.
        </p>
        <div style={gridStyle}>
          {N('trench-soft', 'In soft soil / ordinary soil', 'trenchSoftPct', '%')}
          {N('trench-hard', 'In hard soil', 'trenchHardPct', '%')}
          {N('trench-murrum', 'In murrum', 'trenchMurrumPct', '%')}
          <ReadOnly
            label="In disintegrated rock (automatic)"
            value={trenchSoil <= 100 ? `${Number((100 - trenchSoil).toFixed(2))} %` : ''}
          />
        </div>
        <p style={{ ...hintStyle, margin: '14px 0 8px', color: '#64756D' }}>
          Puddle clay (used for the trench and for the core wall).
        </p>
        <div style={transportGridStyle}>
          {N('clay-pct', 'Clay transportation required', 'clayPct', '%')}
          {N('clay-km', 'Clay transportation lead', 'clayKm', 'km')}
          {TaskPick('clay-task', 'Clay transportation task', 'clayTaskId')}
          {N('puddle-water', 'Water for puddle filling (cum per cum)', 'puddleWater', 'cum / cum')}
        </div>
      </fieldset>

      {/* ---------------- Core wall ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Core Wall (Hearting)</legend>
        <div style={gridStyle}>
          {YesNo('core-yes', 'Do you want to construct the core wall?', 'coreYes')}
          {core && TopLevel('core-top', 'Core wall height up to', 'coreTop')}
          {core && N('core-top-width', 'Top width of core wall', 'coreTopWidth', 'm')}
          {core && N('core-us', 'Upstream slope of core wall (1 : )', 'coreUsSlope')}
          {core && N('core-ds', 'Downstream slope of core wall (1 : )', 'coreDsSlope')}
        </div>
      </fieldset>

      {/* ---------------- Stone pitching ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Stone Pitching (Upstream Face)</legend>
        <div style={gridStyle}>
          {YesNo('pitch-yes', 'Do you want to construct the stone pitching?', 'pitchYes')}
          {pitch && TopLevel('pitch-top', 'Stone pitching height up to', 'pitchTop')}
          {pitch && N('pitch-thickness', 'Thickness of stone pitching', 'pitchThickness', 'm')}
        </div>
        {pitch && (
          <div style={{ ...transportGridStyle, marginTop: '14px' }}>
            {N('stone-km', 'Stone transportation lead', 'stoneKm', 'km')}
            {N('stone-pct', 'Stone transportation required', 'stonePct', '%')}
            {TaskPick('stone-task', 'Stone transportation task', 'stoneTaskId')}
          </div>
        )}
      </fieldset>

      {/* ---------------- Grass turfing ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Grass Turfing</legend>
        <div style={gridStyle}>
          {YesNo('grass-yes', 'Do you want to construct the grass turfing?', 'grassYes')}
          {grass && N('seed', 'Quantity of grass seed', 'seedKg', 'kg')}
        </div>
      </fieldset>

      {/* ---------------- Rock toe ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Rock Toe</legend>
        <div style={gridStyle}>
          {YesNo('toe-yes', 'Do you want to construct the rock toe?', 'rockToeYes')}
        </div>
      </fieldset>

      {/* ---------------- Cement exit cost ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Cement Exit Cost</legend>
        <div style={gridStyle}>
          {N('exit-cost', 'Cost of cement exit (lump sum, added before the Grand Total)', 'exitCost', 'Rs')}
        </div>
      </fieldset>

      {shown.length > 0 && (
        <ul role="alert" style={problemListStyle}>
          {shown.map((problem) => (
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
  hint,
}: {
  id: string
  label: string
  unit?: string
  value: string
  onChange: (value: string) => void
  allowNegative?: boolean
  hint?: string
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
      {hint && <span style={hintStyle}>{hint}</span>}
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
  minWidth: '830px',
  maxWidth: '1100px',
  tableLayout: 'fixed',
  borderCollapse: 'collapse',
  fontSize: '14px',
}

const tableInputStyle: CSSProperties = {
  ...inputStyle,
  width: '100%',
  boxSizing: 'border-box',
  padding: '7px 8px',
}

const readingThStyle: CSSProperties = {
  padding: '6px 8px',
  textAlign: 'left',
  background: '#E4EAE7',
  borderBottom: '1px solid #8C9A94',
  fontSize: '13px',
  fontWeight: 700,
  lineHeight: 1.25,
  verticalAlign: 'bottom',
  whiteSpace: 'normal',
  wordBreak: 'normal',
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
