import type { CSSProperties } from 'react'
import type { NaalaTrainingInputs } from './naalaTrainingInputs'
import SorTaskPicker from '../../components/SorTaskPicker'
import {
  NumberField,
  ReadOnly,
  TextField,
  gridStyle,
  hintStyle,
  legendStyle,
  problemListStyle,
  sectionStyle,
} from '../../components/InputFields'

// =====================================================================
// Input Sheet sub-tab: Technical Details.
//
// The hydraulic data (information only), the nala treatment on the left
// and right side, how it is excavated, and the lead and transportation of
// the excavated material. These values are saved in the table
// estimate_naala_training. The Quantity Sheet and Abstract are generated
// from them.
//
//   1. Checks shown while typing
//   2. Screen (one section for each group of boxes)
// =====================================================================

type Props = {
  inputs: NaalaTrainingInputs
  onChange: (next: NaalaTrainingInputs) => void
}

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function NaalaTrainingTechnical({ inputs, onChange }: Props) {
  function set(key: keyof NaalaTrainingInputs, value: string) {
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

  const transportPct = toNumber(inputs.transportPct)

  if (transportPct !== null && transportPct > 100) {
    problems.push('Transportation required cannot be more than 100%.')
  }

  const labourPct = toNumber(inputs.labourPct)

  if (labourPct !== null && labourPct > 100) {
    problems.push('Excavation by labour cannot be more than 100%.')
  }

  const machinePct =
    labourPct !== null && labourPct <= 100
      ? Number((100 - labourPct).toFixed(2))
      : null

  // ---- 2. Screen -----------------------------------------------------
  return (
    <div>
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Hydraulic design data</legend>
        <p style={{ ...hintStyle, margin: '0 0 8px' }}>
          Saved for information. They are not used in the quantities.
        </p>
        <div style={gridStyle}>
          <NumberField
            id="nt-catchment"
            label="Catchment area"
            unit="ha"
            value={inputs.catchmentHa}
            onChange={(value) => set('catchmentHa', value)}
          />
          <NumberField
            id="nt-slope"
            label="Slope of the nala bed"
            unit="%"
            value={inputs.nalaSlopePct}
            onChange={(value) => set('nalaSlopePct', value)}
          />
          <TextField
            id="nt-google"
            label="Google location link"
            value={inputs.googleLink}
            onChange={(value) => set('googleLink', value)}
          />
        </div>
      </fieldset>

      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>
          Nala treatment / deepening / desilting: left side
        </legend>
        <div style={gridStyle}>
          <NumberField
            id="nt-left-length"
            label="Length"
            unit="m"
            value={inputs.leftLength}
            onChange={(value) => set('leftLength', value)}
          />
          <NumberField
            id="nt-left-width"
            label="Width"
            unit="m"
            value={inputs.leftWidth}
            onChange={(value) => set('leftWidth', value)}
          />
          <NumberField
            id="nt-left-depth"
            label="Average depth"
            unit="m"
            value={inputs.leftDepth}
            onChange={(value) => set('leftDepth', value)}
          />
        </div>
      </fieldset>

      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>
          Nala treatment / deepening / desilting: right side
        </legend>
        <div style={gridStyle}>
          <NumberField
            id="nt-right-length"
            label="Length"
            unit="m"
            value={inputs.rightLength}
            onChange={(value) => set('rightLength', value)}
          />
          <NumberField
            id="nt-right-width"
            label="Width"
            unit="m"
            value={inputs.rightWidth}
            onChange={(value) => set('rightWidth', value)}
          />
          <NumberField
            id="nt-right-depth"
            label="Average depth"
            unit="m"
            value={inputs.rightDepth}
            onChange={(value) => set('rightDepth', value)}
          />
        </div>
      </fieldset>

      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Excavation: labour and machine</legend>
        <div style={gridStyle}>
          <NumberField
            id="nt-labour"
            label="Excavation by labour"
            unit="%"
            value={inputs.labourPct}
            onChange={(value) => set('labourPct', value)}
          />
          <ReadOnly
            label="Excavation by machine (automatic)"
            value={machinePct === null ? '' : `${machinePct} %`}
          />
        </div>

        <p style={{ ...hintStyle, margin: '16px 0 8px' }}>
          Soil type of the labour excavation (% based on field survey). The
          five types together make 100%.
        </p>

        <div style={gridStyle}>
          <NumberField
            id="nt-soft"
            label="In soft soil / ordinary soil"
            unit="%"
            value={inputs.softPct}
            onChange={(value) => set('softPct', value)}
          />
          <NumberField
            id="nt-hard"
            label="In hard soil"
            unit="%"
            value={inputs.hardPct}
            onChange={(value) => set('hardPct', value)}
          />
          <NumberField
            id="nt-murrum"
            label="In murrum"
            unit="%"
            value={inputs.murrumPct}
            onChange={(value) => set('murrumPct', value)}
          />
          <NumberField
            id="nt-rock"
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
        <legend style={legendStyle}>
          Lead and transportation of the excavated material
        </legend>
        <div style={transportGridStyle}>
          <NumberField
            id="nt-lead"
            label="Lead"
            unit="km"
            value={inputs.leadKm}
            onChange={(value) => set('leadKm', value)}
          />
          <NumberField
            id="nt-transport-pct"
            label="Transportation required"
            unit="%"
            value={inputs.transportPct}
            onChange={(value) => set('transportPct', value)}
          />
          <SorTaskPicker
            idPrefix="nt"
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
