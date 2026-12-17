import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { StopDamInputs } from './stopDamInputs'
import type { LevelRow } from './stopDamInputs'
import { emptyLevelRow } from './stopDamInputs'
import { calculateStopDam } from './stopDamCalc'
import { levelBook } from '../earthen-dam/earthenDamCalc'
import type { EarthenDamInputs } from '../earthen-dam/earthenDamInputs'

// Input Sheet of the Stop Dam: the only sheet the field staff fill in.
// Village, Khasra, Funding Agency, SOR and the transportation tasks are
// chosen from the masters. Panchayat, Block and Landowner fill in
// automatically. A box marked "Adopted" is for a value that comes from a
// formula: the designed value is shown, and the value typed in Adopted (when
// filled) is the one used everywhere.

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
  inputs: StopDamInputs
  onChange: (next: StopDamInputs) => void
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

type TaskKey =
  | 'agg40TaskId'
  | 'agg20TaskId'
  | 'sandTaskId'
  | 'cementTaskId'
  | 'excTaskId'

const noTasks = {
  agg40TaskId: '',
  agg20TaskId: '',
  sandTaskId: '',
  cementTaskId: '',
  excTaskId: '',
}

const noFilters: Record<TaskKey, string> = { ...noTasks }

export default function StopDamInputSheet({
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
  const [filters, setFilters] = useState<Record<TaskKey, string>>(noFilters)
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

  function set(key: keyof StopDamInputs, value: string) {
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
      ...noTasks,
    })
  }

  function chooseSor(sorId: string) {
    setFilters(noFilters)
    onChange({ ...inputs, sorId, ...noTasks })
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

  const sum = (...keys: (keyof StopDamInputs)[]) =>
    keys.reduce((total, key) => total + (toNumber(String(inputs[key])) ?? 0), 0)

  if (sum('softPct', 'hardPct', 'murrumPct', 'rockPct') > 100)
    problems.push('Excavation by labour: loose, dense, hard moorum and soft rock cannot be more than 100%.')
  if (sum('glPcc136', 'glPcc124', 'glRrm14', 'glRrm15') > 100)
    problems.push('Materials up to ground level cannot be more than 100% together.')
  if (sum('suPcc136', 'suPcc124', 'suRrm14', 'suRrm15') > 100)
    problems.push('Materials of the super structure cannot be more than 100% together.')
  if (sum('plaster14', 'plaster15', 'pointing') > 100)
    problems.push('Plastering and pointing cannot be more than 100% together.')

  for (const [key, label] of [
    ['labourPct', 'Excavation by labour'],
    ['agg40Pct', '40 mm aggregate transportation required'],
    ['agg20Pct', '20 mm aggregate transportation required'],
    ['sandPct', 'Coarse sand transportation required'],
    ['cementPct', 'Cement transportation required'],
    ['excPct', 'Excavated material transportation required'],
  ] as [keyof StopDamInputs, string][]) {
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

  const result = calculateStopDam(inputs)
  const d = result.design
  const book = levelBook({
    bmBs: inputs.bmBs,
    bmRl: inputs.bmRl,
    levelRows: inputs.levelRows,
  } as unknown as EarthenDamInputs)
  const bookOk = result.missing.every(
    (m) => !m.startsWith('Level book') && !m.startsWith('Bench mark')
  )
  const hydraulicReady =
    inputs.catchmentHa.trim() !== '' &&
    inputs.dickensC.trim() !== '' &&
    inputs.headLength.trim() !== ''
  const designReady = hydraulicReady && inputs.damHeight.trim() !== ''
  const apronReady = designReady && inputs.kValue.trim() !== ''
  const shown = problems.filter((text, index) => problems.indexOf(text) === index)
  const designed = (value: number, ready: boolean, unit: string) =>
    ready ? `${value} ${unit}` : ''
  const storage =
    inputs.submergenceHa.trim() !== '' && inputs.damHeight.trim() !== ''
      ? Math.round(Number(inputs.submergenceHa) * 0.4 * Number(inputs.damHeight) * 10000 * 100) / 100
      : null

  const N = (
    id: string,
    label: string,
    key: keyof StopDamInputs,
    unit?: string,
    hint?: string
  ) => (
    <NumberField
      id={`sd-${id}`}
      label={hint ? `${label}, ${hint.charAt(0).toLowerCase()}${hint.slice(1)}` : label}
      unit={unit}
      value={String(inputs[key])}
      onChange={(value) => set(key, value)}
    />
  )

  // A designed value (read only) followed by its Adopted box.
  const Pair = (
    id: string,
    label: string,
    designedText: string,
    key: keyof StopDamInputs,
    unit: string
  ) => (
    <>
      <ReadOnly label={`${label}, designed`} value={designedText} />
      {N(id, `${label}, Adopted (used when filled)`, key, unit)}
    </>
  )

  const TaskPick = (id: string, label: string, key: TaskKey) => (
    <>
      <TextField
        id={`sd-${id}-filter`}
        label={`Find ${label.toLowerCase()} (type to filter)`}
        value={filters[key]}
        onChange={(value) => setFilters({ ...filters, [key]: value })}
        disabled={!inputs.sorId}
      />
      <SelectField
        id={`sd-${id}`}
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

  const Transport = (
    id: string,
    label: string,
    km: keyof StopDamInputs,
    pct: keyof StopDamInputs,
    task: TaskKey
  ) => (
    <div style={{ ...transportGridStyle, marginBottom: '12px' }}>
      {N(`${id}-km`, `${label}: lead`, km, 'km')}
      {N(`${id}-pct`, `${label}: required`, pct, '%')}
      {TaskPick(`${id}-task`, `${label} task`, task)}
    </div>
  )

  if (loading) return <p role="status">Loading Input Sheet…</p>

  const section = (title: string, children: React.ReactNode) => (
    <fieldset style={sectionStyle}>
      <legend style={legendStyle}>{title}</legend>
      {children}
    </fieldset>
  )

  return (
    <div>
      {error && (
        <p role="alert" style={errorStyle}>
          {error}
        </p>
      )}

      <p style={noteStyle}>
        Fill in this sheet only. Basic Detail, Design, Quantity Sheet, Abstract
        and Drawing are generated from it. Where a value comes from a formula,
        its designed value is shown. Type in the Adopted box only if you want
        to use a different value.
      </p>

      {/* ---------------- Basic details ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Basic details</legend>
        <div style={gridStyle}>
          <TextField
            id="sd-project"
            label="Project"
            value={inputs.projectName}
            onChange={(value) => set('projectName', value)}
          />
          <TextField
            id="sd-work"
            label="Name of work"
            value={inputs.workName}
            onChange={(value) => set('workName', value)}
          />
          <ReadOnly
            label="Location"
            value={`${locationName} (${locationSpsCode})`}
          />

          <SelectField
            id="sd-village"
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
            id="sd-khasra"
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
            id="sd-funder"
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
            id="sd-lat"
            label="Latitude"
            unit="decimal degrees"
            value={inputs.latitude}
            onChange={(value) => set('latitude', value)}
            allowNegative
          />
          <NumberField
            id="sd-lng"
            label="Longitude"
            unit="decimal degrees"
            value={inputs.longitude}
            onChange={(value) => set('longitude', value)}
            allowNegative
          />

          <SelectField
            id="sd-sor"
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


      {section(
        'Hydraulic Design Data',
        <div style={gridStyle}>
          {N('catchment', 'Catchment area', 'catchmentHa', 'ha')}
          {N('dickens', 'Coefficient (C)', 'dickensC', undefined, 'Usually between 14 and 28')}
          {N('nala-slope', 'Slope of nala', 'nalaSlopePct', '%')}
          {N('submergence', 'Area of submergence', 'submergenceHa', 'ha')}
          <ReadOnly
            label="Storage capacity = submergence area x 0.4 x H x 10000 (automatic)"
            value={storage === null ? '' : `${storage} cum`}
          />
          {N('command', 'Command area (from the beneficiary list)', 'commandHa', 'ha')}
          {N('wells', 'Number of wells in the command', 'wells')}
          {N('tubewells', 'Number of tubewells in the command', 'tubewells')}
          <TextField
            id="sd-google"
            label="Google location link"
            value={inputs.googleLink}
            onChange={(value) => set('googleLink', value)}
          />
          <SelectField
            id="sd-gravity"
            label="Specific gravity of the dam wall (G)"
            value={inputs.gravityRrm}
            onChange={(value) => set('gravityRrm', value)}
            placeholder="Select"
            options={[
              { value: '0', label: 'PCC (2.24)' },
              { value: '1', label: 'Stone masonry in cement mortar, RRM (2.54)' },
            ]}
          />
          {N('k', 'Constant for the hydraulic gradient of the river bed material (K)', 'kValue', undefined, 'Default 4.5')}
          <ReadOnly label="Peak discharge, Q = C x (A / 100)^0.75 (automatic)" value={designed(d.peakDischarge, hydraulicReady, 'cumec')} />
          <ReadOnly label="Discharge per meter, q = Q / L (automatic)" value={designed(d.perMeter, hydraulicReady, 'cumec / m')} />
          <ReadOnly label="Depth of flow over the wall, h (automatic)" value={designed(d.hydraulicDepth, hydraulicReady, 'm')} />
        </div>
      )}

      {/* ---------------- Level book ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Level Book (cross section of the nala)</legend>
        <p style={{ ...hintStyle, margin: '0 0 10px', color: '#64756D' }}>
          First row is the bench mark (BM): type its back sight (BS) and its
          RL. Then the first point is the TBL point (top of the bank, height
          0) at chainage 0, followed by A, B, C ... Type an IS for a normal
          point. The last point of a station has an FS. A change point has an
          FS and a BS in the same row. HI = RL + BS. RL = HI - IS (or FS).
          Height = TBL - RL. Chainage must increase row by row.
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
              const info = book.rows[index]
              const station = book.points.find(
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
          <ReadOnly label="TBL (automatic)" value={designed(book.tbl, bookOk, 'm')} />
          <ReadOnly
            label="Lowest bed level (automatic)"
            value={book.points.length > 0 && bookOk ? `${Math.min(...book.points.map((p) => p.rl))} m` : ''}
          />
        </div>
      </fieldset>

      {section(
        'Site Clearance',
        <div style={gridStyle}>
          {N('clear-len', 'Length', 'clearLength', 'm')}
          {N('clear-wid', 'Width', 'clearWidth', 'm')}
        </div>
      )}

      {section(
        'Head Wall',
        <div style={gridStyle}>
          {N('head-len', 'Length of head wall (L)', 'headLength', 'm')}
          <ReadOnly
            label="Height of dam wall (H), suggestion = TBL - lowest bed level - h"
            value={designed(d.suggestedHeight, bookOk && hydraulicReady, 'm')}
          />
          {N('dam-height', 'Height of dam wall (H), adopted', 'damHeight', 'm')}
          <ReadOnly label="Total depth, HL = H + h (automatic)" value={designed(d.totalDepth, designReady, 'm')} />
          {Pair('top-width', 'Top width', designed(d.topWidth, designReady, 'm'), 'topWidthAdopted', 'm')}
          {Pair('bottom-width', 'Bottom width', designed(d.bottomWidth, designReady, 'm'), 'bottomWidthAdopted', 'm')}
          {Pair('found', 'Average foundation depth (from the scour depth)', designed(d.scourDepth, hydraulicReady, 'm'), 'foundationDepthAdopted', 'm')}
          <ReadOnly label="Safety check: overturning (should be 1.5 or more)" value={designed(d.overturning, designReady && inputs.bottomWidthAdopted.trim() !== '', '')} />
          <ReadOnly label="Safety check: sliding (should be 1.5 or more)" value={designed(d.shearing, designReady && inputs.bottomWidthAdopted.trim() !== '', '')} />
        </div>
      )}

      {section(
        'Up Stream Apron',
        <div style={gridStyle}>
          {Pair('us-len', 'Length', designed(d.usApronLength, apronReady, 'm'), 'usApronLengthAdopted', 'm')}
          {Pair('us-thick', 'Thickness', designed(d.usApronThickness, apronReady, 'm'), 'usApronThicknessAdopted', 'm')}
          {N('us-width', 'Width', 'usApronWidth', 'm')}
        </div>
      )}

      {section(
        'Down Stream Apron',
        <div style={gridStyle}>
          {Pair('ds-len', 'Length', designed(d.apronLength, apronReady, 'm'), 'dsApronLengthAdopted', 'm')}
          {Pair('ds-thick', 'Thickness', designed(d.apronThickness, apronReady, 'm'), 'dsApronThicknessAdopted', 'm')}
          {Pair('ds-width', 'Average width', designed(result.designed.dsApronWidth, apronReady, 'm'), 'dsApronWidthAdopted', 'm')}
        </div>
      )}

      {section(
        'Baffle Wall (Toe Wall)',
        <div style={gridStyle}>
          {N('baffle-h', 'Height above ground', 'baffleHeight', 'm')}
          {N('baffle-t', 'Thickness', 'baffleThickness', 'm', 'Ranges between 0.3 and 0.6 m')}
          {Pair('baffle-l', 'Length', designed(result.designed.baffleLength, apronReady, 'm'), 'baffleLengthAdopted', 'm')}
          {N('baffle-d', 'Depth of foundation', 'baffleDepth', 'm')}
        </div>
      )}

      {section(
        'Wing Wall',
        <div style={gridStyle}>
          {N('wing-angle', 'Angle of the wing wall with the axis of the dam', 'wingAngle', 'degree')}
          {N('wing-ext', 'Extension beyond the baffle wall', 'wingExtension', 'm')}
          {Pair('wing-ds', 'Length D/S', designed(result.designed.wingLength, apronReady, 'm'), 'wingDsLengthAdopted', 'm')}
          {Pair('wing-us', 'Length U/S', designed(result.designed.wingLength, apronReady, 'm'), 'wingUsLengthAdopted', 'm')}
          {Pair('wing-h', 'Height above ground at the bank (HL)', designed(result.designed.wingHeight, designReady, 'm'), 'wingHeightAdopted', 'm')}
          {N('wing-ds-end', 'Height at the D/S end', 'wingDsEndHeight', 'm')}
          {N('wing-us-end', 'Height at the U/S end', 'wingUsEndHeight', 'm')}
          {N('wing-top', 'Top width', 'wingTopWidth', 'm')}
          {N('wing-bottom', 'Bottom width', 'wingBottomWidth', 'm')}
          {N('wing-depth', 'Depth of foundation', 'wingDepth', 'm')}
        </div>
      )}

      {section(
        'Key Wall',
        <div style={gridStyle}>
          {N('key-left', 'Length (left)', 'keyLengthLeft', 'm')}
          {N('key-right', 'Length (right)', 'keyLengthRight', 'm')}
          {N('key-top', 'Top width', 'keyTopWidth', 'm')}
          {N('key-bottom', 'Bottom width', 'keyBottomWidth', 'm')}
          {N('key-height', 'Height above ground level', 'keyHeight', 'm')}
          {N('key-depth', 'Depth of foundation', 'keyDepth', 'm')}
        </div>
      )}

      {section(
        'Working Space (extra width of the excavation)',
        <div style={gridStyle}>
          {N('work-head', 'Head wall', 'workHead', 'm')}
          {N('work-key', 'Key wall', 'workKey', 'm')}
          {N('work-wing', 'Wing wall', 'workWing', 'm')}
          {N('work-baffle', 'Baffle wall', 'workBaffle', 'm')}
        </div>
      )}

      {section(
        'Nala Treatment, Deepening and Desilting',
        <div style={gridStyle}>
          {N('nl-len', 'Left side: length', 'nalaLeftLength', 'm')}
          {N('nl-wid', 'Left side: width', 'nalaLeftWidth', 'm')}
          {N('nl-dep', 'Left side: depth', 'nalaLeftDepth', 'm')}
          {N('nr-len', 'Right side: length', 'nalaRightLength', 'm')}
          {N('nr-wid', 'Right side: width', 'nalaRightWidth', 'm')}
          {N('nr-dep', 'Right side: depth', 'nalaRightDepth', 'm')}
        </div>
      )}

      {section(
        'Gates and Shutters',
        <div style={gridStyle}>
          {N('gate-h', 'Height of the gate opening', 'gateHeight', 'm')}
          {N('gate-w', 'Width of the gate opening', 'gateWidth', 'm')}
          {N('gate-n', 'Number of gate openings', 'gateCount')}
          {N('shutters', 'Number of shutters', 'shutterCount')}
          {N('angles', 'Number of angles in a shutter', 'shutterAngles')}
          {Pair('mid', 'Number of middle piers', designed(result.designed.middlePiers, inputs.gateCount.trim() !== '', ''), 'middlePiersAdopted', '')}
          {N('mid-len', 'Length of each middle pier', 'middlePierLength', 'm')}
          {N('left-end', 'Length of left end pier', 'leftEndPier', 'm')}
          {Pair('right-end', 'Length of right end pier', designed(result.designed.rightEndPier, designReady && inputs.gateCount.trim() !== '', 'm'), 'rightEndPierAdopted', 'm')}
        </div>
      )}

      {section(
        'Excavation',
        <>
          <p style={{ ...hintStyle, margin: '0 0 8px', color: '#64756D' }}>
            Share of the excavation by labour; the rest is by machine. Inside
            the labour part the soils are typed in %; hard rock is what is left.
          </p>
          <div style={gridStyle}>
            {N('labour', 'Excavation by labour', 'labourPct', '%')}
            {N('soft', 'Loose or soft soil', 'softPct', '%')}
            {N('hard', 'Dense or hard soil', 'hardPct', '%')}
            {N('murrum', 'Hard moorum', 'murrumPct', '%')}
            {N('rock', 'Disintegrated or soft rock', 'rockPct', '%')}
          </div>
        </>
      )}

      {section(
        'Materials (share in %)',
        <>
          <div style={gridStyle}>
            {N('gl-136', 'Up to ground level: PCC 1:3:6', 'glPcc136', '%')}
            {N('gl-124', 'Up to ground level: PCC 1:2:4', 'glPcc124', '%')}
            {N('gl-rrm14', 'Up to ground level: RRM in cement mortar 1:4', 'glRrm14', '%')}
            {N('gl-rrm15', 'Up to ground level: RRM in cement mortar 1:5', 'glRrm15', '%')}
          </div>
          <div style={{ ...gridStyle, marginTop: '14px' }}>
            {N('su-136', 'Super structure: PCC 1:3:6', 'suPcc136', '%')}
            {N('su-124', 'Super structure: PCC 1:2:4', 'suPcc124', '%')}
            {N('su-rrm14', 'Super structure: RRM in cement mortar 1:4', 'suRrm14', '%')}
            {N('su-rrm15', 'Super structure: RRM in cement mortar 1:5', 'suRrm15', '%')}
          </div>
          <div style={{ ...gridStyle, marginTop: '14px' }}>
            {N('pl-14', 'Plastering: cement mortar 1:4', 'plaster14', '%')}
            {N('pl-15', 'Plastering: cement mortar 1:5', 'plaster15', '%')}
            {N('pointing', 'Raised and cut pointing', 'pointing', '%')}
          </div>
        </>
      )}

      {section(
        'Transportation of Construction Materials',
        <>
          {Transport('agg40', '40 mm aggregate', 'agg40Km', 'agg40Pct', 'agg40TaskId')}
          {Transport('agg20', '20 mm aggregate', 'agg20Km', 'agg20Pct', 'agg20TaskId')}
          {Transport('sand', 'Coarse sand', 'sandKm', 'sandPct', 'sandTaskId')}
          {Transport('cement', 'Cement', 'cementKm', 'cementPct', 'cementTaskId')}
          {Transport('exc', 'Excavated material', 'excKm', 'excPct', 'excTaskId')}
          <div style={gridStyle}>
            {N('water', 'Water (rate of the task Actual_Water)', 'waterCum', 'cum')}
          </div>
        </>
      )}

      {result.warnings.map((text) => (
        <p key={text} role="status" style={noteStyle}>
          {text}
        </p>
      ))}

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
