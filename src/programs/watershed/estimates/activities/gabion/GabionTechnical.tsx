import type { CSSProperties } from 'react'
import type { GabionInputs } from './gabionInputs'
import { calculateGabion } from './gabionCalc'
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
// The hydraulic design data, the gabion box and wire mesh, the structural
// design (head wall, side walls, key walls, apron), the foundation
// excavation, and the lead and transportation. These values are saved in
// the table estimate_gabion. The Quantity Sheet, Abstract and Drawing are
// generated from them.
//
//   1. Checks shown while typing
//   2. Screen (one section for each group of boxes)
// =====================================================================

type Props = {
  inputs: GabionInputs
  onChange: (next: GabionInputs) => void
}

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function GabionTechnical({ inputs, onChange }: Props) {
  function set(key: keyof GabionInputs, value: string) {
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

  const result = calculateGabion(inputs)
  const hydraulicReady =
    inputs.catchmentHa.trim() !== '' && inputs.dickensC.trim() !== ''
  const depthReady = hydraulicReady && inputs.headLength.trim() !== ''
  const headSteps = Math.trunc(toNumber(inputs.headSteps) ?? 0)

  // ---- 2. Screen -----------------------------------------------------
  return (
    <div>
      {/* ---------------- Hydraulic design data ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Hydraulic design data</legend>
        <div style={gridStyle}>
          <NumberField
            id="gb-catchment"
            label="Catchment area"
            unit="ha"
            value={inputs.catchmentHa}
            onChange={(value) => set('catchmentHa', value)}
          />
          <NumberField
            id="gb-dickens"
            label="Dicken's coefficient (C)"
            value={inputs.dickensC}
            onChange={(value) => set('dickensC', value)}
          />
          <NumberField
            id="gb-slope"
            label="Slope of the nala bed"
            unit="%"
            value={inputs.nalaSlopePct}
            onChange={(value) => set('nalaSlopePct', value)}
          />
          <ReadOnly
            label="Peak discharge, Dicken's formula Q = C x A^3/4 (automatic)"
            value={
              hydraulicReady
                ? `${result.hydraulic.peakDischarge} cumec`
                : ''
            }
          />
          <ReadOnly
            label="Depth of flow over exit weir, hf = (Q / (1.84 x L))^2/3 (automatic)"
            value={depthReady ? `${result.hydraulic.depthOfFlow} m` : ''}
          />
        </div>
      </fieldset>

      {/* ---------------- Gabion box and wire mesh ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Gabion box and wire mesh (filled one time)</legend>
        <div style={gridStyle}>
          <NumberField
            id="gb-box-length"
            label="Length of box"
            unit="m"
            value={inputs.boxLength}
            onChange={(value) => set('boxLength', value)}
          />
          <NumberField
            id="gb-box-width"
            label="Width of box"
            unit="m"
            value={inputs.boxWidth}
            onChange={(value) => set('boxWidth', value)}
          />
          <NumberField
            id="gb-box-height"
            label="Height of box"
            unit="m"
            value={inputs.boxHeight}
            onChange={(value) => set('boxHeight', value)}
          />
          <NumberField
            id="gb-mesh-width"
            label="Width of GI wire mesh"
            unit="m"
            value={inputs.meshWidth}
            onChange={(value) => set('meshWidth', value)}
          />
          <NumberField
            id="gb-mesh-gauge"
            label="Gauge of GI wire mesh (information only)"
            value={inputs.meshGauge}
            onChange={(value) => set('meshGauge', value)}
          />
          <NumberField
            id="gb-depth"
            label="Depth of foundation"
            unit="m"
            value={inputs.foundationDepth}
            onChange={(value) => set('foundationDepth', value)}
          />
        </div>
        <p style={{ ...hintStyle, margin: '10px 0 0', color: '#64756D' }}>
          The rate of the GI wire mesh is taken from the SOR task
          “GI-Actual” (add it in SOR Task Master).
        </p>
      </fieldset>

      {/* ---------------- Structural design ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Structural design of Gabion</legend>
        <div style={gridStyle}>
          <NumberField
            id="gb-head-length"
            label="Length of head wall"
            unit="m"
            value={inputs.headLength}
            onChange={(value) => set('headLength', value)}
          />
          <NumberField
            id="gb-head-steps"
            label="Number of steps in head wall"
            value={inputs.headSteps}
            onChange={(value) => {
              if (/^\d*$/.test(value)) set('headSteps', value)
            }}
          />
          <ReadOnly
            label="Boxes per meter in head wall (automatic)"
            value={headSteps > 0 ? String(result.headBoxes) : ''}
          />
          <NumberField
            id="gb-side-length"
            label="Length of side wall (both side walls)"
            unit="m"
            value={inputs.sideLength}
            onChange={(value) => set('sideLength', value)}
          />
          <ReadOnly
            label="Boxes in each side wall (automatic)"
            value={result.sideBoxes > 0 ? String(result.sideBoxes) : ''}
          />
          <NumberField
            id="gb-key-left"
            label="Length of key wall (left)"
            unit="m"
            value={inputs.keyLengthLeft}
            onChange={(value) => set('keyLengthLeft', value)}
          />
          <NumberField
            id="gb-key-right"
            label="Length of key wall (right)"
            unit="m"
            value={inputs.keyLengthRight}
            onChange={(value) => set('keyLengthRight', value)}
          />
          <NumberField
            id="gb-key-across"
            label="Boxes across in key wall (one row high)"
            value={inputs.keyAcross}
            onChange={(value) => {
              if (/^\d*$/.test(value)) set('keyAcross', value)
            }}
          />
          <NumberField
            id="gb-apron-length"
            label="Length of apron"
            unit="m"
            value={inputs.apronLength}
            onChange={(value) => set('apronLength', value)}
          />
          <NumberField
            id="gb-apron-width"
            label="Width of apron"
            unit="m"
            value={inputs.apronWidth}
            onChange={(value) => set('apronWidth', value)}
          />
        </div>
        <p style={{ ...hintStyle, margin: '10px 0 0', color: '#64756D' }}>
          The head wall is built in steps: the bottom row has as many boxes
          as the number of steps and every row above has one box less. The
          side wall is one box wide and steps down along its length (3 + 2 +
          1 boxes for a length of 3 boxes). Side walls are built on both banks.
          The apron is as thick as the foundation.
        </p>
      </fieldset>

      {/* ---------------- Excavation: labour and machine ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Foundation excavation: labour and machine</legend>
        <div style={gridStyle}>
          <NumberField
            id="gb-labour"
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
            id="gb-soft"
            label="In soft soil / ordinary soil"
            unit="%"
            value={inputs.softPct}
            onChange={(value) => set('softPct', value)}
          />
          <NumberField
            id="gb-hard"
            label="In hard soil"
            unit="%"
            value={inputs.hardPct}
            onChange={(value) => set('hardPct', value)}
          />
          <NumberField
            id="gb-murrum"
            label="In murrum"
            unit="%"
            value={inputs.murrumPct}
            onChange={(value) => set('murrumPct', value)}
          />
          <NumberField
            id="gb-rock"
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

      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Lead and transportation</legend>
        <div style={transportGridStyle}>
          <NumberField
            id="gb-lead"
            label="Lead"
            unit="km"
            value={inputs.leadKm}
            onChange={(value) => set('leadKm', value)}
          />
          <NumberField
            id="gb-transport-pct"
            label="Transportation required"
            unit="%"
            value={inputs.transportPct}
            onChange={(value) => set('transportPct', value)}
          />
          <SorTaskPicker
            idPrefix="gb"
            label="Transportation task (from the chosen SOR)"
            sorId={inputs.sorId}
            value={inputs.transportTaskId}
            onChange={(value) => set('transportTaskId', value)}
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
  gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
}
