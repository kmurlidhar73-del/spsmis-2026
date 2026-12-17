import type { CSSProperties } from 'react'
import type { ContourTrenchInputs } from './contourTrenchInputs'
import EstimateHeading from '../../components/EstimateHeading'
import { round2 } from '../../components/rounding'
import { contourTrenchTotalLength } from './contourTrenchCalc'

// Drawing: average cross section of the Contour Trench, drawn from the
// Input Sheet (depth, top width and bottom width). Nothing is typed here.
// The shape is to scale.

type Props = {
  inputs: ContourTrenchInputs
  locationName: string
  estimateNumber: string
  villageName: string
  districtName: string
}

function shown(value: number): string {
  return String(Number(value.toFixed(3)))
}

function areaText(value: number): string {
  return value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export default function ContourTrenchDrawing({
  inputs,
  estimateNumber,
  villageName,
  districtName,
}: Props) {
  const top = Number(inputs.topWidth)
  const bottom = Number(inputs.bottomWidth)
  const depth = Number(inputs.depth)
  const length = contourTrenchTotalLength(inputs)

  const missing = [
    ['Depth of contour trench', inputs.depth],
    ['Top width of contour trench', inputs.topWidth],
    ['Bottom width of contour trench', inputs.bottomWidth],
  ]
    .filter(([, value]) => value.trim() === '')
    .map(([label]) => label)

  const numbersOk = [top, bottom, depth].every(Number.isFinite)
  const sizesOk = numbersOk && depth > 0 && top > 0 && bottom > 0
  const shapeOk = sizesOk && top >= bottom
  const ready = missing.length === 0 && shapeOk

  // Drawing area inside a 760 x 400 picture.
  const areaLeft = 110
  const areaWidth = 540
  const groundY = 100
  const maxDepth = 190

  let drawing = null

  if (ready) {
    const scale = Math.min(areaWidth / top, maxDepth / depth)
    const drawnTop = top * scale
    const drawnBottom = bottom * scale
    const drawnDepth = depth * scale
    const x0 = areaLeft + (areaWidth - drawnTop) / 2
    const x3 = x0 + drawnTop
    const x1 = x0 + (drawnTop - drawnBottom) / 2
    const x2 = x1 + drawnBottom
    const baseY = groundY + drawnDepth
    const averageWidth = round2((top + bottom) / 2)
    const crossArea = round2(averageWidth * depth)
    const showCentreText = drawnBottom >= 150
    const centreY = groundY + drawnDepth / 2
    const hasLength = Number.isFinite(length) && length > 0

    drawing = (
      <svg
        viewBox="0 0 760 400"
        role="img"
        aria-label="Average cross section of the Contour Trench"
        style={{ width: '100%', maxWidth: '760px', display: 'block' }}
      >
        {/* ground line */}
        <line
          x1={x0 - 50}
          y1={groundY}
          x2={x3 + 50}
          y2={groundY}
          stroke="#7A6A55"
          strokeWidth={1.5}
          strokeDasharray="6 4"
        />

        {/* the contour trench (excavated section) */}
        <polygon
          points={`${x0},${groundY} ${x3},${groundY} ${x2},${baseY} ${x1},${baseY}`}
          fill="#D8C9A8"
          stroke="#5B4A32"
          strokeWidth={2}
        />

        {showCentreText && (
          <>
            <text
              x={(x0 + x3) / 2}
              y={centreY - 8}
              textAnchor="middle"
              fontSize="14"
              fontWeight={700}
              fill="#3E3222"
            >
              Cross section
            </text>
            <text
              x={(x0 + x3) / 2}
              y={centreY + 12}
              textAnchor="middle"
              fontSize="13"
              fill="#3E3222"
            >
              Area {areaText(crossArea)} m²
            </text>
            {hasLength && (
              <text
                x={(x0 + x3) / 2}
                y={centreY + 30}
                textAnchor="middle"
                fontSize="13"
                fill="#3E3222"
              >
                x {shown(length)} m = {areaText(round2(length * averageWidth * depth))} m³
              </text>
            )}
          </>
        )}

        {/* top width */}
        <line x1={x0} y1={groundY - 36} x2={x3} y2={groundY - 36} stroke="#173A32" />
        <line x1={x0} y1={groundY - 42} x2={x0} y2={groundY - 4} stroke="#173A32" />
        <line x1={x3} y1={groundY - 42} x2={x3} y2={groundY - 4} stroke="#173A32" />
        <text
          x={(x0 + x3) / 2}
          y={groundY - 46}
          textAnchor="middle"
          fontSize="14"
          fill="#173A32"
        >
          Top width {shown(top)} m
        </text>

        {/* bottom width */}
        <line x1={x1} y1={baseY + 28} x2={x2} y2={baseY + 28} stroke="#173A32" />
        <line x1={x1} y1={baseY + 4} x2={x1} y2={baseY + 34} stroke="#173A32" />
        <line x1={x2} y1={baseY + 4} x2={x2} y2={baseY + 34} stroke="#173A32" />
        <text
          x={(x1 + x2) / 2}
          y={baseY + 52}
          textAnchor="middle"
          fontSize="14"
          fill="#173A32"
        >
          Bottom width {shown(bottom)} m
        </text>

        {/* depth */}
        <line
          x1={x0 - 30}
          y1={groundY}
          x2={x0 - 30}
          y2={baseY}
          stroke="#173A32"
        />
        <line x1={x0 - 36} y1={groundY} x2={x0 - 24} y2={groundY} stroke="#173A32" />
        <line x1={x0 - 36} y1={baseY} x2={x1 - 4} y2={baseY} stroke="#173A32" />
        <text
          x={x0 - 40}
          y={(groundY + baseY) / 2}
          transform={`rotate(-90 ${x0 - 40} ${(groundY + baseY) / 2})`}
          textAnchor="middle"
          fontSize="14"
          fill="#173A32"
        >
          Depth {shown(depth)} m
        </text>

        <text x={x3 + 10} y={groundY + 16} fontSize="12" fill="#7A6A55">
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
            : !sizesOk
              ? 'Depth and widths must be more than zero to draw the section.'
              : 'Top width cannot be smaller than the bottom width.'}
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
