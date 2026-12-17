import type { StopDamResult } from './stopDamCalc'
import { PCC_THICKNESS, SILL } from './stopDamCalc'
import type { StopDamInputs } from './stopDamInputs'
import { levelBook } from '../earthen-dam/earthenDamCalc'
import type { EarthenDamInputs } from '../earthen-dam/earthenDamInputs'

// The four drawing pages of the Stop Dam, drawn from the Input Sheet:
//   1. Top view          2. Front view
//   3. Cross section along the flow (through a gate opening)
//   4. Nala cross section (line diagram from the Level Book)
// Each function returns the SVG text and its height (the width is always 680).

export const PAGE_W = 680

export type Page = { svg: string; height: number }

const FOLLOW = ' dominant-baseline="central"'

function num(value: string): number {
  const number = Number(value)

  return Number.isFinite(number) ? number : 0
}

function g(value: number): string {
  return String(Number(value.toFixed(2)))
}

class Sheet {
  out: string[] = []

  T(x: number, y: number, text: string, cls = 'ts', anchor = 'middle') {
    this.out.push(
      `<text class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}"${FOLLOW}>${text}</text>`
    )
  }

  R(x: number, y: number, w: number, h: number, cls: string, sw = 0.5, extra = '') {
    this.out.push(
      `<rect class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" stroke-width="${sw}" ${extra}/>`
    )
  }

  P(points: [number, number][], cls: string, sw = 0.5, extra = '') {
    this.out.push(
      `<polygon class="${cls}" points="${points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}" stroke-width="${sw}" ${extra}/>`
    )
  }

  L(x1: number, y1: number, x2: number, y2: number, cls = 'leader') {
    this.out.push(
      `<line class="${cls}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`
    )
  }

  raw(text: string) {
    this.out.push(text)
  }

  DIMV(x: number, y1: number, y2: number) {
    this.out.push(
      `<line x1="${x.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#878787" stroke-width="0.8" marker-start="url(#arrow)" marker-end="url(#arrow)"/>`
    )
  }

  DIMH(y: number, x1: number, x2: number) {
    this.out.push(
      `<line x1="${x1.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#878787" stroke-width="0.8" marker-start="url(#arrow)" marker-end="url(#arrow)"/>`
    )
  }
}

const CSS =
  '<style>.th{font:bold 14px Arial,sans-serif}.ts{font:12px Arial,sans-serif}.leader{stroke:#878787;stroke-width:.5;stroke-dasharray:3 3}.arr{stroke:#555;stroke-width:1.5;fill:none}.c-gray{fill:#EFEFEF;stroke:#5E5E5E}.c-blue{fill:#B5D4F4;stroke:#185FA5}.c-amber{fill:#FAEEDA;stroke:#854F0B}.c-coral{fill:#F5C4B3;stroke:#993C1D}</style>'

const ARROW =
  '<marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="#878787" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></marker>'

function wrap(body: string, defs: string, height: number): Page {
  return {
    svg: `${CSS}<defs>${ARROW}${defs}</defs><rect width="${PAGE_W}" height="${height}" fill="white"/>${body}`,
    height,
  }
}

// All the numbers the pages need, in one place.
export type Geometry = {
  L: number
  topW: number
  botW: number
  H: number
  fd: number
  gates: number
  gateW: number
  gateH: number
  midLen: number
  leftEnd: number
  rightEnd: number
  angle: number
  wingDs: number
  wingUs: number
  wingPeak: number
  wingDsEnd: number
  wingUsEnd: number
  wingTop: number
  wingBottom: number
  wingDepth: number
  keyLeft: number
  keyRight: number
  keyHeight: number
  keyDepth: number
  keyTop: number
  keyBottom: number
  apron: number
  apronThick: number
  baffleT: number
  baffleH: number
}

