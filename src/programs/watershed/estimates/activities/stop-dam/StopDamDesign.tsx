import type { CSSProperties } from 'react'
import { calculateStopDam } from './stopDamCalc'
import type { StopDamInputs } from './stopDamInputs'
import EstimateHeading from '../../components/EstimateHeading'

// Design: the hydraulic design of the Stop Dam, generated from the Input
// Sheet. Nothing is typed here. It is shown on the screen and in the PDF.

type Props = {
  inputs: StopDamInputs
  estimateNumber: string
  villageName: string
  districtName: string
}

export type DesignLine = {
  sr: string
  item: string
  formula: string
  value: string
}

export function designLines(inputs: StopDamInputs): DesignLine[] {
  const result = calculateStopDam(inputs)
  const d = result.design
  const ready =
    inputs.catchmentHa.trim() !== '' &&
    inputs.dickensC.trim() !== '' &&
    inputs.headLength.trim() !== ''
  const withHeight = ready && inputs.damHeight.trim() !== ''
  const withWidth = withHeight && inputs.bottomWidthAdopted.trim() !== ''
  const v = (ok: boolean, value: number, unit = '') =>
    ok ? `${value}${unit ? ` ${unit}` : ''}` : ''
  const line = (item: string, formula: string, value: string): DesignLine => ({
    sr: '',
    item,
    formula,
    value,
  })

  const lines: DesignLine[] = [
    line('Catchment area, A', 'Input Sheet', v(ready, d.catchmentHa, 'ha')),
    line('Coefficient, C', 'Input Sheet', inputs.dickensC),
    line('Peak discharge, Q', 'C x (A / 100) ^ 0.75', v(ready, d.peakDischarge, 'cumec')),
    line('Length of head wall, L', 'Input Sheet', v(ready, d.lengthOfCrest, 'm')),
    line('Discharge per meter, q', 'Q / L', v(ready, d.perMeter, 'cumec / m')),
    line('Depth of flow over the wall, h', '(q / 1.84) ^ 0.67', v(ready, d.hydraulicDepth, 'm')),
    line('Height of dam wall, H', 'Input Sheet', v(withHeight, d.damHeight, 'm')),
    line('Total depth, HL', 'H + h', v(withHeight, d.totalDepth, 'm')),
    line('Specific gravity of the wall, G', 'Input Sheet', String(d.gravity)),
    line('Top width of head wall', 'h / √(G - 1), rounded down to 0.1', v(withHeight, d.topWidth, 'm')),
    line('Bottom width of head wall', 'HL / √(G - 1), rounded down to 0.1', v(withHeight, d.bottomWidth, 'm')),
    line('Constant for river bed material, K', 'Input Sheet', String(d.k)),
    line('Length of D/S apron', '1.45 x K x √(HL / 13)', v(withHeight, d.apronLength, 'm')),
    line('Thickness of D/S apron', '1.33 x h / (G + 1)', v(withHeight, d.apronThickness, 'm')),
    line('Length of U/S apron', 'Length of D/S apron / 2', v(withHeight, d.usApronLength, 'm')),
    line('Thickness of U/S apron', 'Thickness of D/S apron / 2', v(withHeight, d.usApronThickness, 'm')),
    line('Scour depth (foundation depth)', '1.35 x (h x h) ^ 0.33', v(ready, d.scourDepth, 'm')),
    line('Water pressure, P', '0.5 x 1000 x H x H', v(withHeight, d.pressure, 'kg')),
    line('Weight of the wall, W', '0.5 x 1000 x bottom width x H x 2.24', v(withWidth, d.weight, 'kg')),
    line('Uplift, U', '0.5 x 0.75 x 1000 x bottom width x H', v(withWidth, d.uplift, 'kg')),
    line('Resisting moment', 'W x bottom width / 2', v(withWidth, d.negativeMoment, 'kg m')),
    line('Moment of water pressure', 'P x H / 3', v(withHeight, d.waterMoment, 'kg m')),
    line('Moment of uplift', 'U x bottom width / 2', v(withWidth, d.upliftMoment, 'kg m')),
    line('Safety against overturning', 'Resisting moment / (pressure + uplift moments)', v(withWidth, d.overturning)),
    line('Safety against sliding', '(W - U) / P', v(withWidth, d.shearing)),
  ]

  return lines.map((row, index) => ({ ...row, sr: String(index + 1) }))
}

export default function StopDamDesign({
  inputs,
  estimateNumber,
  villageName,
  districtName,
}: Props) {
  const lines = designLines(inputs)

  return (
    <div>
      <EstimateHeading
        projectName={inputs.projectName}
        tabTitle="Design"
        workName={inputs.workName}
        estimateNumber={estimateNumber}
        villageName={villageName}
        districtName={districtName}
      />

      <div style={tableWrapStyle}>
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={thStyle}>Sr. No.</th>
              <th style={thStyle}>Item</th>
              <th style={thStyle}>Formula</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Value</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.sr}>
                <td style={tdStyle}>{line.sr}</td>
                <td style={tdStyle}>{line.item}</td>
                <td style={tdStyle}>{line.formula}</td>
                <td style={{ ...tdStyle, textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {line.value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={noteStyle}>
        The design formulas are those of the Stop Dam workbook. The values
        here are the designed values; the Input Sheet may adopt other values.
        The safety check uses the adopted bottom width.
      </p>
    </div>
  )
}

const noteStyle: CSSProperties = {
  margin: '10px 0 0',
  fontSize: '12px',
  color: '#4A5A53',
}

const tableWrapStyle: CSSProperties = {
  overflowX: 'auto',
  background: '#FFFFFF',
  border: '1px solid #B8C4BE',
}

const tableStyle: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '14px',
}

const thStyle: CSSProperties = {
  padding: '8px 10px',
  textAlign: 'left',
  background: '#E4EAE7',
  borderBottom: '1px solid #8C9A94',
  borderRight: '1px solid #C3CCC7',
  fontSize: '12px',
}

const tdStyle: CSSProperties = {
  padding: '8px 10px',
  borderBottom: '1px solid #E3E8E5',
  borderRight: '1px solid #E3E8E5',
  verticalAlign: 'top',
}
