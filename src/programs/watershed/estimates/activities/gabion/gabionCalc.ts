import type { GabionInputs } from './gabionInputs'
import { round2 } from '../../components/rounding'

// Calculations of the Gabion estimate, from the Input Sheet.
// The Quantity Sheet shows these rows. The Abstract multiplies the same
// quantities by the SOR rates, so both always agree.
//
// All percentages are typed as 0-100 on the Input Sheet and used here as
// fractions (80 means 0.80).
//
// Every calculated number is rounded to 2 decimals at once, and the next
// step uses the rounded number (see components/rounding.ts).

// Weir coefficient of a rectangular weir (Francis), used for the depth of
// flow over the exit weir: hf = (Q / (1.84 x L)) ^ (2/3), Q in cumec, L in
// meter. Change it here (one place) if a different constant is wanted.
export const WEIR_COEFFICIENT = 1.84

// Side walls are built on both banks (same length typed once). The key
// walls (left and right) are typed separately.
export const SIDE_WALLS = 2

// Extra wire mesh for keying, wastage and binding (10% of the mesh).
export const MESH_WASTAGE = 0.1

export type QuantityRow = {
  key: string
  sr: string
  item: string
  // 'heading' = group title, 'total' = highlighted result, else a line.
  kind: 'line' | 'heading' | 'total'
  nos?: string
  unit?: string
  length?: number
  width?: number
  height?: number
  quantity?: number
}

export type GabionQuantities = {
  jungle: number
  totalExcavation: number
  labourExcavation: number
  softSoil: number
  hardSoil: number
  murrum: number
  disintegratedRock: number
  blastingRock: number
  machineExcavation: number
  stone: number
  transportation: number
  wireMesh: number
}

// Hydraulic design data (shown in Basic Detail).
export type Hydraulic = {
  catchmentKm2: number
  // Dicken's formula, Q = C x A^(3/4), A in km2, Q in cumec.
  peakDischarge: number
  // Depth of flow over the exit weir, meter.
  depthOfFlow: number
}

export type GabionResult = {
  quantities: GabionQuantities
  rows: QuantityRow[]
  hydraulic: Hydraulic
  // Boxes in one meter of the head wall: n (n + 1) / 2 for n steps.
  headBoxes: number
  // Boxes in ONE side wall: a staircase along its length, one box wide,
  // m (m + 1) / 2 boxes where m = length of side wall / length of box
  // (3 + 2 + 1 = 6 boxes for m = 3). keyBoxes = boxes per meter of a key
  // wall (one row x boxes across).
  sideBoxes: number
  // Steps (boxes in the bottom row) of one side wall.
  sideSteps: number
  keyBoxes: number
  // Foundation widths (bottom row of each wall).
  headWidth: number
  sideWidth: number
  keyWidth: number
  // Names of Input Sheet values that are still empty.
  missing: string[]
}

function num(value: string): number {
  const number = Number(value)

  return Number.isFinite(number) ? number : 0
}

function percent(value: number): string {
  return `${Number(value.toFixed(2))} %`
}

// Input Sheet values the quantities cannot be worked out without.
const requiredInputs: [keyof GabionInputs, string][] = [
  ['catchmentHa', 'Catchment area'],
  ['dickensC', "Dicken's coefficient"],
  ['boxLength', 'Length of box'],
  ['boxWidth', 'Width of box'],
  ['boxHeight', 'Height of box'],
  ['meshWidth', 'Width of GI wire mesh'],
  ['foundationDepth', 'Depth of foundation'],
  ['headLength', 'Length of head wall'],
  ['headSteps', 'Number of steps in head wall'],
  ['sideLength', 'Length of side wall'],
  ['keyLengthLeft', 'Length of key wall (left)'],
  ['keyLengthRight', 'Length of key wall (right)'],
  ['keyAcross', 'Boxes across in key wall'],
  ['apronLength', 'Length of apron'],
  ['apronWidth', 'Width of apron'],
  ['labourPct', 'Excavation by labour'],
  ['transportPct', 'Transportation required'],
  ['leadKm', 'Lead'],
]