export function geometry(inputs: StopDamInputs, r: StopDamResult): Geometry {
  return {
    L: num(inputs.headLength),
    topW: r.topWidth,
    botW: r.bottomWidth,
    H: num(inputs.damHeight),
    fd: r.foundationDepth,
    gates: num(inputs.gateCount),
    gateW: num(inputs.gateWidth),
    gateH: num(inputs.gateHeight),
    midLen: num(inputs.middlePierLength),
    leftEnd: num(inputs.leftEndPier),
    rightEnd: r.rightEndPier,
    angle: (num(inputs.wingAngle) * Math.PI) / 180,
    wingDs: r.wingDsLength,
    wingUs: r.wingUsLength,
    wingPeak: r.wingHeight,
    wingDsEnd: num(inputs.wingDsEndHeight),
    wingUsEnd: num(inputs.wingUsEndHeight),
    wingTop: num(inputs.wingTopWidth),
    wingBottom: num(inputs.wingBottomWidth),
    wingDepth: num(inputs.wingDepth),
    keyLeft: num(inputs.keyLengthLeft),
    keyRight: num(inputs.keyLengthRight),
    keyHeight: num(inputs.keyHeight),
    keyDepth: num(inputs.keyDepth),
    keyTop: num(inputs.keyTopWidth),
    keyBottom: num(inputs.keyBottomWidth),
    apron: r.dsApronLength,
    apronThick: r.dsApronThickness,
    baffleT: num(inputs.baffleThickness),
    baffleH: num(inputs.baffleHeight),
  }
}

function pierText(p: Geometry): string {
  return `Head wall ${g(p.L)} m = left end pier ${g(p.leftEnd)} + right end pier ${g(p.rightEnd)} + ${p.gates} gates ${g(p.gateW)} + ${Math.max(p.gates - 1, 0)} middle piers ${g(p.midLen)}`
}

