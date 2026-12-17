import type { CSSProperties, ReactElement } from 'react'
import type { FarmPondInputs } from './farmPondInputs'
import EstimateHeading from '../../components/EstimateHeading'
import { calculateFarmPond } from './farmPondCalc'

// Drawing of the Farm Pond, drawn from the Input Sheet. Nothing is typed
// here. Both views are to the same scale.
//
// Plan (seen from above): the top rectangle of the pond and the bottom
// rectangle inside it (each side pulled in by depth x slope, dashed corner
// lines), the inlet near the bottom corner of the left side and the outlet
// near the top corner of the right side (hatched stone).
// Cross Section: the trapezoid (top length, bottom length, depth, slope)
// with the ground line.

type Props = {
  inputs: FarmPondInputs
  locationName: string
  estimateNumber: string
  villageName: string
  districtName: string
}

const INK = '#173A32'
const TOP_FILL = '#EEF3F8'
const BOTTOM_FILL = '#CFDCEA'
// Distance of the inlet / outlet from the corner of the pond, meter.
const CORNER_GAP = 1.5

function shown(value: number): string {
  return String(Number(value.toFixed(2)))
}

function toNumber(value: string): number {
  const number = Number(value)

  return value.trim() !== '' && Number.isFinite(number) ? number : 0
}

