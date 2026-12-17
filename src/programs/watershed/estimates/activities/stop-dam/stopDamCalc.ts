import type { StopDamInputs } from './stopDamInputs'
import { levelBook } from '../earthen-dam/earthenDamCalc'
import type { EarthenDamInputs } from '../earthen-dam/earthenDamInputs'
import { round2 } from '../../components/rounding'

// Calculations of the Stop Dam estimate, from the Input Sheet.
// The Design tab shows the design steps (the formulas of the Design sheet of
// the workbook, kept as they are). The Quantity Sheet shows the quantity
// rows. The Abstract multiplies the same quantities by the SOR rates, so
// both always agree.
//
// Every calculated number is rounded to 2 decimals at once, and the next
// step uses the rounded number (see components/rounding.ts).

// Constants of the Design sheet. Change them here (one place).
export const WEIR_COEFFICIENT = 1.84
export const HEAD_EXPONENT = 0.67 // the workbook uses 0.67 for 2/3
export const SCOUR_EXPONENT = 0.33 // the workbook uses 0.33 for 1/3
export const GRAVITY_PCC = 2.24
export const GRAVITY_RRM = 2.54
export const GRAVITY_WALL = 2.24 // used in the weight of the dam wall
export const UPLIFT_FACTOR = 0.75
export const PCC_THICKNESS = 0.1 // PCC 1:4:8 under every foundation, meter
export const SILL = 0.4 // gate sill above the ground, meter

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

function num(value: string): number {
  const number = Number(value)

  return Number.isFinite(number) ? number : 0
}

function filled(value: string): boolean {
  return value.trim() !== '' && Number.isFinite(Number(value))
}

// A value typed in an Adopted box wins; otherwise the designed value.
function pick(adopted: string, designed: number): number {
  return filled(adopted) ? num(adopted) : designed
}

function roundDown1(value: number): number {
  return Math.floor(round2(value) * 10 + 1e-9) / 10
}

function average(a: number, b: number): number {
  return round2((a + b) / 2)
}

export type StopDamDesign = {
  catchmentHa: number
  // Q = C x (A / 100) ^ 0.75, A in ha (A in km2 = A / 100), Q in cumec.
  peakDischarge: number
  lengthOfCrest: number
  perMeter: number
  hydraulicDepth: number
  damHeight: number
  totalDepth: number
  gravity: number
  topWidth: number
  bottomWidth: number
  k: number
  apronLength: number
  apronThickness: number
  usApronLength: number
  usApronThickness: number
  scourDepth: number
  // Safety check (kg and kg m), the bottom width used is the adopted one.
  pressure: number
  weight: number
  uplift: number
  negativeMoment: number
  waterMoment: number
  upliftMoment: number
  overturning: number
  shearing: number
  // Suggested dam height: bank level - lowest bed level - h.
  suggestedHeight: number
}

export type StopDamQuantities = {
  jungle: number
  totalExcavation: number
  pcc148: number
  glConcrete: number
  superConcrete: number
  shuttering: number
  plastering: number
  backFilling: number
  gateSteel: number
  agg40: number
  agg20: number
  sand: number
  cement: number
  excavatedMaterial: number
  water: number
}

export type StopDamResult = {
  design: StopDamDesign
  // Values taken for the cost estimate (adopted value, or the designed one).
  topWidth: number
  bottomWidth: number
  foundationDepth: number
  usApronLength: number
  usApronThickness: number
  dsApronLength: number
  dsApronThickness: number
  dsApronWidth: number
  baffleLength: number
  wingDsLength: number
  wingUsLength: number
  wingHeight: number
  middlePiers: number
  rightEndPier: number
  // Designed values shown beside the Adopted boxes.
  designed: {
    dsApronWidth: number
    baffleLength: number
    wingLength: number
    middlePiers: number
    rightEndPier: number
    wingHeight: number
  }
  quantities: StopDamQuantities
  rows: QuantityRow[]
  // Names of Input Sheet values that are still empty.
  missing: string[]
  // Warnings (shown on the Input Sheet).
  warnings: string[]
}

