import type { CSSProperties } from 'react'
import type { FarmBundingInputs } from './farmBundingInputs'
import EstimateHeading from '../../components/EstimateHeading'
import { round2 } from '../../components/rounding'

// Drawing: average cross section of the Earthen Farm Bund, drawn from the
// Input Sheet (top width, height and the two side slopes). Nothing is typed
// here. The shape is to scale.

type Props = {
  inputs: FarmBundingInputs
  locationName: string
  estimateNumber: string
  villageName: string
  districtName: string
}

function shown(value: number): string {
  return String(Number(value.toFixed(3)))
}

export default function EarthenFarmBundingDrawing({
  inputs,
  estimateNumber,
  villageName,
  districtName,
}: Props) {
  const top = Number(inputs.topWidth)
  const us = Number(inputs.usSlope)
  const ds = Number(inputs.dsSlope)
  const height = Number(inputs.height)

  const missing = [
    ['Top width of bund', inputs.topWidth],
    ['Upstream slope', inputs.usSlope],
    ['Downstream slope', inputs.dsSlope],
    ['Height of bund', inputs.height],
  ]
    .filter(([, value]) => value.trim() === '')
    .map(([label]) => label)

  const usRun = height * us
  const dsRun = height * ds
  const bottom = top + usRun + dsRun
  const ready =
    missing.length === 0 &&
    [top, us, ds, height].every(Number.isFinite) &&
    height > 0 &&
    bottom > 0

  // Drawing area inside a 760 x 400 picture.
  const areaLeft = 110
  const areaWidth = 540
  const baseY = 300
  const maxHeight = 190

  let drawing = null

  if (ready) {
    const scale = Math.min(areaWidth / bottom, maxHeight / height)
    const drawnWidth = bottom * scale
    const drawnHeight = height * scale
    const x0 = areaLeft + (areaWidth - drawnWidth) / 2
    const x1 = x0 + usRun * scale
    const x2 = x1 + top * scale
    const x3 = x0 + drawnWidth
    const topY = baseY - drawnHeight

    drawing = (
      <svg
        viewBox="0 0 760 400"
        role="img"
        aria-label="Average cross section of the Earthen Farm Bund"
        style={{ width: '100%', maxWidth: '760px', display: 'block' }}
      >
        {/* ground line */}
        <line
          x1={x0 - 50}
          y1={baseY}
          x2={x3 + 50}
          y2={baseY}
          stroke="#7A6A55"
          strokeWidth={1.5}
          strokeDasharray="6 4"
        />

        {/* the bund */}
        <polygon
          points={`${x0},${baseY} ${x1},${topY} ${x2},${topY} ${x3},${baseY}`}
          fill="#D8C9A8"
          stroke="#5B4A32"
          strokeWidth={2}
        />

        {/* top width */}
        <line x1={x1} y1={topY - 16} x2={x2} y2={topY - 16} stroke="#173A32" />
        <line x1={x1} y1={topY - 22} x2={x1} y2={topY - 10} stroke="#173A32" />
        <line x1={x2} y1={topY - 22} x2={x2} y2={topY - 10} stroke="#173A32" />
        <text
          x={(x1 + x2) / 2}
          y={topY - 24}
          textAnchor="middle"
          fontSize="14"
          fill="#173A32"
        >
          Top width {shown(top)} m
        </text>

        {/* bottom width */}
        <line x1={x0} y1={baseY + 28} x2={x3} y2={baseY + 28} stroke="#173A32" />
        <line x1={x0} y1={baseY + 22} x2={x0} y2={baseY + 34} stroke="#173A32" />
        <line x1={x3} y1={baseY + 22} x2={x3} y2={baseY + 34} stroke="#173A32" />
        <text
          x={(x0 + x3) / 2}
          y={baseY + 50}
          textAnchor="middle"
          fontSize="14"
          fill="#173A32"
        >
          Bottom width {shown(round2(bottom))} m
        </text>

        {/* height */}
        <line
          x1={x0 - 30}
          y1={topY}
          x2={x0 - 30}
          y2={baseY}
          stroke="#173A32"
        />
        <line x1={x0 - 36} y1={topY} x2={x0 - 24} y2={topY} stroke="#173A32" />
        <line x1={x0 - 36} y1={baseY} x2={x0 - 24} y2={baseY} stroke="#173A32" />
        <text
          x={x0 - 40}
          y={(topY + baseY) / 2}
          transform={`rotate(-90 ${x0 - 40} ${(topY + baseY) / 2})`}
          textAnchor="middle"
          fontSize="14"
          fill="#173A32"
        >
          Height {shown(height)} m
        </text>

        {/* side slopes (V:H) */}
        <text
          x={x0 + (x1 - x0) / 2 - 8}
          y={topY + drawnHeight / 2 - 10}
          textAnchor="end"
          fontSize="13"
          fill="#5B4A32"
        >
          Upstream 1 : {shown(us)}
        </text>
        <text
          x={x2 + (x3 - x2) / 2 + 8}
          y={topY + drawnHeight / 2 - 10}
          textAnchor="start"
          fontSize="13"
          fill="#5B4A32"
        >
          Downstream 1 : {shown(ds)}
        </text>

        <text x={x0 - 50} y={baseY + 16} fontSize="12" fill="#7A6A55">
          Ground level
        </text>
      </svg>
    )
  }

  return (
    <div>
      {!ready && (
        <p role="status" style={noticeStyle}>
          {missing.length > 0
            ? `Fill these in the Input Sheet to see the drawing: ${missing.join(', ')}.`
            : 'Height and widths must be more than zero to draw the section.'}
        </p>
      )}

      <EstimateHeading
        projectName={inputs.projectName}
        tabTitle="Drawing"
        workName={inputs.workName}
        estimateNumber={estimateNumber}
        villageName={villageName}
        districtName={districtName}
      />

      <div style={sheetStyle}>{drawing}</div>
    </div>
  )
}

const noticeStyle: CSSProperties = {
  margin: '0 0 12px',
  padding: '10px 14px',
  background: '#FFF8E1',
  border: '1px solid #E8D48A',
  borderRadius: '8px',
  fontSize: '14px',
}

const sheetStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'center',
  minHeight: '120px',
  padding: '16px',
  background: '#FFFFFF',
  border: '1px solid #B8C4BE',
}