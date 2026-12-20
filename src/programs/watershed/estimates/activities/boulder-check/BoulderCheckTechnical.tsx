import type { CSSProperties } from 'react'
import type { BoulderCheckInputs } from './boulderCheckInputs'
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
// The Boulder Check design (filled one time), the soil types of the
// foundation excavation, and the lead and transportation. These values
// are saved in the table estimate_boulder_check. The readings of the
// Measurement Sheet are in their own sub-tab. The Quantity Sheet,
// Abstract and Drawing are generated from all of them.
//
//   1. Checks shown while typing
//   2. Screen (one section for each group of boxes)
// =====================================================================

type Props = {
  inputs: BoulderCheckInputs
  onChange: (next: BoulderCheckInputs) => void
}

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function BoulderCheckTechnical({ inputs, onChange }: Props) {
  function set(key: Exclude<keyof BoulderCheckInputs, 'readings'>, value: string) {
    onChange({ ...inputs, [key]: value })
  }

  // ---- 1. Checks shown while typing ----------------------------------
  const problems: string[] = []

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

  // ---- 2. Screen -----------------------------------------------------
  return (
    <div>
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
          <SorTaskPicker
            idPrefix="bc"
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