// Wire mesh of ONE side wall, every shared face counted once. The wall is
// one box wide and a staircase along its length: m columns, the first (next
// to the head wall) m boxes high, then m - 1 ... 1; B = m (m + 1) / 2 boxes.
//   faces looking sideways (front and back): 2 x B faces of length x height;
//   faces across the wall: (B + m) faces of width x height;
//   top and bottom faces: (B + m) faces of length x width.
export function sideWallMesh(steps: number, box: BoxSize): number {
  const boxes = (steps * (steps + 1)) / 2
  const sides = round2(2 * boxes * box.length * box.height)
  const across = round2((boxes + steps) * box.width * box.height)
  const levels = round2((boxes + steps) * box.length * box.width)

  return round2(sides + across + levels)
}

// Wire mesh of one gabion wall, every shared face counted ONCE.
//
// A wall is a row of boxes (boxLength along the wall, boxWidth across,
// boxHeight high). The cross section of the wall is made of cells
// (boxWidth x boxHeight):
//   - faces running along the wall: the horizontal cell edges (each boxWidth
//     wide) and the vertical cell edges (each boxHeight high) of the cross
//     section, a shared edge counted once, x wall length;
//   - faces across the wall: one cell face (boxWidth x boxHeight) for every
//     cell at every box position (wall length / box length, rounded up, + 1:
//     this counts the two end faces and the faces shared by neighbouring
//     boxes once).
export type Edges = { horizontal: number; vertical: number }

export type BoxSize = { length: number; width: number; height: number }

export function wallMesh(
  edges: Edges,
  cells: number,
  wallLength: number,
  box: BoxSize
): number {
  const alongWall = round2(
    (edges.horizontal * box.width + edges.vertical * box.height) * wallLength
  )
  const positions =
    box.length > 0 ? Math.ceil(round2(wallLength / box.length)) + 1 : 0
  const acrossWall = round2(positions * cells * box.width * box.height)

  return round2(alongWall + acrossWall)
}

// Staircase of n steps (rows n, n-1 ... 1 boxes): n (n + 3) / 2 edges each way.
export function stairEdges(steps: number): Edges {
  const each = (steps * (steps + 3)) / 2

  return { horizontal: each, vertical: each }
}

// Rectangle of r rows and c boxes across.
export function rectangleEdges(rows: number, across: number): Edges {
  return {
    horizontal: (rows + 1) * across,
    vertical: (across + 1) * rows,
  }
}

