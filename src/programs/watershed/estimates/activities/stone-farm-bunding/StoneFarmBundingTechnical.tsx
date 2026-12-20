import type { StoneFarmBundingInputs } from './stoneFarmBundingInputs'
import {
  NumberField,
  ReadOnly,
  gridStyle,
  legendStyle,
  problemListStyle,
  sectionStyle,
} from '../../components/InputFields'

// =====================================================================
// Input Sheet sub-tab: Technical Details.
//
// The area and the dimensions of the stone farm bund. These values are
// saved in the table estimate_stone_farm_bunding. The Quantity Sheet,
// Abstract and Drawing are generated from them.
// =====================================================================

type Props = {
  inputs: StoneFarmBundingInputs
  onChange: (next: StoneFarmBundingInputs) => void
}

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function StoneFarmBundingTechnical({ inputs, onChange }: Props) {
  function set(key: keyof StoneFarmBundingInputs, value: string) {
    onChange({ ...inputs, [key]: value })
  }

  // ---- Checks shown while typing ---------------------------------------
  const problems: string[] = []

  const mustBeAboveZero: [keyof StoneFarmBundingInputs, string][] = [
    ['height', 'Height'],
    ['topWidth', 'Top width'],
    ['totalLength', 'Total length'],
  ]

  for (const [key, label] of mustBeAboveZero) {
    if (toNumber(inputs[key]) === 0) {
      problems.push(`${label} must be more than zero.`)
    }
  }

  // Bottom width follows from the top width, slopes and height.
  const bottomWidth =
    toNumber(inputs.topWidth) !== null &&
    toNumber(inputs.height) !== null &&
    toNumber(inputs.usSlope) !== null &&
    toNumber(inputs.dsSlope) !== null
      ? Number(
          (
            (toNumber(inputs.topWidth) ?? 0) +
            ((toNumber(inputs.usSlope) ?? 0) +
              (toNumber(inputs.dsSlope) ?? 0)) *
              (toNumber(inputs.height) ?? 0)
          ).toFixed(2)
        )
      : null

  return (
    <div>
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Area and stone farm bund</legend>
        <div style={gridStyle}>
          <NumberField
            id="sfb-area"
            label="Total Area for treatment"
            unit="ha"
            value={inputs.areaHa}
            onChange={(value) => set('areaHa', value)}
          />
          <NumberField
            id="sfb-top"
            label="Top width"
            unit="m"
            value={inputs.topWidth}
            onChange={(value) => set('topWidth', value)}
          />
          <NumberField
            id="sfb-us"
            label="Upstream (US) side slope (V:H), 1 :"
            unit="horizontal per 1 m height"
            value={inputs.usSlope}
            onChange={(value) => set('usSlope', value)}
          />
          <NumberField
            id="sfb-ds"
            label="Downstream (DS) side slope (V:H), 1 :"
            unit="horizontal per 1 m height"
            value={inputs.dsSlope}
            onChange={(value) => set('dsSlope', value)}
          />
          <NumberField
            id="sfb-height"
            label="Height"
            unit="m"
            value={inputs.height}
            onChange={(value) => set('height', value)}
          />
          <ReadOnly
            label="Bottom width (automatic)"
            value={bottomWidth === null ? '' : `${bottomWidth} m`}
          />
          <NumberField
            id="sfb-length"
            label="Total length"
            unit="m"
            value={inputs.totalLength}
            onChange={(value) => set('totalLength', value)}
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
