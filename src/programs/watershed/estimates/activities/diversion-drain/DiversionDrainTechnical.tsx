import type { DiversionDrainInputs } from './diversionDrainInputs'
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
// The area, the dimensions of the diversion drain and how it is excavated.
// These values are saved in the table estimate_diversion_drain. The
// Quantity Sheet, Abstract and Drawing are generated from them.
//
//   1. Checks shown while typing
//   2. Screen
// =====================================================================

type Props = {
  inputs: DiversionDrainInputs
  onChange: (next: DiversionDrainInputs) => void
}

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function DiversionDrainTechnical({ inputs, onChange }: Props) {
  function set(key: keyof DiversionDrainInputs, value: string) {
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

  const labourPct = toNumber(inputs.labourPct)

  if (labourPct !== null && labourPct > 100) {
    problems.push('Excavation by labour cannot be more than 100%.')
  }

  const topWidth = toNumber(inputs.topWidth)
  const bottomWidth = toNumber(inputs.bottomWidth)

  if (topWidth !== null && bottomWidth !== null && topWidth < bottomWidth) {
    problems.push('Top width cannot be smaller than the bottom width.')
  }

  const mustBeAboveZero: [keyof DiversionDrainInputs, string][] = [
    ['depth', 'Depth'],
    ['topWidth', 'Top width'],
    ['bottomWidth', 'Bottom width'],
    ['totalLength', 'Total length'],
  ]

  for (const [key, label] of mustBeAboveZero) {
    if (toNumber(inputs[key]) === 0) {
      problems.push(`${label} must be more than zero.`)
    }
  }

  const machinePct =
    labourPct !== null && labourPct <= 100
      ? Number((100 - labourPct).toFixed(2))
      : null

  // ---- 2. Screen -----------------------------------------------------
  return (
    <div>
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Area and diversion drain</legend>
        <div style={gridStyle}>
          <NumberField
            id="dd-area"
            label="Area for treatment"
            unit="ha"
            value={inputs.areaHa}
            onChange={(value) => set('areaHa', value)}
          />
          <NumberField
            id="dd-depth"
            label="Depth of diversion drain"
            unit="m"
            value={inputs.depth}
            onChange={(value) => set('depth', value)}
          />
          <NumberField
            id="dd-top"
            label="Top width of diversion drain"
            unit="m"
            value={inputs.topWidth}
            onChange={(value) => set('topWidth', value)}
          />
          <NumberField
            id="dd-bottom"
            label="Bottom width of diversion drain"
            unit="m"
            value={inputs.bottomWidth}
            onChange={(value) => set('bottomWidth', value)}
          />
          <NumberField
            id="dd-length"
            label="Total length of diversion drain"
            unit="m"
            value={inputs.totalLength}
            onChange={(value) => set('totalLength', value)}
          />
        </div>
      </fieldset>

      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Excavation: labour and machine</legend>
        <div style={gridStyle}>
          <NumberField
            id="dd-labour"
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
          four types together make 100%.
        </p>

        <div style={gridStyle}>
          <NumberField
            id="dd-soft"
            label="In soft soil / ordinary soil"
            unit="%"
            value={inputs.softPct}
            onChange={(value) => set('softPct', value)}
          />
          <NumberField
            id="dd-hard"
            label="In hard soil"
            unit="%"
            value={inputs.hardPct}
            onChange={(value) => set('hardPct', value)}
          />
          <NumberField
            id="dd-murrum"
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