// ---------------------------------------------------------------- page 1
export function topView(p: Geometry): Page {
  const o = new Sheet()
  const s = Math.min(432 / p.L, 24)
  const cx = 340
  const ht = 190
  const hb = ht + p.botW * s
  const hl = cx - (p.L / 2) * s
  const hr = cx + (p.L / 2) * s
  const SIN = Math.sin(p.angle)
  const COS = Math.cos(p.angle)
  const wingAvg = (p.wingTop + p.wingBottom) / 2
  const hh = (wingAvg * s) / 2

  o.T(cx, 16, 'Top view of Stop Dam (all sizes in metres)', 'th')
  o.T(cx, 38, 'Upstream side', 'th')
  o.raw(`<line x1="${cx}" y1="46" x2="${cx}" y2="66" class="arr" marker-end="url(#arrow)"/>`)

  type V = [number, number]
  const abut = (sg: number) => {
    const x0 = cx + sg * (p.L / 2) * s
    const Du: V = [sg * SIN, -COS]
    const Dd: V = [sg * SIN, COS]
    const Lu = p.wingUs * s
    const Ld = p.wingDs * s
    const nr = (D: V, down: boolean): V => {
      let N: V = [-D[1], D[0]]

      if (N[1] > 0 !== down) N = [-N[0], -N[1]]

      return N
    }
    const nuOut = nr(Du, true)
    const nuIn: V = [-nuOut[0], -nuOut[1]]
    const ndOut = nr(Dd, false)
    const ndIn: V = [-ndOut[0], -ndOut[1]]
    const Su: V = [x0 + nuOut[0] * hh, ht + nuOut[1] * hh]
    const Sd: V = [x0 + ndOut[0] * hh, hb + ndOut[1] * hh]
    const side = (P: V, D: V, N: V, len = 0): V => [
      P[0] + D[0] * len + N[0] * hh,
      P[1] + D[1] * len + N[1] * hh,
    ]
    const poly: V[] = [
      side(Su, Du, nuIn, Lu),
      side(Su, Du, nuOut, Lu),
      side(Su, Du, nuOut),
      side(Sd, Dd, ndOut),
      side(Sd, Dd, ndOut, Ld),
      side(Sd, Dd, ndIn, Ld),
      side(Sd, Dd, ndIn),
      side(Su, Du, nuIn),
    ]
    const Eu: V = [Su[0] + Du[0] * Lu, Su[1] + Du[1] * Lu]

    return { poly, Eu, p0: side(Sd, Dd, ndIn), Dd }
  }
  const innerX = (sg: number, y: number) => {
    const a = abut(sg)
    const t = (y - a.p0[1]) / a.Dd[1]

    return a.p0[0] + a.Dd[0] * t
  }
  const KB = 2 * hh * COS

  // key walls
  const keyAvg = (p.keyTop + p.keyBottom) / 2
  for (const sg of [-1, 1]) {
    const len = sg < 0 ? p.keyLeft : p.keyRight
    const x0 = cx + sg * (p.L / 2) * s + sg * KB
    const xa = Math.min(x0, x0 + sg * len * s)

    o.R(xa, ht + (p.botW / 2) * s - (keyAvg * s) / 2, len * s, keyAvg * s, 'c-gray')
  }

  // D/S apron and baffle wall
  const ay = hb
  const ah = p.apron * s
  const ty = ay + ah
  const tw = p.baffleT * s

  o.P([[innerX(-1, ay), ay], [innerX(1, ay), ay], [innerX(1, ty), ty], [innerX(-1, ty), ty]], 'c-amber')

  const tp: [number, number][] = [
    [innerX(-1, ty) - 3, ty],
    [innerX(1, ty) + 3, ty],
    [innerX(1, ty + tw) + 3, ty + tw],
    [innerX(-1, ty + tw) - 3, ty + tw],
  ]

  o.P(tp, 'c-coral', 1)
  o.raw(
    `<polygon points="${tp.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}" fill="url(#hatch)" stroke="none"/>`
  )

  // wing walls
  const ends: Record<string, V> = {}

  for (const sg of [-1, 1]) {
    const a = abut(sg)

    o.P(a.poly, 'c-gray', 0.8)
    ends[`u${sg}`] = a.Eu
  }

  // head wall: bottom width, then the top width dashed
  o.R(hl, ht, p.L * s, p.botW * s, 'c-gray', 0.8)
  o.R(hl, ht, p.L * s, p.topW * s, 'c-gray', 0.8, 'stroke-dasharray="4 3"')

  // gates and piers
  let x = hl + p.leftEnd * s
  const seg: [number, number][] = [[hl, p.leftEnd]]

  for (let i = 0; i < p.gates; i += 1) {
    o.R(x, ht, p.gateW * s, p.topW * s, 'c-blue')
    o.raw(
      `<line x1="${x.toFixed(1)}" y1="${(ht + (p.topW * s) / 2).toFixed(1)}" x2="${(x + p.gateW * s).toFixed(1)}" y2="${(ht + (p.topW * s) / 2).toFixed(1)}" stroke="#042C53" stroke-width="3.5"/>`
    )
    seg.push([x, p.gateW])
    x += p.gateW * s

    if (i < p.gates - 1) {
      seg.push([x, p.midLen])
      x += p.midLen * s
    }
  }

  seg.push([x, p.rightEnd])

  const yl = ht - 12

  o.raw(`<line x1="${hl}" y1="${yl}" x2="${hr}" y2="${yl}" stroke="#878787" stroke-width="0.8"/>`)

  for (const [x0, w] of seg) {
    o.raw(
      `<line x1="${x0.toFixed(1)}" y1="${yl - 4}" x2="${x0.toFixed(1)}" y2="${yl + 4}" stroke="#878787" stroke-width="0.8"/>`
    )
    o.T(x0 + (w * s) / 2, yl - 10, g(w))
  }

  o.raw(`<line x1="${hr}" y1="${yl - 4}" x2="${hr}" y2="${yl + 4}" stroke="#878787" stroke-width="0.8"/>`)
  o.DIMH(ht - 44, hl, hr)
  o.T(cx, ht - 54, pierText(p), 'ts')

  o.DIMV(hl + 14, ht, ht + p.topW * s)
  o.DIMV(hl + 36, ht, hb)
  o.L(hl + 14, ht + p.topW * s, hl + 14, hb + 32)
  o.T(hl + 22, hb + 32, `Top width ${g(p.topW)}`, 'ts', 'start')
  o.L(hl + 36, hb, hl + 36, hb + 14)
  o.T(hl + 44, hb + 14, `Bottom width ${g(p.botW)}`, 'ts', 'start')

  const gx = hl + p.leftEnd * s + Math.floor(p.gates / 2) * (p.gateW + p.midLen) * s + 0.5 * p.gateW * s

  o.L(gx, ht + p.topW * s, gx, hb + 30)
  o.T(gx + 8, hb + 22, `Gate (${p.gates} nos)`, 'ts', 'start')
  o.T(gx + 8, hb + 38, `${g(p.gateH)} high x ${g(p.gateW)} wide`, 'ts', 'start')
  o.T(gx + 8, hb + 54, 'Shutter fixed between 2 piers', 'ts', 'start')
  o.T(cx - 60, hb + 72, `D/S apron ${g(p.apron)} long, ${g(p.apronThick)} thick`, 'ts')

  const dy0 = hb + 4.84 * s + 70

  o.T(664, dy0, `Wing wall angle ${g((p.angle * 180) / Math.PI)} deg to the nala`, 'ts', 'end')
  o.T(16, 64, `U/S wing wall ${g(p.wingUs)} long`, 'ts', 'start')
  o.T(16, 80, `top ${g(p.wingTop)}, bottom ${g(p.wingBottom)}`, 'ts', 'start')

  const dy = hb + p.wingDs * s * COS

  o.T(16, dy + 22, `D/S wing wall ${g(p.wingDs)} long`, 'ts', 'start')
  o.T(16, dy + 38, `top ${g(p.wingTop)}, bottom ${g(p.wingBottom)}`, 'ts', 'start')
  o.T(664, 64, 'U/S wing wall', 'ts', 'end')
  o.T(664, dy + 22, 'D/S wing wall', 'ts', 'end')
  o.T(hl - KB - p.keyLeft * s - 6, ht + (p.botW / 2) * s, `Key wall ${g(p.keyLeft)}`, 'ts', 'end')
  o.T(hr + KB + p.keyRight * s + 6, ht + (p.botW / 2) * s, `Key wall ${g(p.keyRight)}`, 'ts', 'start')
  o.T(hl - 28, ht - 6, 'Abutment', 'ts', 'end')
  o.L(hl - 24, ht - 2, hl - 6, ht + 8)
  o.L(cx, ty + tw, cx, ty + tw + 8)
  o.T(cx, ty + tw + 18, `Baffle wall (toe wall) ${g(p.baffleT)} x ${g(p.baffleH)}`, 'ts')

  const yy = ty + tw + 38

  o.T(cx, yy, 'Downstream side', 'th')
  o.raw(`<line x1="${cx}" y1="${yy + 8}" x2="${cx}" y2="${yy + 26}" class="arr" marker-end="url(#arrow)"/>`)

  const height = Math.max(Math.ceil(yy + 26 + 24), Math.ceil(dy + 60))
  const defs =
    '<pattern id="hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#D85A30" stroke-width="1"/></pattern>'

  return wrap(o.out.join(''), defs, height)
}