// Input Sheet values the quantities cannot be worked out without.
const requiredInputs: [keyof StopDamInputs, string][] = [
  ['catchmentHa', 'Catchment area'],
  ['dickensC', 'Coefficient of runoff'],
  ['kValue', 'K (hydraulic gradient constant)'],
  ['clearLength', 'Site clearance length'],
  ['clearWidth', 'Site clearance width'],
  ['headLength', 'Length of head wall'],
  ['damHeight', 'Height of dam wall (H)'],
  ['gateHeight', 'Height of the gate opening'],
  ['gateCount', 'Number of gate openings'],
  ['gateWidth', 'Width of the gate opening'],
  ['middlePierLength', 'Length of each middle pier'],
  ['leftEndPier', 'Length of left end pier'],
  ['wingTopWidth', 'Top width of wing wall'],
  ['wingBottomWidth', 'Bottom width of wing wall'],
  ['wingDepth', 'Depth of foundation of wing wall'],
  ['wingDsEndHeight', 'Height of wing wall at end D/S'],
  ['wingUsEndHeight', 'Height of wing wall at end U/S'],
  ['keyLengthLeft', 'Length of key wall (left)'],
  ['keyLengthRight', 'Length of key wall (right)'],
  ['keyTopWidth', 'Top width of key wall'],
  ['keyBottomWidth', 'Bottom width of key wall'],
  ['keyHeight', 'Height of key wall above ground level'],
  ['keyDepth', 'Depth of foundation of key wall'],
  ['labourPct', 'Excavation by labour'],
  ['bmBs', 'Bench mark back sight'],
  ['bmRl', 'Bench mark RL'],
]

