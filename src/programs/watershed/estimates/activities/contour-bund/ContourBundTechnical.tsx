import type { CSSProperties } from 'react'
import type { ContourBundInputs } from './contourBundInputs'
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
// The area and the contour bund, how it is excavated, the stone outlet,
// and the lead and transportation. These values are saved in the table
// estimate_contour_bund. The Quantity Sheet, Abstract and Drawing are
// generated from them.
//
//   1. Checks shown while typing
//   2. Screen (one section for each group of boxes)
// =====================================================================

type Props = {
  inputs: ContourBundInputs
  onChange: (next: ContourBundInputs) => void
}

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function ContourBundTechnical({ inputs, onChange }: Props) {
  function set(key: keyof ContourBundInputs, value: string) {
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
        <legend style={legendStyle}>Area and contour bund</legend>
        <div style={gridStyle}>
          <NumberField
            id="cb-area"
            label="Area for treatment"
            unit="ha"
            value={inputs.areaHa}
            onChange={(value) => set('areaHa', value)}
          />
          <NumberField
            id="cb-top"
            label="Top width"
            unit="m"
            value={inputs.topWidth}
            onChange={(value) => set('topWidth', value)}
          />
          <NumberField
            id="cb-us"
            label="Upstream (US) side slope (V:H), 1 :"
            unit="horizontal per 1 m height"
            value={inputs.usSlope}
            onChange={(value) => set('usSlope', value)}
          />
          <NumberField
            id="cb-ds"
            label="Downstream (DS) side slope (V:H), 1 :"
            unit="horizontal per 1 m height"
            value={inputs.dsSlope}
            onChange={(value) => set('dsSlope', value)}
          />
          <NumberField
            id="cb-height"
            label="Height"
            unit="m"
            value={inputs.height}
            onChange={(value) => set('height', value)}
          />
          <NumberField
            id="cb-length"
            label="Total length"
            unit="m"
            value={inputs.totalLength}
            onChange={(value) => set('totalLength', value)}
          />
          <NumberField
            id="cb-avg-slope"
            label="Average slope of field"
            unit="%"
            value={inputs.averageSlopePct}
            onChange={(value) => set('averageSlopePct', value)}
          />
        </div>
      </fieldset>

      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Excavation: labour and machine</legend>
        <div style={gridStyle}>
          <NumberField
            id="cb-labour"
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
            id="cb-soft"
            label="In soft soil / ordinary soil"
            unit="%"
            value={inputs.softPct}
            onChange={(value) => set('softPct', value)}
          />
          <NumberField
            id="cb-hard"
            label="In hard soil"
            unit="%"
            value={inputs.hardPct}
            onChange={(value) => set('hardPct', value)}
          />
          <NumberField
            id="cb-murrum"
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
        <legend style={legendStyle}>Stone outlet</legend>
        <div style={gridStyle}>
          <NumberField
            id="cb-out-no"
            label="Number of outlets"
            value={inputs.outletNumber}
            onChange={(value) => set('outletNumber', value)}
          />
          <NumberField
            id="cb-out-len"
            label="Length"
            unit="m"
            value={inputs.outletLength}
            onChange={(value) => set('outletLength', value)}
          />
          <NumberField
            id="cb-out-top"
            label="Top width"
            unit="m"
            value={inputs.outletTopWidth}
            onChange={(value) => set('outletTopWidth', value)}
          />
          <NumberField
            id="cb-out-bottom"
            label="Bottom width"
            unit="m"
            value={inputs.outletBottomWidth}
            onChange={(value) => set('outletBottomWidth', value)}
          />
          <NumberField
            id="cb-out-height"
            label="Height"
            unit="m"
            value={inputs.outletHeight}
            onChange={(value) => set('outletHeight', value)}
          />
        </div>
      </fieldset>

      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Lead and transportation</legend>
        <div style={transportGridStyle}>
          <NumberField
            id="cb-lead"
            label="Lead"
            unit="km"
            value={inputs.leadKm}
            onChange={(value) => set('leadKm', value)}
          />
          <NumberField
            id="cb-transport-pct"
            label="Transportation required"
            unit="%"
            value={inputs.transportPct}
            onChange={(value) => set('transportPct', value)}
          />
          <SorTaskPicker
            idPrefix="cb"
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
