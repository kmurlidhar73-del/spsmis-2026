import type { ContourTrenchInputs } from './contourTrenchInputs'
import { contourTrenchTotalLength } from './contourTrenchCalc'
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
// The area, one contour trench and how many there are, and the soil type
// of the excavation. These values are saved in the table
// estimate_contour_trench. The Quantity Sheet, Abstract and Drawing are
// generated from them.
//
//   1. Checks shown while typing
//   2. Screen (one section for each group of boxes)
// =====================================================================

type Props = {
  inputs: ContourTrenchInputs
  onChange: (next: ContourTrenchInputs) => void
}

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function ContourTrenchTechnical({ inputs, onChange }: Props) {
  function set(key: keyof ContourTrenchInputs, value: string) {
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

  const topWidth = toNumber(inputs.topWidth)
  const bottomWidth = toNumber(inputs.bottomWidth)

  if (topWidth !== null && bottomWidth !== null && topWidth < bottomWidth) {
    problems.push('Top width cannot be smaller than the bottom width.')
  }

  const areaHa = toNumber(inputs.areaHa)
  const netAreaHa = toNumber(inputs.netAreaHa)

  if (areaHa !== null && netAreaHa !== null && netAreaHa > areaHa) {
    problems.push(
      'Net treatable area cannot be more than the total area for treatment.'
    )
  }

  const slopePct = toNumber(inputs.slopePct)

  if (slopePct !== null && slopePct > 100) {
    problems.push('Average slope cannot be more than 100%.')
  }

  const mustBeAboveZero: [keyof ContourTrenchInputs, string][] = [
    ['depth', 'Depth'],
    ['topWidth', 'Top width'],
    ['bottomWidth', 'Bottom width'],
    ['avgLength', 'Average length of trench'],
    ['trenchesPerHa', 'Number of trenches per ha'],
  ]

  for (const [key, label] of mustBeAboveZero) {
    if (toNumber(inputs[key]) === 0) {
      problems.push(`${label} must be more than zero.`)
    }
  }

  const totalLength = contourTrenchTotalLength(inputs)

  // ---- 2. Screen -----------------------------------------------------
  return (
    <div>
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Area</legend>
        <div style={gridStyle}>
          <NumberField
            id="ct-area"
            label="Total area for treatment"
            unit="ha"
            value={inputs.areaHa}
            onChange={(value) => set('areaHa', value)}
          />
          <NumberField
            id="ct-net-area"
            label="Net treatable area"
            unit="ha"
            value={inputs.netAreaHa}
            onChange={(value) => set('netAreaHa', value)}
          />
          <NumberField
            id="ct-slope"
            label="Average slope of the treatable area"
            unit="%"
            value={inputs.slopePct}
            onChange={(value) => set('slopePct', value)}
          />
        </div>
        <p style={{ ...hintStyle, margin: '10px 0 0' }}>
          Net treatable area excludes the area where a trench is not possible
          (excess slope, stony area, dense vegetation etc.).
        </p>
      </fieldset>

      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Contour trench</legend>
        <div style={gridStyle}>
          <NumberField
            id="ct-top"
            label="Top width of contour trench"
            unit="m"
            value={inputs.topWidth}
            onChange={(value) => set('topWidth', value)}
          />
          <NumberField
            id="ct-bottom"
            label="Bottom width of contour trench"
            unit="m"
            value={inputs.bottomWidth}
            onChange={(value) => set('bottomWidth', value)}
          />
          <NumberField
            id="ct-depth"
            label="Depth of contour trench"
            unit="m"
            value={inputs.depth}
            onChange={(value) => set('depth', value)}
          />
          <NumberField
            id="ct-avg-length"
            label="Average length of trench"
            unit="m"
            value={inputs.avgLength}
            onChange={(value) => set('avgLength', value)}
          />
          <NumberField
            id="ct-per-ha"
            label="Number of trenches per ha"
            unit="nos"
            value={inputs.trenchesPerHa}
            onChange={(value) => set('trenchesPerHa', value)}
          />
          <ReadOnly
            label="Total length of contour trench (automatic)"
            value={totalLength === 0 ? '' : `${totalLength} m`}
          />
        </div>
      </fieldset>

      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Soil type of the excavation</legend>
        <p style={{ ...hintStyle, margin: '0 0 8px' }}>
          Soil type of the excavation (% based on field survey). The four
          types together make 100%.
        </p>

        <div style={gridStyle}>
          <NumberField
            id="ct-soft"
            label="In soft soil / ordinary soil"
            unit="%"
            value={inputs.softPct}
            onChange={(value) => set('softPct', value)}
          />
          <NumberField
            id="ct-hard"
            label="In hard soil"
            unit="%"
            value={inputs.hardPct}
            onChange={(value) => set('hardPct', value)}
          />
          <NumberField
            id="ct-murrum"
            label="In hard murrum"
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
