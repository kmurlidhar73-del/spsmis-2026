import type { CSSProperties } from 'react'
import type { BoulderCheckInputs } from './boulderCheckInputs'
import { calculateBoulderCheck } from './boulderCheckCalc'
import EstimateHeading from '../../components/EstimateHeading'
import { round2 } from '../../components/rounding'

// Drawing: cross section of the Boulder Check, drawn from the Input Sheet
// (top width, the two side slopes, the highest point of the Measurement Sheet
// and the two foundation trenches). Nothing is typed here. The shape is to
// scale.

type Props = {
  inputs: BoulderCheckInputs
  locationName: string
  estimateNumber: string
  villageName: string
  districtName: string
}

function shown(value: number): string {
  return String(Number(value.toFixed(3)))
}

export default function BoulderCheckDrawing({
  inputs,
  estimateNumber,
  villageName,
  districtName,
}: Props) {
  const top = Number(inputs.topWidth)
  const us = Number(inputs.usSlope)
  const ds = Number(inputs.dsSlope)
  const fDepth = Number(inputs.foundationDepth)
  const fWidth = Number(inputs.foundationWidth)

  // Height = the highest point of the Measurement Sheet.
  const height = calculateBoulderCheck(inputs).maxHeight

  const missing = [
    ['Top width of Boulder Check', inputs.topWidth],
    ['Upstream slope', inputs.usSlope],
    ['Downstream slope', inputs.dsSlope],
    ['Heights in the Measurement Sheet', height > 0 ? 'ok' : ''],
  ]
    .filter(([, value]) => value.trim() === '')
    .map(([label]) => label)

  const usRun = height * us
  const dsRun = height * ds
  const bottom = top + usRun + dsRun
  const ready =
    missing.length === 0 &&
    [top, us, ds].every(Number.isFinite) &&
    height > 0 &&
    bottom > 0

  // The two foundation trenches are drawn only when their size is typed.
  const trenches =
    inputs.foundationDepth.trim() !== '' &&
    inputs.foundationWidth.trim() !== '' &&
    Number.isFinite(fDepth) &&
    Number.isFinite(fWidth) &&
    fDepth > 0 &&
    fWidth > 0

  // Drawing area inside a 760 x 400 picture.
  const areaLeft = 110
  const areaWidth = 540
  const baseY = 280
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
    const trenchWidth = Math.min(fWidth * scale, drawnWidth / 2)
    const trenchDepth = fDepth * scale
    const dimY = baseY + (trenches ? trenchDepth : 0) + 28

    drawing = (
      <svg
        viewBox="0 0 760 400"
        role="img"
        aria-label="Cross section of the Boulder Check"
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

        {/* foundation trenches, upstream and downstream, filled with boulders */}
        {trenches && (
          <>
            <rect
              x={x0}
              y={baseY}
              width={trenchWidth}
              height={trenchDepth}
              fill="#BFB08C"
              stroke="#5B4A32"
              strokeWidth={1.5}
            />
            <rect
              x={x3 - trenchWidth}
              y={baseY}
              width={trenchWidth}
              height={trenchDepth}
              fill="#BFB08C"
              stroke="#5B4A32"
              strokeWidth={1.5}
            />
          </>
        )}

        {/* the Boulder Check */}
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

        {/* base width */}
        <line x1={x0} y1={dimY} x2={x3} y2={dimY} stroke="#173A32" />
        <line x1={x0} y1={dimY - 6} x2={x0} y2={dimY + 6} stroke="#173A32" />
        <line x1={x3} y1={dimY - 6} x2={x3} y2={dimY + 6} stroke="#173A32" />
        <text
          x={(x0 + x3) / 2}
          y={dimY + 22}
          textAnchor="middle"
          fontSize="14"
          fill="#173A32"
        >
          Base width {shown(round2(bottom))} m
        </text>

        {/* foundation trench size */}
        {trenches && (
          <text
            x={(x0 + x3) / 2}
            y={dimY + 44}
            textAnchor="middle"
            fontSize="13"
            fill="#5B4A32"
          >
            Foundation trench on both sides: {shown(fWidth)} m wide, {shown(fDepth)} m deep
          </text>
        )}

        {/* height */}
        <line
          x1={x0 - 60}
          y1={topY}
          x2={x0 - 60}
          y2={baseY}
          stroke="#173A32"
        />
        <line x1={x0 - 66} y1={topY} x2={x0 - 54} y2={topY} stroke="#173A32" />
        <line x1={x0 - 66} y1={baseY} x2={x0 - 54} y2={baseY} stroke="#173A32" />
        <text
          x={x0 - 70}
          y={(topY + baseY) / 2}
          transform={`rotate(-90 ${x0 - 70} ${(topY + baseY) / 2})`}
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

        <text x={x3 + 8} y={baseY - 6} fontSize="12" fill="#7A6A55">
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