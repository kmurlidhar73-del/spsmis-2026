import type { CSSProperties, ReactElement } from 'react'
import type { GabionInputs } from './gabionInputs'
import EstimateHeading from '../../components/EstimateHeading'
import { round2 } from '../../components/rounding'

// Drawing of the Gabion, drawn from the Input Sheet (box size, head wall
// length and steps, key walls, side wall, apron and depth of foundation).
// Nothing is typed here. All views are to the same scale.
//
// Plan (seen from above): the head wall across the nala, a side wall on each
// bank beside the head wall end going downstream (one box wide), the key
// walls outside the side walls, and the apron between the side walls.
// Front View (seen from downstream): head wall (a row for every step), the
// side walls (highest next to the head wall), the key walls at the level of
// the top row of the head wall, and the foundation under head and side walls.
// Cross Section of Head Wall: staircase, the steps on the downstream face.
// Side Wall: staircase along its length, highest next to the head wall.

type Props = {
  inputs: GabionInputs
  locationName: string
  estimateNumber: string
  villageName: string
  districtName: string
}

const INK = '#173A32'
const WALL_LINE = '#2B2B2B'
const BOX_FILL = '#ECE8DC'
const FOUNDATION_FILL = '#CFC6AE'
const APRON_FILL = '#F6F2E6'
const SIDE_FILL = '#DDD6C3'

function shown(value: number): string {
  return String(Number(value.toFixed(3)))
}

function toNumber(value: string): number {
  const number = Number(value)

  return value.trim() !== '' && Number.isFinite(number) ? number : 0
}

// A block of boxes: x, y, width and height are in pixels, cellW and cellH
// are the size of one box in pixels.
function boxes(
  keyPrefix: string,
  x: number,
  y: number,
  width: number,
  height: number,
  cellW: number,
  cellH: number,
  fill: string = BOX_FILL
): ReactElement {
  const cols = Math.max(1, Math.ceil(width / cellW - 0.0001))
  const rows = Math.max(1, Math.ceil(height / cellH - 0.0001))

  // Very small boxes are drawn as one block.
  if (cols * rows > 1500 || cellW < 2 || cellH < 2) {
    return (
      <rect
        key={keyPrefix}
        x={x}
        y={y}
        width={width}
        height={height}
        fill={fill}
        stroke={WALL_LINE}
        strokeWidth={1.5}
      />
    )
  }

  const cells: ReactElement[] = []

  for (let column = 0; column < cols; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const left = x + column * cellW
      const top = y + row * cellH

      cells.push(
        <rect
          key={`${keyPrefix}-${column}-${row}`}
          x={left}
          y={top}
          width={Math.min(cellW, x + width - left)}
          height={Math.min(cellH, y + height - top)}
          fill={fill}
          stroke={WALL_LINE}
          strokeWidth={1.5}
        />
      )
    }
  }

  return <g key={keyPrefix}>{cells}</g>
}