// ---------------------------------------------------------------- page 2
export function frontView(p: Geometry): Page {
  const o = new Sheet()
  const s = Math.min(408 / p.L, 22)
  const cx = 340
  const gl = Math.max(200, p.wingPeak * s + 80)
  const hl = cx - (p.L / 2) * s
  const hr = cx + (p.L / 2) * s
  const wx = Math.max(p.wingUs * Math.sin(p.angle), 0.5)

  o.T(cx, 16, 'Front view of Stop Dam (looking from upstream, all sizes in metres)', 'th')

  for (const sg of [-1, 1]) {
    const x0 = cx + sg * (p.L / 2) * s
    const len = sg < 0 ? p.keyLeft : p.keyRight
    const xa = Math.min(x0, x0 + sg * len * s)

    o.R(xa, gl - p.keyHeight * s, len * s, p.keyHeight * s, 'c-gray', 0.8)
    o.R(xa, gl, len * s, p.keyDepth * s, 'c-gray', 0.5, 'stroke-dasharray="4 3"')

    const xe = x0 + sg * wx * s

    o.P([[x0, gl], [xe, gl], [xe, gl - p.wingUsEnd * s], [x0, gl - p.wingPeak * s]], 'c-gray', 0.8)
    o.R(Math.min(x0, xe), gl, wx * s, p.wingDepth * s, 'c-gray', 0.5, 'stroke-dasharray="4 3"')
  }

  o.R(hl, gl, p.L * s, p.fd * s, 'c-gray', 0.8, 'stroke-dasharray="4 3"')
  o.R(hl, gl - p.H * s, p.L * s, p.H * s, 'c-gray', 0.8)

  let x = hl + p.leftEnd * s

  for (let i = 0; i < p.gates; i += 1) {
    o.R(x, gl - (SILL + p.gateH) * s, p.gateW * s, p.gateH * s, 'c-blue', 0.8)
    x += p.gateW * s

    if (i < p.gates - 1) x += p.midLen * s
  }

  o.raw(
    `<line x1="${(hl - wx * s - 14).toFixed(1)}" y1="${gl}" x2="${(hr + wx * s + 14).toFixed(1)}" y2="${gl}" stroke="#5E5E5E" stroke-width="1"/>`
  )
  o.T(hl - wx * s - 16, gl - 8, 'GL', 'ts', 'end')
  o.T(hl + (p.leftEnd * s) / 2, gl - (p.H * s) / 2, g(p.leftEnd), 'ts')
  o.T(hr - (p.rightEnd * s) / 2, gl - (p.H * s) / 2, g(p.rightEnd), 'ts')

  const y = gl + Math.max(p.fd, p.wingDepth) * s + 26

  o.DIMH(y, hl, hr)
  o.T(cx, y + 18, pierText(p), 'ts')
  o.DIMH(y, hl - wx * s, hl)
  o.T(hl - (wx * s) / 2, y - 10, g(wx))
  o.DIMH(y, hr, hr + wx * s)
  o.T(hr + (wx * s) / 2, y - 10, g(wx))

  const gx = hl + p.leftEnd * s + Math.floor(p.gates / 2) * (p.gateW + p.midLen) * s + 0.6 * s

  o.L(gx, gl - p.H * s + 2, gx, gl - p.H * s - 0.1 * s - 18)
  o.T(gx, gl - p.H * s - 0.1 * s - 28, `Gate ${g(p.gateW)} wide x ${g(p.gateH)} high (${p.gates} nos)`)
  o.T(cx, gl + 0.8 * s, `Foundation ${g(p.fd)} m deep`)
  o.T(16, 40, `U/S wing wall: ${g(p.wingPeak)} high at head wall,`, 'ts', 'start')
  o.T(16, 56, `${g(p.wingUsEnd)} high at end, ${g(p.wingUs)} long at ${g((p.angle * 180) / Math.PI)} deg`, 'ts', 'start')

  const slope = p.wingPeak - ((p.wingPeak - p.wingUsEnd) * 1.0) / wx

  o.L(60, 66, hl - 1.0 * s, gl - slope * s)
  o.T(664, 40, `Key wall ${g(p.keyHeight)} high, ${g(p.keyRight)} long,`, 'ts', 'end')
  o.T(664, 56, `${g(p.keyDepth)} foundation`, 'ts', 'end')
  o.L(hr + 1.0 * s, gl - p.keyHeight * s, hr + 1.0 * s + 10, 70)

  return wrap(o.out.join(''), '', Math.ceil(y + 18 + 30))
}

