import type { CSSProperties } from 'react'
import type { EarthenDamInputs } from './earthenDamInputs'
import {
  TRENCH_DEPTH_PCT,
  WATER_FACTOR,
  calculateEarthenDam,
  roundUpHalf,
} from './earthenDamCalc'
import SorTaskPicker from '../../components/SorTaskPicker'
import {
  NumberField,
  ReadOnly,
  SelectField,
  gridStyle,
  hintStyle,
  legendStyle,
  problemListStyle,
  sectionStyle,
} from '../../components/InputFields'

// =====================================================================
// Input Sheet sub-tab: Technical Details.
//
// Everything of the design except the Level Book: catchment and peak
// discharge, dam levels, exit weir, dam body, stripping, puddle trench,
// core wall, stone pitching, grass turfing, rock toe and the cement exit
// cost. These values are saved in the table estimate_earthen_dam. The
// Quantity Sheet, Abstract and Drawing are generated from them.
// A box marked "Adopted" is for a value that comes from a formula: the
// calculated (designed) value is shown, and the value typed in Adopted
// (when filled) is the one used everywhere.
//
//   1. Checks shown while typing
//   2. Screen (one section for each part of the dam)
// =====================================================================

type Props = {
  inputs: EarthenDamInputs
  onChange: (next: EarthenDamInputs) => void
}

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function EarthenDamTechnical({ inputs, onChange }: Props) {
  function set(key: keyof EarthenDamInputs, value: string) {
    onChange({ ...inputs, [key]: value })
  }

  // ---- 1. Checks shown while typing ----------------------------------
  const problems: string[] = []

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

  const core = inputs.coreYes !== '0'
  const pitch = inputs.pitchYes !== '0'
  const grass = inputs.grassYes !== '0'
  const designed = (value: number, ready: boolean, unit: string) =>
    ready ? `${value} ${unit}` : ''

  // ---- 2. Screen -----------------------------------------------------
  return (
    <div>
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

      {/* ---------------- Storage and benefit (information only) ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Storage and Benefit (information only)</legend>
        <div style={gridStyle}>
          {N('submergence', 'Area of submergence', 'submergenceHa', 'ha')}
          {N('storage', 'Storage capacity', 'storageCum', 'cum')}
          <ReadOnly
            label="Irrigation Potential Created = storage capacity / 2000 (automatic)"
            value={
              toNumber(inputs.storageCum) === null
                ? ''
                : `${Number(((toNumber(inputs.storageCum) ?? 0) / 2000).toFixed(2))} ha`
            }
          />
          {N('wells', 'Number of wells', 'wells')}
          {N('borewells', 'Number of borewells', 'borewells')}
        </div>
        <p style={{ ...hintStyle, margin: '10px 0 0', color: '#64756D' }}>
          These numbers are for the record. They change no quantity and no cost.
        </p>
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
          <SorTaskPicker
            idPrefix="ed-lead"
            label="Extra lead task (from the chosen SOR)"
            sorId={inputs.sorId}
            value={inputs.leadTaskId}
            onChange={(value) => set('leadTaskId', value)}
          />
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
          <SorTaskPicker
            idPrefix="ed-clay"
            label="Clay transportation task (from the chosen SOR)"
            sorId={inputs.sorId}
            value={inputs.clayTaskId}
            onChange={(value) => set('clayTaskId', value)}
          />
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
            <SorTaskPicker
              idPrefix="ed-stone"
              label="Stone transportation task (from the chosen SOR)"
              sorId={inputs.sorId}
              value={inputs.stoneTaskId}
              onChange={(value) => set('stoneTaskId', value)}
            />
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

// Lead, transportation % and the task fit in one row (narrower columns).
const transportGridStyle: CSSProperties = {
  ...gridStyle,
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
}
