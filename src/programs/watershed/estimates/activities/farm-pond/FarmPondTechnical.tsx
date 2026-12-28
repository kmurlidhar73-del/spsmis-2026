import type { CSSProperties } from 'react'
import type { FarmPondInputs } from './farmPondInputs'
import { CATCHMENT_WARNING_HA, calculateFarmPond } from './farmPondCalc'
import SorTaskPicker from '../../components/SorTaskPicker'
import {
  NumberField,
  ReadOnly,
  gridStyle,
  hintStyle,
  legendStyle,
  problemListStyle,
  sectionStyle,
} from '../../components/InputFields'

// =====================================================================
// Input Sheet sub-tab: Technical Details.
//
// The weir design (Basic Detail), the size of the pond, excavation, bund
// dressing, soil transportation and extra lift, inlet and outlet, stone
// pitching, and the lead and transportation of stone. These values are
// saved in the table estimate_farm_pond. The Quantity Sheet, Abstract and
// Drawing are generated from them.
//
//   1. Checks shown while typing
//   2. Screen (one section for each group of boxes)
// =====================================================================

type Props = {
  inputs: FarmPondInputs
  onChange: (next: FarmPondInputs) => void
}

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function FarmPondTechnical({ inputs, onChange }: Props) {
  function set(key: keyof FarmPondInputs, value: string) {
    onChange({ ...inputs, [key]: value })
  }

  // ---- 1. Checks shown while typing ----------------------------------
  const problems: string[] = []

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

  const pondDepth = toNumber(inputs.depth)

  if (pondDepth !== null && pondDepth > 5) {
    problems.push('Depth of Farm Pond cannot be more than 5 m.')
  }

  const lift1 = toNumber(inputs.lift1Pct) ?? 0
  const lift2 = toNumber(inputs.lift2Pct) ?? 0

  if (lift1 + lift2 > 100) {
    problems.push(
      'Lift 1.5 to 3 m + Lift 3 to 4.5 m cannot be more than 100%.'
    )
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

  // ---- 2. Screen -----------------------------------------------------
  return (
    <div>
      <h3 style={groupStyle}>1 General information</h3>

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

      {/* ---------------- Storage and benefit (information only) ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Storage and Benefit (information only)</legend>
        <div style={gridStyle}>
          <NumberField
            id="fp-submergence"
            label="Area of submergence"
            unit="ha"
            value={inputs.submergenceHa}
            onChange={(value) => set('submergenceHa', value)}
          />
          <NumberField
            id="fp-storage"
            label="Storage capacity"
            unit="cum"
            value={inputs.storageCum}
            onChange={(value) => set('storageCum', value)}
          />
          <ReadOnly
            label="Irrigation Potential Created = storage capacity / 2000 (automatic)"
            value={
              toNumber(inputs.storageCum) === null
                ? ''
                : `${Number(((toNumber(inputs.storageCum) ?? 0) / 2000).toFixed(2))} ha`
            }
          />
          <NumberField
            id="fp-wells"
            label="Number of wells"
            value={inputs.wells}
            onChange={(value) => set('wells', value)}
          />
          <NumberField
            id="fp-borewells"
            label="Number of borewells"
            value={inputs.borewells}
            onChange={(value) => set('borewells', value)}
          />
        </div>
        <p style={{ ...hintStyle, margin: '10px 0 0', color: '#64756D' }}>
          These numbers are for the record. They change no quantity and no cost.
        </p>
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
          <SorTaskPicker
            idPrefix="fp"
            label="Transportation task (from the chosen SOR)"
            sorId={inputs.sorId}
            value={inputs.transportTaskId}
            onChange={(value) => set('transportTaskId', value)}
          />
        </div>
      </fieldset>

      <h3 style={groupStyle}>2 Bund details</h3>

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

      {/* ---------------- Bund dimensions (information only) ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Bund Dimensions (information only)</legend>
        <div style={gridStyle}>
          <NumberField
            id="fp-bund-top"
            label="Top width of bund"
            unit="m"
            value={inputs.bundTopWidth}
            onChange={(value) => set('bundTopWidth', value)}
          />
          <NumberField
            id="fp-bund-height"
            label="Height of bund"
            unit="m"
            value={inputs.bundHeight}
            onChange={(value) => set('bundHeight', value)}
          />
          <NumberField
            id="fp-bund-us"
            label="Upstream (US) side slope of bund, 1 :"
            value={inputs.bundUsSlope}
            onChange={(value) => set('bundUsSlope', value)}
          />
          <NumberField
            id="fp-bund-ds"
            label="Downstream (DS) side slope of bund, 1 :"
            value={inputs.bundDsSlope}
            onChange={(value) => set('bundDsSlope', value)}
          />
          <NumberField
            id="fp-free-board"
            label="Free board"
            unit="m"
            value={inputs.freeBoard}
            onChange={(value) => set('freeBoard', value)}
          />
          <NumberField
            id="fp-mfl"
            label="Maximum flood level"
            unit="m"
            value={inputs.maxFloodLevel}
            onChange={(value) => set('maxFloodLevel', value)}
          />
          <NumberField
            id="fp-frl"
            label="Full reservoir level"
            unit="m"
            value={inputs.fullReservoirLevel}
            onChange={(value) => set('fullReservoirLevel', value)}
          />
          <NumberField
            id="fp-core"
            label="Core wall width"
            unit="m"
            value={inputs.coreWallWidth}
            onChange={(value) => set('coreWallWidth', value)}
          />
          <NumberField
            id="fp-cutoff"
            label="Depth of cut-off trench"
            unit="m"
            value={inputs.cutoffDepth}
            onChange={(value) => set('cutoffDepth', value)}
          />
        </div>
        <p style={{ ...hintStyle, margin: '10px 0 0', color: '#64756D' }}>
          For a pond with a bund around it. These numbers are for the record.
          They change no quantity and no cost.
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

      <h3 style={groupStyle}>3 Dugout details</h3>

      {/* ---------------- Size of the pond ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Size of Dugout</legend>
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
          <SorTaskPicker
            idPrefix="fp-soil"
            label="Soil transportation task (from the chosen SOR)"
            sorId={inputs.sorId}
            value={inputs.soilTransportTaskId}
            onChange={(value) => set('soilTransportTaskId', value)}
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

// Lead, transportation % and the task fit in one row (narrower columns).
const transportGridStyle: CSSProperties = {
  ...gridStyle,
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
}

// Heading of one of the three groups: General information, Bund details and
// Dugout details.
const groupStyle: CSSProperties = {
  margin: '22px 0 10px',
  padding: '8px 14px',
  background: '#E8F2EB',
  borderRadius: '8px',
  fontSize: '16px',
  color: '#1F6B4E',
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