export function calculateStopDam(inputs: StopDamInputs): StopDamResult {
  const missing: string[] = []
  const warnings: string[] = []

  for (const [key, label] of requiredInputs) {
    const value = inputs[key]

    if (typeof value === 'string' && !filled(value)) missing.push(label)
  }

  if (inputs.levelRows.length === 0) missing.push('Level book')

  // ---- Level book: the top of the bank (TBL) and the lowest bed level ----
  const book = levelBook({
    bmBs: inputs.bmBs,
    bmRl: inputs.bmRl,
    levelRows: inputs.levelRows,
  } as unknown as EarthenDamInputs)
  const lowest = book.points.length
    ? Math.min(...book.points.map((point) => point.rl))
    : 0

  // ---- Design (the Design sheet of the workbook) ------------------------
  const A = num(inputs.catchmentHa)
  const C = num(inputs.dickensC)
  const L = num(inputs.headLength)
  const H = num(inputs.damHeight)
  const G = inputs.gravityRrm === '0' ? GRAVITY_PCC : GRAVITY_RRM
  const K = num(inputs.kValue)

  const Q = round2(C * Math.pow(A / 100, 0.75))
  const q = L > 0 ? round2(Q / L) : 0
  const h = round2(Math.pow(q / WEIR_COEFFICIENT, HEAD_EXPONENT))
  const HL = round2(H + h)
  const topDesigned = roundDown1(h / Math.sqrt(G - 1))
  const bottomDesigned = roundDown1(HL / Math.sqrt(G - 1))
  const LA = round2(1.45 * K * Math.sqrt(HL / 13))
  const Lth = round2(1.33 * (h / (G + 1)))
  const scour = round2(1.35 * Math.pow(round2(h * h), SCOUR_EXPONENT))

  const topWidth = pick(inputs.topWidthAdopted, topDesigned)
  const bottomWidth = pick(inputs.bottomWidthAdopted, bottomDesigned)

  // Safety check: the workbook leaves E26 (bottom width) empty. The adopted
  // bottom width is used here, as in the other workbook (Pradeep bhai).
  const P = round2(0.5 * (1000 * H * H))
  const W = round2(0.5 * (1000 * bottomWidth * H * GRAVITY_WALL))
  const U = round2(0.5 * UPLIFT_FACTOR * 1000 * bottomWidth * H)
  const negative = round2((W * bottomWidth) / 2)
  const waterMoment = round2((P * H) / 3)
  const upliftMoment = round2((U * bottomWidth) / 2)
  const overturning =
    waterMoment + upliftMoment > 0
      ? round2(negative / (waterMoment + upliftMoment))
      : 0
  const shearing = P > 0 ? round2((W - U) / P) : 0

  const design: StopDamDesign = {
    catchmentHa: A,
    peakDischarge: Q,
    lengthOfCrest: L,
    perMeter: q,
    hydraulicDepth: h,
    damHeight: H,
    totalDepth: HL,
    gravity: G,
    topWidth: topDesigned,
    bottomWidth: bottomDesigned,
    k: K,
    apronLength: LA,
    apronThickness: Lth,
    usApronLength: round2(LA / 2),
    usApronThickness: round2(Lth / 2),
    scourDepth: scour,
    pressure: P,
    weight: W,
    uplift: U,
    negativeMoment: negative,
    waterMoment,
    upliftMoment,
    overturning,
    shearing,
    suggestedHeight: round2(book.tbl - lowest - h),
  }

  // ---- Values taken for the cost estimate -------------------------------
  const foundationDepth = pick(inputs.foundationDepthAdopted, scour)
  const usApronLength = pick(inputs.usApronLengthAdopted, design.usApronLength)
  const usApronThickness = pick(
    inputs.usApronThicknessAdopted,
    design.usApronThickness
  )
  const usApronWidth = num(inputs.usApronWidth)
  const dsApronLength = pick(inputs.dsApronLengthAdopted, LA)
  const dsApronThickness = pick(inputs.dsApronThicknessAdopted, Lth)

  const angle = (num(inputs.wingAngle) * Math.PI) / 180
  const baffleThickness = num(inputs.baffleThickness)

  // Width of the D/S apron = average of the width at the head wall and the
  // width at the end of the apron. Length of the baffle wall = head wall +
  // 2 x (apron + half the baffle thickness) x tan(angle).
  const endWidth = round2(L + 2 * dsApronLength * Math.tan(angle))
  const dsWidthDesigned = average(L, endWidth)
  const baffleDesigned = round2(
    L + 2 * (dsApronLength + baffleThickness / 2) * Math.tan(angle)
  )
  const dsApronWidth = pick(inputs.dsApronWidthAdopted, dsWidthDesigned)
  const baffleLength = pick(inputs.baffleLengthAdopted, baffleDesigned)

  // Wing wall length = (D/S apron + baffle thickness) / cos(angle) + extension.
  const wingDesigned =
    Math.cos(angle) === 0
      ? 0
      : round2(
          round2((dsApronLength + baffleThickness) / Math.cos(angle)) +
            num(inputs.wingExtension)
        )
  const wingDsLength = pick(inputs.wingDsLengthAdopted, wingDesigned)
  const wingUsLength = pick(inputs.wingUsLengthAdopted, wingDesigned)
  const wingHeight = pick(inputs.wingHeightAdopted, HL)

  // Piers.
  const gates = num(inputs.gateCount)
  const middleDesigned = Math.max(gates - 1, 0)
  const middlePiers = pick(inputs.middlePiersAdopted, middleDesigned)
  const gateWidth = num(inputs.gateWidth)
  const middleLength = num(inputs.middlePierLength)
  const leftEnd = num(inputs.leftEndPier)
  const rightDesigned = round2(
    L - gates * gateWidth - middlePiers * middleLength - leftEnd
  )
  const rightEndPier = pick(inputs.rightEndPierAdopted, rightDesigned)

  if (rightEndPier <= 0 && filled(inputs.gateCount) && L > 0) {
    warnings.push('The right end pier is zero or less. Check the gates and piers.')
  }

  if (dsApronLength > 0 && wingDsLength < dsApronLength + baffleThickness) {
    warnings.push('The D/S wing wall is too short to reach the baffle wall.')
  }

  // ---- Quantity rows -----------------------------------------------------
  const rows: QuantityRow[] = []
  const line = (
    key: string,
    sr: string,
    item: string,
    nos: number,
    length: number,
    width: number,
    height: number,
    quantity?: number
  ): QuantityRow => {
    const row: QuantityRow = {
      key,
      sr,
      item,
      kind: 'line',
      nos: String(nos),
      length,
      width,
      height,
      quantity: round2(quantity ?? nos * length * width * height),
    }

    rows.push(row)

    return row
  }
  const heading = (key: string, sr: string, item: string) =>
    rows.push({ key, sr, item, kind: 'heading' })
  const total = (key: string, item: string, quantity: number, unit = '') =>
    rows.push({ key, sr: '', item, kind: 'total', unit, quantity })

  // A. Site clearance
  heading(
    'h-site',
    'A',
    'Jungle clearance including uprooting of rank vegetation, grass, brush wood, saplings and tree not exceeding 30 cm girth and removing not exceeding 50 meters outside the periphery of the area cleared.'
  )
  const jungle = round2(num(inputs.clearLength) * num(inputs.clearWidth))

  rows.push({
    key: 'jungle',
    sr: '1',
    item: 'Site clearance',
    kind: 'line',
    nos: '1',
    length: num(inputs.clearLength),
    width: num(inputs.clearWidth),
    quantity: jungle,
  })

  // B. Excavation
  heading(
    'h-exc',
    'B',
    'Earth work for excavation including disposal of excavated soil, lead up to 20 m and lift up to 1.5 m, disposed soil to be levelled and neatly dressed.'
  )

  const wing = round2(num(inputs.wingBottomWidth) + num(inputs.workWing))
  const excHead = line('exc-head', '1', 'Head Wall', 1, L, round2(bottomWidth + num(inputs.workHead)), foundationDepth)
  const keyW = round2(num(inputs.keyBottomWidth) + num(inputs.workKey))
  const keyD = num(inputs.keyDepth)
  const excKeyL = line('exc-keyl', '2', 'Key Wall Left', 1, num(inputs.keyLengthLeft), keyW, keyD)
  const excKeyR = line('exc-keyr', '3', 'Key Wall Right', 1, num(inputs.keyLengthRight), keyW, keyD)
  const excWingUs = line('exc-wingus', '4', 'Foundation of Wing Wall U/S', 2, wingUsLength, wing, num(inputs.wingDepth))
  const excWingDs = line('exc-wingds', '5', 'Foundation of Wing Wall D/S', 2, wingDsLength, wing, num(inputs.wingDepth))
  const excUs = line('exc-usapron', '6', 'Foundation of U/S Apron', 1, usApronLength, usApronWidth, usApronThickness)
  const excDs = line('exc-dsapron', '7', 'Foundation of D/S Apron', 1, dsApronLength, dsApronWidth, dsApronThickness)
  const excBaffle = line('exc-baffle', '8', 'Foundation of Baffle Wall (Toe Wall)', 1, baffleLength, round2(baffleThickness + num(inputs.workBaffle)), num(inputs.baffleDepth))
  const excNalaL = line('exc-nalal', '9', 'Nala Treatment, Deepening and Desilting, Left Side', 1, num(inputs.nalaLeftLength), num(inputs.nalaLeftWidth), num(inputs.nalaLeftDepth))
  const excNalaR = line('exc-nalar', '10', 'Nala Treatment, Deepening and Desilting, Right Side', 1, num(inputs.nalaRightLength), num(inputs.nalaRightWidth), num(inputs.nalaRightDepth))
  const foundations = [excHead, excKeyL, excKeyR, excWingUs, excWingDs, excUs, excDs, excBaffle]
  const totalExcavation = round2(
    [...foundations, excNalaL, excNalaR].reduce((sum, row) => sum + (row.quantity ?? 0), 0)
  )

  total('t-exc', 'Total Excavation', totalExcavation, 'cum')

  // C. PCC 1:4:8 under the foundations
  heading(
    'h-pcc148',
    'C',
    'Providing and laying in foundation, plinth and under floors cement concrete with 40 mm nominal size graded stone aggregates (metal) including ramming in layers and curing complete, excluding cost of form work, C.C. 1:4:8 (1 cement, 4 sand, 8 metal).'
  )
  const pccRows = foundations.map((row, index) =>
    line(
      `pcc-${row.key}`,
      String(index + 1),
      row.item,
      Number(row.nos),
      row.length ?? 0,
      row.width ?? 0,
      PCC_THICKNESS
    )
  )
  const pcc148 = round2(pccRows.reduce((sum, row) => sum + (row.quantity ?? 0), 0))

  total('t-pcc148', 'Total C.C. 1:4:8 (1 cement, 4 sand, 8 metal)', pcc148, 'cum')

  // D. Concrete / masonry up to the ground level
  heading(
    'h-gl',
    'D',
    'Providing and laying in foundation, plinth and under floors cement concrete with 20 mm nominal size graded stone aggregates (metal) including ramming in layers and curing complete, excluding cost of form work, C.C. 1:2:4 (1 cement, 2 sand, 4 metal), up to ground level.'
  )

  const glHead = line('gl-head', '1', 'Head Wall', 1, L, average(excHead.width ?? 0, bottomWidth), round2(foundationDepth - PCC_THICKNESS))
  const glKeyL = line('gl-keyl', '2', 'Key Wall Left', 1, num(inputs.keyLengthLeft), average(keyW, num(inputs.keyBottomWidth)), round2(keyD - PCC_THICKNESS))
  const glKeyR = line('gl-keyr', '3', 'Key Wall Right', 1, num(inputs.keyLengthRight), average(keyW, num(inputs.keyBottomWidth)), round2(keyD - PCC_THICKNESS))
  const wingGlWidth = average(wing, num(inputs.wingBottomWidth))
  const wingGlDepth = round2(num(inputs.wingDepth) - PCC_THICKNESS)
  const glWingUs = line('gl-wingus', '4', 'Foundation of Wing Wall U/S', 2, wingUsLength, wingGlWidth, wingGlDepth)
  const glWingDs = line('gl-wingds', '5', 'Foundation of Wing Wall D/S', 2, wingDsLength, wingGlWidth, wingGlDepth)
  const glBaffle = line('gl-baffle', '6', 'Foundation of Baffle Wall (Toe Wall)', 1, baffleLength, average(excBaffle.width ?? 0, baffleThickness), round2(num(inputs.baffleDepth) - PCC_THICKNESS))
  const glConcrete = round2(
    [glHead, glKeyL, glKeyR, glWingUs, glWingDs, glBaffle].reduce((sum, row) => sum + (row.quantity ?? 0), 0)
  )

  total('t-gl', 'Total up to ground level', glConcrete, 'cum')

  // E. Super structure
  heading(
    'h-super',
    'E',
    'Providing and laying in foundation, plinth and under floors cement concrete with 20 mm nominal size graded stone aggregates (metal) including ramming in layers and curing complete, excluding cost of form work, C.C. 1:2:4 (1 cement, 2 sand, 4 metal), for super structure.'
  )
  const keyAverage = average(num(inputs.keyTopWidth), num(inputs.keyBottomWidth))
  const wingAverage = average(num(inputs.wingTopWidth), num(inputs.wingBottomWidth))
  const suHead = line('su-head', '1', 'Head Wall', 1, L, average(topWidth, bottomWidth), H)
  const suKeyL = line('su-keyl', '2', 'Key Wall Left', 1, num(inputs.keyLengthLeft), keyAverage, num(inputs.keyHeight))
  const suKeyR = line('su-keyr', '3', 'Key Wall Right', 1, num(inputs.keyLengthRight), keyAverage, num(inputs.keyHeight))
  const suWingUs = line('su-wingus', '4', 'Wing Wall U/S', 2, wingUsLength, wingAverage, average(wingHeight, num(inputs.wingUsEndHeight)))
  const suWingDs = line('su-wingds', '5', 'Wing Wall D/S', 2, wingDsLength, wingAverage, average(wingHeight, num(inputs.wingDsEndHeight)))
  const suUs = line('su-us', '6', 'U/S Apron', 1, usApronLength, usApronWidth, Math.max(round2(usApronThickness - PCC_THICKNESS), 0))
  const suDs = line('su-ds', '7', 'D/S Apron', 1, dsApronLength, dsApronWidth, round2(dsApronThickness - PCC_THICKNESS))
  const suBaffle = line('su-baffle', '8', 'Baffle Wall (Toe Wall)', 1, baffleLength, baffleThickness, num(inputs.baffleHeight))
  const grossSuper = round2(
    [suHead, suKeyL, suKeyR, suWingUs, suWingDs, suUs, suDs, suBaffle].reduce((sum, row) => sum + (row.quantity ?? 0), 0)
  )

  total('t-super-gross', 'Total for super structure', grossSuper, 'cum')

  const deductionRow = line(
    'su-gate',
    '',
    'Deduction for Gates',
    gates,
    gateWidth,
    suHead.width ?? 0,
    num(inputs.gateHeight)
  )
  const superConcrete = round2(grossSuper - (deductionRow.quantity ?? 0))

  total('t-super', 'Net quantity for super structure', superConcrete, 'cum')

  // F. Centering and shuttering (height above the ground only; a wing wall
  // has 4 faces, a head wall, key wall and baffle wall 2)
  heading(
    'h-shutter',
    'F',
    'Centering and shuttering including strutting, propping etc. and removal of form work for P.C.C. work in foundation, footing, bases for column, etc.'
  )
  const faces = (
    key: string,
    sr: string,
    item: string,
    nos: number,
    from: QuantityRow
  ) => line(key, sr, item, nos, from.length ?? 0, 0, from.height ?? 0, nos * (from.length ?? 0) * (from.height ?? 0))
  const shHead = faces('sh-head', '1', 'Head Wall', 2, suHead)
  const shKeyL = faces('sh-keyl', '2', 'Key Wall Left', 2, suKeyL)
  const shKeyR = faces('sh-keyr', '3', 'Key Wall Right', 2, suKeyR)
  const shWingUs = faces('sh-wingus', '4', 'Wing Wall U/S', 4, suWingUs)
  const shWingDs = faces('sh-wingds', '5', 'Wing Wall D/S', 4, suWingDs)
  const shBaffle = faces('sh-baffle', '6', 'Baffle Wall (Toe Wall)', 2, suBaffle)
  const shuttering = round2(
    [shHead, shKeyL, shKeyR, shWingUs, shWingDs, shBaffle].reduce((sum, row) => sum + (row.quantity ?? 0), 0)
  )

  total('t-shutter', 'Total', shuttering, 'sqm')

  // G. Plastering / pointing: the same faces as the shuttering.
  heading('h-plaster', 'G', 'Plastering and pointing')
  total('t-plaster', 'Total (same faces as the centering and shuttering)', shuttering, 'sqm')

  // H. Back filling of the foundation
  const backFilling = round2(
    foundations.reduce((sum, row) => sum + (row.quantity ?? 0), 0) - (pcc148 + glConcrete)
  )

  heading('h-backfill', 'H', 'Back filling of foundation')
  total('t-backfill', 'Back filling of foundation', backFilling, 'cum')

  // I. Fabrication of the gates (all gates)
  heading('h-gate', 'I', 'Fabrication work of gate, frame and shutters')
  const gateH = num(inputs.gateHeight)
  const angles = num(inputs.shutterAngles)
  const frame = round2((gateH * 2 + gateWidth) * 5.8)
  const shutterAngle = round2((gateH * 2 + gateWidth * angles) * 3.8)
  const plate = round2(gateH * gateWidth * 23.6)
  const channel = round2(gateWidth * 7.14)
  const extra = round2((frame + shutterAngle + plate + channel) * 0.2)
  const perGate = round2(frame + shutterAngle + plate + channel + extra)
  const gateSteel = round2(perGate * gates)
  const steel = (key: string, sr: string, item: string, kg: number) =>
    rows.push({ key, sr, item, kind: 'line', nos: String(gates), unit: 'kg', quantity: round2(kg * gates) })

  steel('gate-frame', '1', 'Angle 65 x 65 x 6 (kg) for frame', frame)
  steel('gate-angle', '2', 'Angle 50 x 50 x 5 (kg) for shutter', shutterAngle)
  steel('gate-plate', '3', '3 mm plate and 50 x 50 x 5 angles (kg)', plate)
  steel('gate-channel', '4', 'Channel 75 x 40 x 6 (kg) for shutter', channel)
  steel('gate-extra', '5', 'Add 20% for cutting, wastage and nut bolts', extra)
  total('t-gate', 'Total', gateSteel, 'kg')

  // J. Transportation of construction materials
  heading('h-transport', 'J', 'Transportation of construction materials')
  const share = (value: string) => num(value) / 100
  const agg40 = round2(round2(pcc148 * 0.92) * share(inputs.agg40Pct))
  const agg20 = round2(round2((glConcrete + superConcrete) * 0.9) * share(inputs.agg20Pct))
  const sand = round2(
    round2(pcc148 * 0.46 + (glConcrete + superConcrete) * 0.45) * share(inputs.sandPct)
  )
  const cement = round2(
    round2(pcc148 * 0.12 + (superConcrete + glConcrete) * 0.22) * share(inputs.cementPct)
  )
  const excavated = round2(totalExcavation * share(inputs.excPct))
  const water = round2(num(inputs.waterCum))

  rows.push(
    { key: 't-agg40', sr: '1', item: '40 mm aggregate', kind: 'line', unit: 'cum', quantity: agg40 },
    { key: 't-agg20', sr: '2', item: '20 mm aggregate', kind: 'line', unit: 'cum', quantity: agg20 },
    { key: 't-sand', sr: '3', item: 'Coarse sand', kind: 'line', unit: 'cum', quantity: sand },
    { key: 't-cement', sr: '4', item: 'Cement', kind: 'line', unit: 'cum', quantity: cement },
    { key: 't-excmat', sr: '5', item: 'Excavated material', kind: 'line', unit: 'cum', quantity: excavated }
  )

  const quantities: StopDamQuantities = {
    jungle,
    totalExcavation,
    pcc148,
    glConcrete,
    superConcrete,
    shuttering,
    plastering: shuttering,
    backFilling,
    gateSteel,
    agg40,
    agg20,
    sand,
    cement,
    excavatedMaterial: excavated,
    water,
  }

  return {
    design,
    topWidth,
    bottomWidth,
    foundationDepth,
    usApronLength,
    usApronThickness,
    dsApronLength,
    dsApronThickness,
    dsApronWidth,
    baffleLength,
    wingDsLength,
    wingUsLength,
    wingHeight,
    middlePiers,
    rightEndPier,
    designed: {
      dsApronWidth: dsWidthDesigned,
      baffleLength: baffleDesigned,
      wingLength: wingDesigned,
      middlePiers: middleDesigned,
      rightEndPier: rightDesigned,
      wingHeight: HL,
    },
    quantities,
    rows,
    missing,
    warnings,
  }
}