// ---------------------------------------------------------------- page 3
export function crossSection(p: Geometry): Page {
  const o = new Sheet()
  const usWl = p.wingUs * Math.cos(p.angle)
  const dsWl = p.wingDs * Math.cos(p.angle)
  const bw = p.botW
  const tw = p.topW
  const span = usWl + bw + dsWl
  const s = Math.min(36, 560 / span)
  const X0 = 40 + usWl * s
  const yg = 110 + p.wingPeak * s
  const X = (m: number) => X0 + m * s
  const Y = (m: number) => yg - m * s
  const taper = 0.25
  const pts = (list: [number, number][]) =>
    list.map(([a, b]) => `${X(a).toFixed(1)},${Y(b).toFixed(1)}`).join(' ')
  const poly = (list: [number, number][], cls: string, sw = 0.8, extra = '') =>
    o.raw(`<polygon class="${cls}" points="${pts(list)}" stroke-width="${sw}" ${extra}/>`)
  const hatch = (list: [number, number][], id: string) =>
    o.raw(`<polygon fill="url(#${id})" stroke="none" points="${pts(list)}"/>`)

  o.T(340, 16, 'Cross section of Stop Dam along the flow, through a gate opening (sizes in metres)', 'th')

  poly(
    [[-usWl, 0], [-usWl, p.wingUsEnd], [0.4, p.wingPeak], [1.1, p.wingPeak], [bw + dsWl, p.wingDsEnd], [bw + dsWl, 0]],
    'c-gray',
    1.0,
    'fill-opacity="0.35"'
  )
  o.raw(
    `<line x1="${X(-usWl - 0.5).toFixed(1)}" y1="${Y(0).toFixed(1)}" x2="${X(bw + dsWl + 0.5).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="#5E5E5E" stroke-width="1"/>`
  )

  const hw: [number, number][] = [[0, 0], [0, p.H], [tw, p.H], [bw, 0]]

  poly(hw, 'c-gray')
  hatch(hw, 'dots')
  o.raw(
    `<line x1="${X(0).toFixed(1)}" y1="${Y(SILL).toFixed(1)}" x2="${X(bw - ((bw - tw) * SILL) / p.H).toFixed(1)}" y2="${Y(SILL).toFixed(1)}" stroke="#5E5E5E" stroke-width="0.8"/>`
  )

  const fn: [number, number][] = [[0, 0], [bw, 0], [bw + taper, -p.fd], [-taper, -p.fd]]

  poly(fn, 'c-gray')
  hatch(fn, 'dots')

  const pc: [number, number][] = [
    [-taper, -p.fd],
    [bw + taper, -p.fd],
    [bw + taper, -p.fd - PCC_THICKNESS],
    [-taper, -p.fd - PCC_THICKNESS],
  ]

  poly(pc, 'c-amber')
  hatch(pc, 'xh')

  const bx = bw + p.apron
  const ar: [number, number][] = [[bw, 0], [bx + p.baffleT, 0], [bx + p.baffleT, -p.apronThick], [bw, -p.apronThick]]

  poly(ar, 'c-gray')
  hatch(ar, 'dots')

  const ap2: [number, number][] = [
    [bw, -p.apronThick],
    [bx + p.baffleT, -p.apronThick],
    [bx + p.baffleT, -p.apronThick - PCC_THICKNESS],
    [bw, -p.apronThick - PCC_THICKNESS],
  ]

  poly(ap2, 'c-amber')
  hatch(ap2, 'xh')

  const bf: [number, number][] = [[bx, 0], [bx, p.baffleH], [bx + p.baffleT, p.baffleH], [bx + p.baffleT, 0]]

  poly(bf, 'c-gray')
  hatch(bf, 'dots')

  const gx = tw / 2 - 0.075

  o.raw(
    `<rect x="${X(gx).toFixed(1)}" y="${Y(p.H).toFixed(1)}" width="${(0.15 * s).toFixed(1)}" height="${((p.H - SILL) * s).toFixed(1)}" stroke-width="0.8" fill="#000" stroke="#000"/>`
  )

  o.T(X(-usWl) + 10, 40, 'Upstream', 'th', 'start')
  o.T(X(bw + dsWl) - 10, 40, 'Downstream', 'th', 'end')
  o.raw(
    `<line x1="${X(-2).toFixed(1)}" y1="46" x2="${X(bw + 2).toFixed(1)}" y2="46" class="arr" marker-end="url(#arrow)"/>`
  )
  o.T(X(bw / 2), 34, 'Flow', 'ts')

  const dx = X(-0.6)

  o.DIMV(dx, Y(p.H), Y(SILL))
  o.T(dx - 6, Y((p.H + SILL) / 2), g(p.H - SILL), 'ts', 'end')
  o.DIMV(dx, Y(SILL), Y(0))
  o.T(dx - 6, Y(SILL / 2) - 2, g(SILL), 'ts', 'end')
  o.DIMV(dx, Y(0), Y(-p.fd))
  o.T(dx - 6, Y(-p.fd / 2), g(p.fd), 'ts', 'end')
  o.DIMV(X(-usWl) + 12, Y(0), Y(p.wingUsEnd))
  o.T(X(-usWl) + 18, Y(p.wingUsEnd / 2), g(p.wingUsEnd), 'ts', 'start')
  o.DIMV(X(bw + dsWl) + 12, Y(0), Y(p.wingDsEnd))
  o.T(X(bw + dsWl) + 18, Y(p.wingDsEnd / 2), g(p.wingDsEnd), 'ts', 'start')
  o.DIMH(Y(p.H) - 14, X(0), X(tw))
  o.T(X(tw / 2), Y(p.H) - 26, `Top ${g(tw)}`)

  const yb = Y(-p.fd - PCC_THICKNESS) + 22

  o.DIMH(yb, X(-taper), X(bw + taper))
  o.T(X(bw / 2), yb + 14, `${g(bw + 2 * taper)} at bottom`)

  const y2 = yb + 34

  o.DIMH(y2, X(-usWl), X(0))
  o.T(X(-usWl / 2), y2 + 14, `${g(usWl)} along flow`)
  o.DIMH(y2, X(0), X(bw))
  o.T(X(bw / 2), y2 + 14, g(bw))
  o.DIMH(y2, X(bw), X(bw + dsWl))
  o.T(X(bw + dsWl / 2), y2 + 14, `${g(dsWl)} along flow`)

  o.T(X(-usWl) + 6, Y(p.wingPeak) + 0, `Wing wall (${g(p.wingUs)} long at ${g((p.angle * 180) / Math.PI)} deg,`, 'ts', 'start')
  o.T(X(-usWl) + 6, Y(p.wingPeak) + 16, `${g(p.wingPeak - p.H)} above head wall top)`, 'ts', 'start')
  o.T(X(-1.1), Y(p.H * 1.6), 'Head wall', 'ts', 'end')
  o.L(X(-1.0), Y(p.H * 1.6) + 2, X(0.0), Y(p.H * 0.85))
  o.T(X(bw + 0.2), Y(p.H * 0.75), `Gate ${g(p.gateH)} x ${g(p.gateW)}`, 'ts', 'start')
  o.L(X(bw + 0.15), Y(p.H * 0.75), X(gx + 0.1), Y(p.H * 0.6))
  o.T(X(bx + p.baffleT + 0.3), Y(p.wingPeak * 0.68), `Baffle wall ${g(p.baffleT)} x ${g(p.baffleH)}`, 'ts', 'start')
  o.L(X(bx + p.baffleT / 2), Y(p.baffleH) - 2, X(bx + p.baffleT + 0.8), Y(p.wingPeak * 0.68) + 8)
  o.T(X(bw + p.apron / 2), Y(-p.apronThick / 2), `D/S apron ${g(p.apron)} x ${g(p.apronThick)}`, 'ts')
  o.raw(
    `<rect class="c-amber" x="${(X(-usWl) + 8).toFixed(1)}" y="${(y2 + 44).toFixed(1)}" width="14" height="6" stroke-width="0.8"/>`
  )
  o.T(X(-usWl) + 28, y2 + 47, `PCC 1:4:8, ${PCC_THICKNESS.toFixed(2)} thick under foundation and apron`, 'ts', 'start')

  const defs =
    '<pattern id="dots" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="0.8" fill="#878787"/><circle cx="6" cy="6" r="0.8" fill="#878787"/></pattern><pattern id="xh" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0L5 5M5 0L0 5" stroke="#854F0B" stroke-width="0.6"/></pattern>'

  return wrap(o.out.join(''), defs, Math.ceil(y2 + 44 + 30))
}