export function calculateGabion(inputs: GabionInputs): GabionResult {
  const missing = requiredInputs
    .filter(([key]) => inputs[key].trim() === '')
    .map(([, label]) => label)

  const boxLength = num(inputs.boxLength)
  const width = num(inputs.boxWidth)
  const boxHeight = num(inputs.boxHeight)
  const box: BoxSize = { length: boxLength, width, height: boxHeight }
  const depth = num(inputs.foundationDepth)
  const headLength = num(inputs.headLength)
  const steps = Math.trunc(num(inputs.headSteps))
  const sideLength = num(inputs.sideLength)
  const keyLeft = num(inputs.keyLengthLeft)
  const keyRight = num(inputs.keyLengthRight)
  const keyAcross = Math.trunc(num(inputs.keyAcross))
  const apronLength = num(inputs.apronLength)
  const apronWidth = num(inputs.apronWidth)

  // ---- Hydraulic design data ----
  const catchmentKm2 = round2(num(inputs.catchmentHa) / 100)
  const peakDischarge = round2(num(inputs.dickensC) * catchmentKm2 ** 0.75)
  const depthOfFlow =
    headLength > 0
      ? round2((peakDischarge / (WEIR_COEFFICIENT * headLength)) ** (2 / 3))
      : 0

  // ---- Shape of the walls ----
  // Head wall: staircase of n steps (bottom row n boxes wide).
  // Side wall: one box wide, a staircase along its length (m steps).
  // Key wall: one row high, "across" boxes wide.
  const headSteps = steps > 0 ? steps : 0
  const sideSteps = boxLength > 0 ? Math.ceil(round2(sideLength / boxLength)) : 0
  const headBoxes = (headSteps * (headSteps + 1)) / 2
  const sideBoxes = (sideSteps * (sideSteps + 1)) / 2
  const keyBoxes = keyAcross > 0 ? keyAcross : 0

  const headWidth = round2(headSteps * width)
  const sideWidth = round2(width)
  const keyWidth = round2((keyAcross > 0 ? keyAcross : 0) * width)

  // ---- Jungle clearance ----
  const jungleLength = round2(headLength * 2)
  const jungleWidth = round2(apronWidth * 2)
  const jungle = round2(jungleLength * jungleWidth)

  // ---- Foundation excavation ----
  const excHead = round2(headLength * headWidth * depth)
  const excSide = round2(SIDE_WALLS * sideLength * sideWidth * depth)
  const excKeyL = round2(keyLeft * keyWidth * depth)
  const excKeyR = round2(keyRight * keyWidth * depth)
  const excApron = round2(apronLength * apronWidth * depth)
  const totalExcavation = round2(
    excHead + excSide + excKeyL + excKeyR + excApron
  )

  const labourFraction = num(inputs.labourPct) / 100
  const machineFraction = 1 - labourFraction

  const softFraction = num(inputs.softPct) / 100
  const hardFraction = num(inputs.hardPct) / 100
  const murrumFraction = num(inputs.murrumPct) / 100
  const rockFraction = num(inputs.rockPct) / 100
  const blastingFraction =
    1 - (softFraction + hardFraction + murrumFraction + rockFraction)

  const labourExcavation = round2(totalExcavation * labourFraction)
  const softSoil = round2(labourExcavation * softFraction)
  const hardSoil = round2(labourExcavation * hardFraction)
  const murrum = round2(labourExcavation * murrumFraction)
  const disintegratedRock = round2(labourExcavation * rockFraction)
  const blastingRock = round2(labourExcavation * blastingFraction)
  const machineExcavation = round2(totalExcavation * machineFraction)

  // ---- Stone filling of the gabion boxes ----
  const boxVolume = round2(width * boxHeight)
  const stoneHead = round2(headBoxes * headLength * boxVolume)
  const stoneSide = round2(SIDE_WALLS * sideBoxes * boxLength * boxVolume)
  const stoneKeyL = round2(keyBoxes * keyLeft * boxVolume)
  const stoneKeyR = round2(keyBoxes * keyRight * boxVolume)
  const stoneApron = round2(apronLength * apronWidth * depth)

  // Boulder filling of the foundation trenches: the same volume as the
  // excavation of each wall.
  const foundHead = excHead
  const foundSide = excSide
  const foundKeyL = excKeyL
  const foundKeyR = excKeyR

  const stone = round2(
    foundHead +
      foundSide +
      foundKeyL +
      foundKeyR +
      stoneHead +
      stoneSide +
      stoneKeyL +
      stoneKeyR +
      stoneApron
  )

  const transportFraction = num(inputs.transportPct) / 100
  const transportation = round2(stone * transportFraction)

  // ---- GI wire mesh (shared faces counted once) ----
  const meshHead = wallMesh(stairEdges(headSteps), headBoxes, headLength, box)
  const meshSide = round2(SIDE_WALLS * sideWallMesh(sideSteps, box))
  const keyEdges = rectangleEdges(1, keyAcross > 0 ? keyAcross : 0)
  const meshKeyL = wallMesh(keyEdges, keyBoxes, keyLeft, box)
  const meshKeyR = wallMesh(keyEdges, keyBoxes, keyRight, box)
  const meshApron = round2(apronLength * apronWidth)
  // Wire mesh in the foundation trench of each wall: 2 x length x width of
  // the GI wire mesh.
  const meshWidth = num(inputs.meshWidth)
  const meshFoundHead = round2(2 * headLength * meshWidth)
  const meshFoundSide = round2(SIDE_WALLS * 2 * sideLength * meshWidth)
  const meshFoundKeyL = round2(2 * keyLeft * meshWidth)
  const meshFoundKeyR = round2(2 * keyRight * meshWidth)

  const meshSubTotal = round2(
    meshHead +
      meshSide +
      meshKeyL +
      meshKeyR +
      meshApron +
      meshFoundHead +
      meshFoundSide +
      meshFoundKeyL +
      meshFoundKeyR
  )
  const meshWastage = round2(meshSubTotal * MESH_WASTAGE)
  const wireMesh = round2(meshSubTotal + meshWastage)

  const rows: QuantityRow[] = [
    {
      key: 'jungle',
      sr: '1',
      item: 'Jungle clearance including uprooting of rank vegetation, grass, brush wood, saplings and tree not exceeding 30cm girth and removing not exceeding 50meters outside the periphery of the area cleared.',
      kind: 'line',
      nos: '1',
      unit: 'Square meter',
      length: jungleLength,
      width: jungleWidth,
      quantity: jungle,
    },
    {
      key: 'excavation-heading',
      sr: '2',
      item: 'Earth work in bulk excavation (exceeding 30cm in depth, 1.5m in width as well as 10sqm on plan) including disposal of excavated soil lead upto 20m and lift upto 1.5m, disposed soil to be levelled and neatly dressed. For Foundation',
      kind: 'heading',
    },
    {
      key: 'exc-head',
      sr: '2.1',
      item: 'Head Wall',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: headLength,
      width: headWidth,
      height: depth,
      quantity: excHead,
    },
    {
      key: 'exc-side',
      sr: '2.2',
      item: 'Side Wall',
      kind: 'line',
      nos: String(SIDE_WALLS),
      unit: 'Cubic meter',
      length: sideLength,
      width: sideWidth,
      height: depth,
      quantity: excSide,
    },
    {
      key: 'exc-key-l',
      sr: '2.3',
      item: 'Key Wall (Left)',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: keyLeft,
      width: keyWidth,
      height: depth,
      quantity: excKeyL,
    },
    {
      key: 'exc-key-r',
      sr: '2.4',
      item: 'Key Wall (Right)',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: keyRight,
      width: keyWidth,
      height: depth,
      quantity: excKeyR,
    },
    {
      key: 'exc-apron',
      sr: '2.5',
      item: 'Apron',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: apronLength,
      width: apronWidth,
      height: depth,
      quantity: excApron,
    },
    {
      key: 'total-excavation',
      sr: '',
      item: 'Total Excavation',
      kind: 'total',
      unit: 'Cubic meter',
      quantity: totalExcavation,
    },
    {
      key: 'labour',
      sr: '3',
      item: 'Excavation with Labour',
      kind: 'line',
      nos: percent(labourFraction * 100),
      unit: 'Cubic meter',
      quantity: labourExcavation,
    },
    {
      key: 'soft',
      sr: '3.1',
      item: 'Loose or soft soil for Tank Work',
      kind: 'line',
      nos: percent(softFraction * 100),
      unit: 'Cubic meter',
      quantity: softSoil,
    },
    {
      key: 'hard',
      sr: '3.2',
      item: 'Dense or hard soil for Tank Work',
      kind: 'line',
      nos: percent(hardFraction * 100),
      unit: 'Cubic meter',
      quantity: hardSoil,
    },
    {
      key: 'murrum',
      sr: '3.3',
      item: 'Hard moorum for Tank Work',
      kind: 'line',
      nos: percent(murrumFraction * 100),
      unit: 'Cubic meter',
      quantity: murrum,
    },
    {
      key: 'rock',
      sr: '3.4',
      item: 'Disintegrated or soft rock (not requiring blasting) for Tank Work',
      kind: 'line',
      nos: percent(rockFraction * 100),
      unit: 'Cubic meter',
      quantity: disintegratedRock,
    },
    {
      key: 'blasting',
      sr: '3.5',
      item: 'Hard rock requiring blasting for Tank Work',
      kind: 'line',
      nos: percent(blastingFraction * 100),
      unit: 'Cubic meter',
      quantity: blastingRock,
    },
    {
      key: 'machine',
      sr: '4',
      item: 'Excavation with Machine',
      kind: 'line',
      nos: percent(machineFraction * 100),
      unit: 'Cubic meter',
      quantity: machineExcavation,
    },
    {
      key: 'machine-work',
      sr: '4.1',
      item: 'Earth work in excavation by mechanical means (Hydraulic excavator) / manual means over areas (exceeding 30cm in depth. 1.5m in width as well as 10 sqm on plan) including dressing of sides and ramming of bottom disposal of excavated earth, lead up to 50m and lift up to 1.5m, disposed earth to be levelled and neatly dressed. (No extra lift is payable if work is done by mechanical means). Ordinary Soil',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: machineExcavation,
    },
    {
      key: 'stone-heading',
      sr: '5',
      item: 'Stacking with boxing, Masonry stones, pitching stones or boulders, in Main wall boulder filling',
      kind: 'heading',
    },
    {
      key: 'found-head',
      sr: '5.1',
      item: 'Foundation of Head Wall',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: headLength,
      width: headWidth,
      height: depth,
      quantity: foundHead,
    },
    {
      key: 'found-side',
      sr: '5.2',
      item: 'Foundation of Side Wall',
      kind: 'line',
      nos: String(SIDE_WALLS),
      unit: 'Cubic meter',
      length: sideLength,
      width: sideWidth,
      height: depth,
      quantity: foundSide,
    },
    {
      key: 'found-key-l',
      sr: '5.3',
      item: 'Foundation of Left Key Wall',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: keyLeft,
      width: keyWidth,
      height: depth,
      quantity: foundKeyL,
    },
    {
      key: 'found-key-r',
      sr: '5.4',
      item: 'Foundation of Right Key Wall',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: keyRight,
      width: keyWidth,
      height: depth,
      quantity: foundKeyR,
    },
    {
      key: 'stone-head',
      sr: '5.5',
      item: `Head Wall (${headSteps} steps, ${headBoxes} boxes per meter)`,
      kind: 'line',
      nos: String(headBoxes),
      unit: 'Cubic meter',
      length: headLength,
      width: width,
      height: boxHeight,
      quantity: stoneHead,
    },
    {
      key: 'stone-side',
      sr: '5.6',
      item: `Side Wall (${SIDE_WALLS} walls, ${sideBoxes} boxes in each)`,
      kind: 'line',
      nos: String(SIDE_WALLS * sideBoxes),
      unit: 'Cubic meter',
      length: boxLength,
      width,
      height: boxHeight,
      quantity: stoneSide,
    },
    {
      key: 'stone-key-l',
      sr: '5.7',
      item: `Key Wall (Left) (${keyBoxes} boxes per meter)`,
      kind: 'line',
      nos: String(keyBoxes),
      unit: 'Cubic meter',
      length: keyLeft,
      width: width,
      height: boxHeight,
      quantity: stoneKeyL,
    },
    {
      key: 'stone-key-r',
      sr: '5.8',
      item: `Key Wall (Right) (${keyBoxes} boxes per meter)`,
      kind: 'line',
      nos: String(keyBoxes),
      unit: 'Cubic meter',
      length: keyRight,
      width: width,
      height: boxHeight,
      quantity: stoneKeyR,
    },
    {
      key: 'stone-apron',
      sr: '5.9',
      item: 'Apron',
      kind: 'line',
      nos: '1',
      unit: 'Cubic meter',
      length: apronLength,
      width: apronWidth,
      height: depth,
      quantity: stoneApron,
    },
    {
      key: 'stone-total',
      sr: '',
      item: 'Total Stone',
      kind: 'total',
      unit: 'Cubic meter',
      quantity: stone,
    },
    {
      key: 'stacking',
      sr: '5.10',
      item: 'Stacking without boxing,\nMasonry stones, pitching stones or boulders\nFor Foundation and Box',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: stone,
    },
    {
      key: 'collection',
      sr: '5.11',
      item: 'Collection of pitching stones size 20 to 25cm and not less then 0.021cum (without dressing)\nBlack trap Basalt or granite\nFor Foundation and Box',
      kind: 'line',
      unit: 'Cubic meter',
      quantity: stone,
    },
    {
      key: 'transport',
      sr: '6',
      item: 'Transportation rates for different construction materials. Boulders, Laterite, rubble pitching stones and excavated hard rock.',
      kind: 'line',
      nos: percent(transportFraction * 100),
      unit: 'Cubic meter',
      quantity: transportation,
    },
    {
      key: 'lead',
      sr: '6.1',
      item: 'Lead in Km',
      kind: 'line',
      nos: `${Number(num(inputs.leadKm).toFixed(2))} km`,
      unit: 'Cubic meter',
      quantity: transportation,
    },
    {
      key: 'mesh-heading',
      sr: '7',
      item: 'GI Wire Mesh (shared faces of the boxes counted once)',
      kind: 'heading',
    },
    {
      key: 'mesh-head',
      sr: '7.1',
      item: 'Head Wall',
      kind: 'line',
      nos: String(headBoxes),
      unit: 'Square meter',
      length: headLength,
      quantity: meshHead,
    },
    {
      key: 'mesh-side',
      sr: '7.2',
      item: 'Side Wall',
      kind: 'line',
      nos: String(SIDE_WALLS * sideBoxes),
      unit: 'Square meter',
      length: sideLength,
      quantity: meshSide,
    },
    {
      key: 'mesh-key-l',
      sr: '7.3',
      item: 'Key Wall (Left)',
      kind: 'line',
      nos: String(keyBoxes),
      unit: 'Square meter',
      length: keyLeft,
      quantity: meshKeyL,
    },
    {
      key: 'mesh-key-r',
      sr: '7.4',
      item: 'Key Wall (Right)',
      kind: 'line',
      nos: String(keyBoxes),
      unit: 'Square meter',
      length: keyRight,
      quantity: meshKeyR,
    },
    {
      key: 'mesh-apron',
      sr: '7.5',
      item: 'Apron',
      kind: 'line',
      nos: '1',
      unit: 'Square meter',
      length: apronLength,
      width: apronWidth,
      quantity: meshApron,
    },
    {
      key: 'mesh-found-head',
      sr: '7.6',
      item: 'Foundation of Head Wall (2 x length x width of mesh)',
      kind: 'line',
      nos: '1',
      unit: 'Square meter',
      length: headLength,
      width: meshWidth,
      quantity: meshFoundHead,
    },
    {
      key: 'mesh-found-side',
      sr: '7.7',
      item: 'Foundation of Side Wall (2 x length x width of mesh)',
      kind: 'line',
      nos: String(SIDE_WALLS),
      unit: 'Square meter',
      length: sideLength,
      width: meshWidth,
      quantity: meshFoundSide,
    },
    {
      key: 'mesh-found-key-l',
      sr: '7.8',
      item: 'Foundation of Left Key Wall (2 x length x width of mesh)',
      kind: 'line',
      nos: '1',
      unit: 'Square meter',
      length: keyLeft,
      width: meshWidth,
      quantity: meshFoundKeyL,
    },
    {
      key: 'mesh-found-key-r',
      sr: '7.9',
      item: 'Foundation of Right Key Wall (2 x length x width of mesh)',
      kind: 'line',
      nos: '1',
      unit: 'Square meter',
      length: keyRight,
      width: meshWidth,
      quantity: meshFoundKeyR,
    },
    {
      key: 'mesh-wastage',
      sr: '7.10',
      item: 'Add 10% extra for keying, wastage and binding of wire mesh',
      kind: 'line',
      nos: '10 %',
      unit: 'Square meter',
      quantity: meshWastage,
    },
    {
      key: 'mesh-total',
      sr: '',
      item: 'Total GI Wire Mesh',
      kind: 'total',
      unit: 'Square meter',
      quantity: wireMesh,
    },
  ]

  return {
    quantities: {
      jungle,
      totalExcavation,
      labourExcavation,
      softSoil,
      hardSoil,
      murrum,
      disintegratedRock,
      blastingRock,
      machineExcavation,
      stone,
      transportation,
      wireMesh,
    },
    rows,
    hydraulic: { catchmentKm2, peakDischarge, depthOfFlow },
    headBoxes,
    sideBoxes,
    sideSteps,
    keyBoxes,
    headWidth,
    sideWidth,
    keyWidth,
    missing,
  }
}