export default function FarmPondDrawing({
  inputs,
  estimateNumber,
  villageName,
  districtName,
}: Props) {
  const result = calculateFarmPond(inputs)

  const topLength = toNumber(inputs.topLength)
  const topWidth = toNumber(inputs.topWidth)
  const depth = toNumber(inputs.depth)
  const slope = toNumber(inputs.sideSlope)
  const inletLength = toNumber(inputs.inletLength)
  const inletWidth = toNumber(inputs.inletWidth)
  const outletWidth = toNumber(inputs.outletWidth)
  const outletLength = result.hydraulic.outletLength

  const needed: [string, boolean][] = [
    ['Top length of pond', topLength > 0],
    ['Top width of pond', topWidth > 0],
    ['Depth of pond', depth > 0],
    ['Side slope', slope > 0],
    ['Length of inlet', inletLength > 0],
    ['Width of inlet', inletWidth > 0],
    ['Width of outlet', outletWidth > 0],
    [
      "Catchment area, Dicken's coefficient and Height of flow over weir",
      outletLength > 0,
    ],
  ]
  const missing = needed.filter(([, ok]) => !ok).map(([name]) => name)
  const ready = missing.length === 0

  let drawing: ReactElement | null = null

  if (ready) {
    const width = 860
    const offset = result.sideOffset
    const bottomLength = result.bottomLength
    const bottomWidth = result.bottomWidth

    // One scale for both views.
    const scale = Math.min(460 / topLength, 300 / topWidth, 150 / depth)

    const x0 = (width - topLength * scale) / 2
    const y0 = 70
    const planBottom = y0 + topWidth * scale
    const bx = x0 + offset * scale
    const by = y0 + offset * scale
    const gap = CORNER_GAP * scale

    // Inlet: left side, near the bottom corner. Outlet: right side, near the
    // top corner. Strips run along the edge; the width points outward.
    const inletH = Math.min(inletLength * scale, topWidth * scale - gap)
    const outletH = Math.min(outletLength * scale, topWidth * scale - gap)
    const inletY = planBottom - gap - inletH
    const outletY = y0 + gap
    const inletW = inletWidth * scale
    const outletW = outletWidth * scale

    // Cross section.
    const crossTitleY = planBottom + 74
    const groundY = crossTitleY + 34
    const crossBottom = groundY + depth * scale
    const bl = x0 + offset * scale
    const br = x0 + topLength * scale - offset * scale
    const totalHeight = crossBottom + 62

    const label = (
      text: string,
      x: number,
      y: number,
      anchor: 'start' | 'middle' | 'end' = 'middle',
      size = 12,
      weight = 400
    ) => (
      <text
        x={x}
        y={y}
        textAnchor={anchor}
        fontSize={size}
        fontWeight={weight}
        fill={INK}
        fontFamily="Arial, sans-serif"
      >
        {text}
      </text>
    )

    const dim = (x1: number, y1: number, x2: number, y2: number) => (
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={INK}
        strokeWidth={1}
        markerStart="url(#farmPond-arrow-start)"
        markerEnd="url(#farmPond-arrow-end)"
      />
    )

    const dimX = x0 - Math.max(inletW, 0) - 62

    drawing = (
      <svg
        viewBox={`0 0 ${width} ${Math.round(totalHeight)}`}
        role="img"
        aria-label="Plan and cross section of the Farm Pond"
        style={{ width: '100%', maxWidth: '860px', display: 'block' }}
      >
        <defs>
          <marker
            id="farmPond-arrow-start"
            viewBox="0 0 10 10"
            refX="1"
            refY="5"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path d="M 9 1 L 1 5 L 9 9" fill="none" stroke={INK} strokeWidth="1" />
          </marker>
          <marker
            id="farmPond-arrow-end"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="8"
            markerHeight="8"
            orient="auto"
          >
            <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke={INK} strokeWidth="1" />
          </marker>
          <pattern
            id="farmPond-stone"
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="6" stroke="#555" strokeWidth="1.5" />
          </pattern>
        </defs>

        {/* ================= PLAN ================= */}
        {label('Plan', width / 2, 30, 'middle', 15, 700)}

        <rect
          x={x0}
          y={y0}
          width={topLength * scale}
          height={topWidth * scale}
          fill={TOP_FILL}
          stroke="#000"
          strokeWidth={2}
        />
        <rect
          x={bx}
          y={by}
          width={bottomLength * scale}
          height={bottomWidth * scale}
          fill={BOTTOM_FILL}
          stroke="#000"
          strokeWidth={1.5}
        />
        {[
          [x0, y0, bx, by],
          [x0 + topLength * scale, y0, bx + bottomLength * scale, by],
          [x0, planBottom, bx, by + bottomWidth * scale],
          [
            x0 + topLength * scale,
            planBottom,
            bx + bottomLength * scale,
            by + bottomWidth * scale,
          ],
        ].map(([ax, ay, cx, cy], index) => (
          <line
            key={`corner-${index}`}
            x1={ax}
            y1={ay}
            x2={cx}
            y2={cy}
            stroke="#777"
            strokeWidth={1}
            strokeDasharray="4 3"
          />
        ))}

        {/* inlet (left, near the bottom corner) */}
        <rect
          x={x0 - inletW}
          y={inletY}
          width={inletW}
          height={inletH}
          fill="url(#farmPond-stone)"
          stroke="#000"
        />
        {label('Inlet', x0 - inletW - 6, inletY + inletH / 2 - 4, 'end', 12, 700)}
        {label(
          `${shown(inletLength)} × ${shown(inletWidth)}`,
          x0 - inletW - 6,
          inletY + inletH / 2 + 12,
          'end',
          12
        )}

        {/* outlet (right, near the top corner) */}
        <rect
          x={x0 + topLength * scale}
          y={outletY}
          width={outletW}
          height={outletH}
          fill="url(#farmPond-stone)"
          stroke="#000"
        />
        {label(
          'Outlet',
          x0 + topLength * scale + outletW + 6,
          outletY + outletH / 2 - 4,
          'start',
          12,
          700
        )}
        {label(
          `${shown(outletLength)} × ${shown(outletWidth)}`,
          x0 + topLength * scale + outletW + 6,
          outletY + outletH / 2 + 12,
          'start',
          12
        )}

        {label(
          `Bottom ${shown(bottomLength)} × ${shown(bottomWidth)}`,
          width / 2,
          by + (bottomWidth * scale) / 2 + 4,
          'middle',
          12
        )}

        {/* dimensions */}
        {dim(x0, y0 - 14, x0 + topLength * scale, y0 - 14)}
        {label(`Top length ${shown(topLength)}`, width / 2, y0 - 20, 'middle', 12)}
        {dim(dimX, y0, dimX, planBottom)}
        <text
          transform={`translate(${dimX - 6},${(y0 + planBottom) / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize={12}
          fill={INK}
          fontFamily="Arial, sans-serif"
        >
          {`Top width ${shown(topWidth)}`}
        </text>
        {dim(x0, planBottom + 18, bx, planBottom + 18)}
        {label(shown(offset), (x0 + bx) / 2, planBottom + 34, 'middle', 12)}
        {label(
          'dashed lines = side slope (offset = depth × slope)',
          width / 2 + 120,
          planBottom + 34,
          'middle',
          11
        )}

        {/* ================= CROSS SECTION ================= */}
        {label('Cross Section', width / 2, crossTitleY, 'middle', 15, 700)}

        <line
          x1={x0 - 30}
          y1={groundY}
          x2={x0 + topLength * scale + 30}
          y2={groundY}
          stroke="#555"
          strokeDasharray="6 3"
        />
        <polygon
          points={`${x0},${groundY} ${x0 + topLength * scale},${groundY} ${br},${crossBottom} ${bl},${crossBottom}`}
          fill={BOTTOM_FILL}
          stroke="#000"
          strokeWidth={2}
        />
        {dim(x0, groundY - 14, x0 + topLength * scale, groundY - 14)}
        {label(`Top ${shown(topLength)}`, width / 2, groundY - 20, 'middle', 12)}
        {dim(bl, crossBottom + 16, br, crossBottom + 16)}
        {label(`Bottom ${shown(bottomLength)}`, width / 2, crossBottom + 34, 'middle', 12)}
        {dim(
          x0 + topLength * scale + 45,
          groundY,
          x0 + topLength * scale + 45,
          crossBottom
        )}
        {label(
          `Depth ${shown(depth)}`,
          x0 + topLength * scale + 52,
          (groundY + crossBottom) / 2 + 4,
          'start',
          12
        )}
        {label(
          `Slope V:H = 1:${shown(slope)}`,
          width / 2,
          (groundY + crossBottom) / 2 + 4,
          'middle',
          12
        )}
      </svg>
    )
  }

  return (
    <div>
      {!ready && (
        <p role="status" style={noticeStyle}>
          Fill these in the Input Sheet to see the drawing: {missing.join(', ')}.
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