// ---------------------------------------------------------------- page 4
export function nalaSection(inputs: StopDamInputs): Page | null {
  const book = levelBook({
    bmBs: inputs.bmBs,
    bmRl: inputs.bmRl,
    levelRows: inputs.levelRows,
  } as unknown as EarthenDamInputs)
  const st = book.points.map((point) => ({ ch: point.chainage, rl: point.rl }))

  if (st.length < 2) return null

  const o = new Sheet()
  const first = st[0].ch
  const last = st[st.length - 1].ch
  const lowest = Math.min(...st.map((point) => point.rl))
  const tbl = book.tbl
  const sx = 580 / Math.max(last - first, 1)
  const range = Math.max(tbl - lowest, 0.5)
  const sy = Math.min(220 / range, 60)
  const X = (ch: number) => 50 + (ch - first) * sx
  const Y = (rl: number) => 44 + (tbl + 1.2 - rl) * sy

  o.T(340, 16, 'Nala cross section - line diagram (chainage and RL from Level Book)', 'th')

  const line = st.map((point) => `${X(point.ch).toFixed(1)},${Y(point.rl).toFixed(1)}`).join(' ')

  o.raw(`<polyline fill="none" stroke="#854F0B" stroke-width="1.6" points="${line}"/>`)

  for (const point of st) {
    o.raw(`<circle cx="${X(point.ch).toFixed(1)}" cy="${Y(point.rl).toFixed(1)}" r="2.5" fill="#854F0B"/>`)
  }

  o.raw(
    `<line x1="${X(first - 1).toFixed(1)}" y1="${Y(tbl).toFixed(1)}" x2="${X(last + 1).toFixed(1)}" y2="${Y(tbl).toFixed(1)}" stroke="#185FA5" stroke-width="1" stroke-dasharray="8 4"/>`
  )
  o.T(X(last), Y(tbl) + 12, `TBL ${tbl.toFixed(2)}`, 'ts', 'end')
  o.DIMH(Y(tbl + 1.2), X(first), X(last))
  o.T(X((first + last) / 2), Y(tbl + 1.2) - 10, `Nala width ${g(last - first)} m (CH ${g(first)} to CH ${g(last)})`)

  const low = st.find((point) => point.rl === lowest) ?? st[0]

  o.L(X(low.ch), Y(lowest) - 34, X(low.ch), Y(lowest) - 6)
  o.T(X(low.ch), Y(lowest) - 42, `Lowest bed ${lowest.toFixed(2)}`)

  const ty = Y(lowest - 0.6) + 22

  o.raw(`<line x1="8" y1="${(ty - 12).toFixed(1)}" x2="660" y2="${(ty - 12).toFixed(1)}" stroke="#878787" stroke-width="0.5"/>`)
  o.T(8, ty, 'CH', 'th', 'start')
  o.T(8, ty + 22, 'RL', 'th', 'start')

  for (const point of st) {
    o.L(X(point.ch), Y(point.rl) + 4, X(point.ch), ty - 12)
    o.T(X(point.ch), ty, g(point.ch))
    o.T(X(point.ch), ty + 22, point.rl.toFixed(2))
  }

  o.raw(`<line x1="8" y1="${(ty + 34).toFixed(1)}" x2="660" y2="${(ty + 34).toFixed(1)}" stroke="#878787" stroke-width="0.5"/>`)
  o.T(340, ty + 52, `Vertical scale is ${g(sy / sx)} times the horizontal scale. Sizes in metres, levels in RL (m).`, 'ts')

  return wrap(o.out.join(''), '', Math.ceil(ty + 52 + 30))
}
