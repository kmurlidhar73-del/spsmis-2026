import type { CSSProperties } from 'react'
import type { StopDamInputs } from './stopDamInputs'
import { calculateStopDam } from './stopDamCalc'
import SorTaskPicker from '../../components/SorTaskPicker'
import {
  NumberField,
  ReadOnly,
  SelectField,
  TextField,
  gridStyle,
  hintStyle,
  legendStyle,
  noteStyle,
  problemListStyle,
  sectionStyle,
} from '../../components/InputFields'

// =====================================================================
// Input Sheet sub-tab: Technical Details.
//
// Everything of the design except the Basic Information and the Level
// Book: hydraulic design data, site clearance, head wall, aprons, baffle
// wall, wing wall, key wall, working space, nala treatment, gates and
// shutters, excavation, materials and the transportation of construction
// materials. These values are saved in the table estimate_stop_dam. The
// Design, Quantity Sheet, Abstract and Drawing are generated from them.
// A box marked "Adopted" is for a value that comes from a formula: the
// designed value is shown, and the value typed in Adopted (when filled) is
// the one used everywhere. Where there is no Adopted box, the designed
// value is used.
//
//   1. Checks shown while typing
//   2. Small helpers that draw the boxes
//   3. Screen (one section for each part of the dam)
// =====================================================================

type Props = {
  inputs: StopDamInputs
  onChange: (next: StopDamInputs) => void
}

type TaskKey =
  | 'agg40TaskId'
  | 'agg20TaskId'
  | 'sandTaskId'
  | 'cementTaskId'
  | 'excTaskId'

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function StopDamTechnical({ inputs, onChange }: Props) {
  function set(key: keyof StopDamInputs, value: string) {
    onChange({ ...inputs, [key]: value })
  }

  // ---- 1. Checks shown while typing ----------------------------------
  const problems: string[] = []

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

  const result = calculateStopDam(inputs)
  const d = result.design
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

  // ---- 2. Small helpers that draw the boxes --------------------------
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
      {N(id, `${label}, Adopted`, key, unit)}
    </>
  )

  const TaskPick = (id: string, label: string, key: TaskKey) => (
    <SorTaskPicker
      idPrefix={`sd-${id}`}
      label={`${label} (from the chosen SOR)`}
      sorId={inputs.sorId}
      value={inputs[key]}
      onChange={(value) => set(key, value)}
    />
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

  const section = (title: string, children: React.ReactNode) => (
    <fieldset style={sectionStyle}>
      <legend style={legendStyle}>{title}</legend>
      {children}
    </fieldset>
  )

  // ---- 3. Screen -----------------------------------------------------
  return (
    <div>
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
          <ReadOnly
            label="Irrigation Potential Created = storage capacity x 5 / 2000 (automatic)"
            value={
              storage === null
                ? ''
                : `${Math.round(((storage * 5) / 2000) * 100) / 100} ha`
            }
          />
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

      {section(
        'Levels (information only)',
        <div style={gridStyle}>
          {N('tbl', 'Top bund level', 'topBundLevel', 'm')}
          {N('freeboard', 'Free board', 'freeBoard', 'm')}
          {N('mfl', 'Maximum flood level', 'maxFloodLevel', 'm')}
          {N('frl', 'Full reservoir level', 'fullReservoirLevel', 'm')}
        </div>
      )}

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
            label="Height of Head wall, designed (H)"
            value={designed(d.suggestedHeight, bookOk && hydraulicReady, 'm')}
          />
          {N('dam-height', 'Height of Head wall, Adopted (H)', 'damHeight', 'm')}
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
          <ReadOnly label="Average width, designed" value={designed(result.designed.dsApronWidth, apronReady, 'm')} />
        </div>
      )}

      {section(
        'Baffle Wall (Toe Wall)',
        <div style={gridStyle}>
          {N('baffle-h', 'Height above ground', 'baffleHeight', 'm')}
          {N('baffle-t', 'Thickness', 'baffleThickness', 'm', 'Ranges between 0.3 and 0.6 m')}
          <ReadOnly label="Length, designed" value={designed(result.designed.baffleLength, apronReady, 'm')} />
          {N('baffle-d', 'Depth of foundation', 'baffleDepth', 'm')}
        </div>
      )}

      {section(
        'Wing Wall',
        <div style={gridStyle}>
          {N('wing-angle', 'Angle of the wing wall with the axis of the dam', 'wingAngle', 'degree')}
          {N('wing-ext', 'Extension beyond the baffle wall', 'wingExtension', 'm')}
          <ReadOnly label="Length D/S, designed" value={designed(result.designed.wingLength, apronReady, 'm')} />
          <ReadOnly label="Length U/S, designed" value={designed(result.designed.wingLength, apronReady, 'm')} />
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
          <ReadOnly label="Number of middle piers, designed" value={designed(result.designed.middlePiers, inputs.gateCount.trim() !== '', '')} />
          {N('mid-len', 'Length of each middle pier', 'middlePierLength', 'm')}
          {N('left-end', 'Length of left end pier', 'leftEndPier', 'm')}
          <ReadOnly label="Length of right end pier, designed" value={designed(result.designed.rightEndPier, designReady && inputs.gateCount.trim() !== '', 'm')} />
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

// Lead, transportation % and the task fit in one row (narrower columns).
const transportGridStyle: CSSProperties = {
  ...gridStyle,
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
}