export default function GabionDrawing({
  inputs,
  estimateNumber,
  villageName,
  districtName,
}: Props) {
  const boxLength = toNumber(inputs.boxLength)
  const boxWidth = toNumber(inputs.boxWidth)
  const boxHeight = toNumber(inputs.boxHeight)
  const depth = toNumber(inputs.foundationDepth)
  const headLength = toNumber(inputs.headLength)
  const steps = Math.trunc(toNumber(inputs.headSteps))
  const sideLength = toNumber(inputs.sideLength)
  const keyLeft = toNumber(inputs.keyLengthLeft)
  const keyRight = toNumber(inputs.keyLengthRight)
  const across = Math.trunc(toNumber(inputs.keyAcross))
  const apronLength = toNumber(inputs.apronLength)
  const apronWidth = toNumber(inputs.apronWidth)

  const required: [number, string][] = [
    [boxLength, 'Length of box'],
    [boxWidth, 'Width of box'],
    [boxHeight, 'Height of box'],
    [depth, 'Depth of foundation'],
    [headLength, 'Length of head wall'],
    [steps, 'Number of steps in head wall'],
    [sideLength, 'Length of side wall'],
    [keyLeft, 'Length of key wall (left)'],
    [keyRight, 'Length of key wall (right)'],
    [across, 'Boxes across in key wall'],
    [apronLength, 'Length of apron'],
    [apronWidth, 'Width of apron'],
  ]

  const missing = required.filter(([value]) => !(value > 0)).map(([, label]) => label)
  const ready = missing.length === 0

  let drawing: ReactElement | null = null

  if (ready) {
    // ---- sizes in metres ----
    const headWidth = steps * boxWidth // bottom row of the stepped head wall
    const keyWidth = across * boxWidth
    const sideWidth = boxWidth // the side wall is one box wide
    const sideSteps = Math.ceil(round2(sideLength / boxLength)) // boxes in its bottom row
    const sideBoxes = (sideSteps * (sideSteps + 1)) / 2
    const headHeight = steps * boxHeight
    const sideHeight = sideSteps * boxHeight
    const totalLength = round2(keyLeft + sideWidth + headLength + sideWidth + keyRight)

    // ---- the picture is 860 wide; all views share one scale ----
    const width = 860
    const marginX = 110
    const plotWidth = width - 2 * marginX

    const xMin = Math.min(
      -sideWidth - keyLeft,
      headLength / 2 - apronLength / 2
    )
    const xMax = Math.max(
      headLength + sideWidth + keyRight,
      headLength / 2 + apronLength / 2
    )
    const planDepth = Math.max(
      headWidth + Math.max(sideLength, apronWidth),
      keyWidth
    )
    const frontHeight = Math.max(headHeight, sideHeight, boxHeight)
    const lowerHeight = Math.max(headHeight, sideHeight)

    const scale = Math.min(
      plotWidth / (xMax - xMin),
      190 / planDepth,
      130 / (frontHeight + depth),
      130 / (lowerHeight + depth)
    )

    // The plan and the front view are centred in the picture.
    const offsetX = (width - (xMax - xMin) * scale) / 2
    const px = (x: number) => offsetX + (x - xMin) * scale

    // ---- vertical layout ----
    const planTop = 70
    const planBottom = planTop + planDepth * scale
    const planTitleY = planBottom + 66
    const frontTop = planTitleY + 58
    const groundY = frontTop + frontHeight * scale
    const frontBottom = groundY + depth * scale
    const frontTitleY = frontBottom + 40
    const lowerGround = frontTitleY + 52 + lowerHeight * scale
    const lowerBottom = lowerGround + depth * scale
    const lowerTitleY = lowerBottom + 34
    const noteY = lowerTitleY + 26
    const totalHeight = noteY + 16

    const py = (y: number) => planTop + y * scale
    const bandHeight = depth * scale

    const arrowStyle = { stroke: INK, strokeWidth: 1, fill: 'none' }

    const dimension = (
      keyName: string,
      x1: number,
      y1: number,
      x2: number,
      y2: number
    ) => (
      <line
        key={keyName}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        {...arrowStyle}
        markerStart="url(#gabion-arrow-start)"
        markerEnd="url(#gabion-arrow-end)"
      />
    )

    const label = (
      text: string,
      x: number,
      y: number,
      anchor: 'start' | 'middle' | 'end',
      size = 14,
      weight: number | string = 400
    ) => (
      <text
        x={x}
        y={y}
        textAnchor={anchor}
        fontSize={size}
        fontWeight={weight}
        fill="#1A1A1A"
      >
        {text}
      </text>
    )

    const leader = (keyName: string, x1: number, y1: number, x2: number, y2: number) => (
      <line
        key={keyName}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        {...arrowStyle}
        markerEnd="url(#gabion-arrow-end)"
      />
    )

    const headMiddle = px(headLength / 2)
    const apronTextY = py(headWidth + apronWidth * 0.62)

    // ---- the two lower views: centred at a quarter and three quarters ----
    const crossWidth = steps * boxWidth * scale
    const sideViewWidth = sideSteps * boxLength * scale
    // Each view with the words beside it; the pair is centred, close together.
    const crossBlock = 70 + crossWidth + 84
    const sideBlock = 90 + sideViewWidth + 84
    const pairGap = 24
    const pairStart = (width - (crossBlock + pairGap + sideBlock)) / 2
    const crossLeft = pairStart + 70
    const sideViewLeft = pairStart + crossBlock + pairGap + 90

    const crossBoxes: ReactElement[] = []

    for (let row = 0; row < steps; row += 1) {
      for (let column = 0; column < steps - row; column += 1) {
        crossBoxes.push(
          <rect
            key={`cross-${row}-${column}`}
            x={crossLeft + column * boxWidth * scale}
            y={lowerGround - (row + 1) * boxHeight * scale}
            width={boxWidth * scale}
            height={boxHeight * scale}
            fill={BOX_FILL}
            stroke={WALL_LINE}
            strokeWidth={1.5}
          />
        )
      }
    }

    const sideViewBoxes: ReactElement[] = []

    for (let column = 0; column < sideSteps; column += 1) {
      for (let row = 0; row < sideSteps - column; row += 1) {
        sideViewBoxes.push(
          <rect
            key={`side-${column}-${row}`}
            x={sideViewLeft + column * boxLength * scale}
            y={lowerGround - (row + 1) * boxHeight * scale}
            width={boxLength * scale}
            height={boxHeight * scale}
            fill={SIDE_FILL}
            stroke={WALL_LINE}
            strokeWidth={1.5}
          />
        )
      }
    }

    const foundationText = (text: string, x: number, top: number, size = 12) =>
      bandHeight >= 16
        ? label(text, x, top + bandHeight / 2 + 4, 'middle', size)
        : label(text, x, top + bandHeight + 16, 'middle', size)

    drawing = (
      <svg
        viewBox={`0 0 ${width} ${Math.round(totalHeight)}`}
        role="img"
        aria-label="Plan, front view, cross section of head wall and side wall of the Gabion"
        style={{ width: '100%', maxWidth: '860px', display: 'block' }}
      >
        <defs>
          <marker
            id="gabion-arrow-start"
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
            id="gabion-arrow-end"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="8"
            markerHeight="8"
            orient="auto"
          >
            <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke={INK} strokeWidth="1" />
          </marker>
        </defs>

        {/* ================= PLAN ================= */}

        {/* apron */}
        <rect
          x={px(headLength / 2 - apronLength / 2)}
          y={py(headWidth)}
          width={apronLength * scale}
          height={apronWidth * scale}
          fill={APRON_FILL}
          stroke={WALL_LINE}
          strokeWidth={1}
          strokeDasharray="5 3"
        />

        {/* head wall (boxes run along the wall, steps give the width) */}
        {boxes(
          'plan-head',
          px(0),
          py(0),
          headLength * scale,
          headWidth * scale,
          boxLength * scale,
          boxWidth * scale
        )}

        {/* key walls, outside the side walls, in line with the head wall */}
        {boxes(
          'plan-key-left',
          px(-sideWidth - keyLeft),
          py(0),
          keyLeft * scale,
          keyWidth * scale,
          boxLength * scale,
          boxWidth * scale
        )}
        {boxes(
          'plan-key-right',
          px(headLength + sideWidth),
          py(0),
          keyRight * scale,
          keyWidth * scale,
          boxLength * scale,
          boxWidth * scale
        )}

        {/* side walls: from the head wall level going downstream */}
        {boxes(
          'plan-side-left',
          px(-sideWidth),
          py(0),
          sideWidth * scale,
          (headWidth + sideLength) * scale,
          boxWidth * scale,
          boxLength * scale,
          SIDE_FILL
        )}
        {boxes(
          'plan-side-right',
          px(headLength),
          py(0),
          sideWidth * scale,
          (headWidth + sideLength) * scale,
          boxWidth * scale,
          boxLength * scale,
          SIDE_FILL
        )}

        {/* names */}
        {label('Head Wall', headMiddle, planTop - 36, 'middle')}
        {leader('plan-head-leader', headMiddle, planTop - 32, headMiddle, planTop - 3)}
        {label('Key Wall', px(-sideWidth - keyLeft) - 8, py(keyWidth / 2) + 5, 'end')}
        {label(
          'Key Wall',
          px(headLength + sideWidth + keyRight) + 8,
          py(keyWidth / 2) + 5,
          'start'
        )}
        {label(
          'Side Wall',
          px(-sideWidth) - 8,
          py(headWidth + sideLength / 2) + 5,
          'end'
        )}
        {label('Apron', headMiddle, apronTextY, 'middle')}
        {label(
          `${shown(apronLength)} m × ${shown(apronWidth)} m`,
          headMiddle,
          apronTextY + 18,
          'middle',
          13
        )}

        {/* sizes */}
        {dimension(
          'plan-key-left-size',
          px(-sideWidth - keyLeft),
          planTop - 14,
          px(-sideWidth),
          planTop - 14
        )}
        {label(`${shown(keyLeft)} m`, px(-sideWidth - keyLeft / 2), planTop - 20, 'middle')}
        {dimension(
          'plan-key-right-size',
          px(headLength + sideWidth),
          planTop - 14,
          px(headLength + sideWidth + keyRight),
          planTop - 14
        )}
        {label(
          `${shown(keyRight)} m`,
          px(headLength + sideWidth + keyRight / 2),
          planTop - 20,
          'middle'
        )}
        {dimension(
          'plan-head-size',
          px(0),
          py(headWidth) + 22,
          px(headLength),
          py(headWidth) + 22
        )}
        {label(`${shown(headLength)} m`, headMiddle, py(headWidth) + 17, 'middle')}
        {dimension(
          'plan-side-size',
          px(headLength + sideWidth + keyRight) + 20,
          py(headWidth),
          px(headLength + sideWidth + keyRight) + 20,
          py(headWidth + sideLength)
        )}
        {label(
          `${shown(sideLength)} m`,
          px(headLength + sideWidth + keyRight) + 28,
          py(headWidth + sideLength / 2) + 5,
          'start'
        )}
        {dimension(
          'plan-total-size',
          px(-sideWidth - keyLeft),
          planBottom + 34,
          px(headLength + sideWidth + keyRight),
          planBottom + 34
        )}
        {label(
          `Total length = key wall ${shown(keyLeft)} + side wall ${shown(sideWidth)} + head wall ${shown(headLength)} + side wall ${shown(sideWidth)} + key wall ${shown(keyRight)} = ${shown(totalLength)} m`,
          width / 2,
          planBottom + 28,
          'middle',
          12
        )}

        {label('Plan', width / 2, planTitleY, 'middle', 15, 700)}

        {/* ================= FRONT VIEW ================= */}

        {/* foundation under the head wall and the side walls */}
        <rect
          x={px(-sideWidth)}
          y={groundY}
          width={(headLength + 2 * sideWidth) * scale}
          height={bandHeight}
          fill={FOUNDATION_FILL}
          stroke={WALL_LINE}
          strokeWidth={1.5}
        />

        {/* head wall: one row of boxes for every step */}
        {boxes(
          'front-head',
          px(0),
          groundY - headHeight * scale,
          headLength * scale,
          headHeight * scale,
          boxLength * scale,
          boxHeight * scale
        )}

        {/* key walls: one row, in line with the top row of the head wall */}
        {boxes(
          'front-key-left',
          px(-sideWidth - keyLeft),
          groundY - headHeight * scale,
          keyLeft * scale,
          boxHeight * scale,
          boxLength * scale,
          boxHeight * scale
        )}
        {boxes(
          'front-key-right',
          px(headLength + sideWidth),
          groundY - headHeight * scale,
          keyRight * scale,
          boxHeight * scale,
          boxLength * scale,
          boxHeight * scale
        )}

        {/* side walls seen from the front: highest next to the head wall */}
        {boxes(
          'front-side-left',
          px(-sideWidth),
          groundY - sideHeight * scale,
          sideWidth * scale,
          sideHeight * scale,
          boxWidth * scale,
          boxHeight * scale,
          SIDE_FILL
        )}
        {boxes(
          'front-side-right',
          px(headLength),
          groundY - sideHeight * scale,
          sideWidth * scale,
          sideHeight * scale,
          boxWidth * scale,
          boxHeight * scale,
          SIDE_FILL
        )}

        {/* names */}
        {label('Head Wall', headMiddle, groundY - frontHeight * scale - 36, 'middle')}
        {leader(
          'front-head-leader',
          headMiddle,
          groundY - frontHeight * scale - 32,
          headMiddle,
          groundY - headHeight * scale - 3
        )}
        {label(
          'Key Wall',
          px(-sideWidth - keyLeft) - 8,
          groundY - headHeight * scale + (boxHeight * scale) / 2 + 5,
          'end'
        )}
        {label(
          'Key Wall',
          px(headLength + sideWidth + keyRight) + 8,
          groundY - headHeight * scale + (boxHeight * scale) / 2 + 5,
          'start'
        )}
        {label('Side Wall', px(0), groundY - frontHeight * scale - 8, 'end')}
        {label('Side Wall', px(headLength), groundY - frontHeight * scale - 8, 'start')}
        {foundationText(
          `Foundation  ${shown(depth)} m`,
          headMiddle,
          groundY,
          14
        )}

        {label('Front View (from downstream)', width / 2, frontTitleY, 'middle', 15, 700)}

        {/* ================= CROSS SECTION OF HEAD WALL ================= */}

        {crossBoxes}
        <rect
          x={crossLeft}
          y={lowerGround}
          width={crossWidth}
          height={bandHeight}
          fill={FOUNDATION_FILL}
          stroke={WALL_LINE}
          strokeWidth={1.5}
        />
        {foundationText('Foundation', crossLeft + crossWidth / 2, lowerGround, 11)}
        {label('Upstream', crossLeft - 8, lowerGround - (boxHeight * scale) / 2 + 4, 'end', 12)}
        {label(
          'Downstream',
          crossLeft + crossWidth + 8,
          lowerGround - (boxHeight * scale) / 2 + 4,
          'start',
          12
        )}
        {label(
          `${steps} step${steps === 1 ? '' : 's'}: ${(steps * (steps + 1)) / 2} box${steps === 1 ? '' : 'es'} per meter`,
          crossLeft + crossWidth / 2,
          lowerGround - steps * boxHeight * scale - 12,
          'middle',
          12
        )}
        {label(
          'Cross Section of Head Wall',
          crossLeft + crossWidth / 2,
          lowerTitleY,
          'middle',
          15,
          700
        )}

        {/* ================= SIDE WALL ================= */}

        {sideViewBoxes}
        <rect
          x={sideViewLeft}
          y={lowerGround}
          width={sideViewWidth}
          height={bandHeight}
          fill={FOUNDATION_FILL}
          stroke={WALL_LINE}
          strokeWidth={1.5}
        />
        {foundationText('Foundation', sideViewLeft + sideViewWidth / 2, lowerGround, 11)}
        {label(
          'Head wall end',
          sideViewLeft - 8,
          lowerGround - sideHeight * scale + (boxHeight * scale) / 2 + 4,
          'end',
          12
        )}
        {label(
          'Downstream',
          sideViewLeft + sideViewWidth + 8,
          lowerGround - (boxHeight * scale) / 2 + 4,
          'start',
          12
        )}
        {label(
          `${sideBoxes} boxes in each side wall`,
          sideViewLeft + sideViewWidth / 2,
          lowerGround - sideHeight * scale - 12,
          'middle',
          12
        )}
        {label(
          'Side Wall (one wall)',
          sideViewLeft + sideViewWidth / 2,
          lowerTitleY,
          'middle',
          15,
          700
        )}

        {label(
          `Box ${shown(boxLength)} × ${shown(boxWidth)} × ${shown(boxHeight)} m   |   Head wall: ${steps} step${steps === 1 ? '' : 's'}, height ${shown(round2(headHeight))} m   |   Key wall: ${across} box${across === 1 ? '' : 'es'} across, one row`,
          width / 2,
          noteY,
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
