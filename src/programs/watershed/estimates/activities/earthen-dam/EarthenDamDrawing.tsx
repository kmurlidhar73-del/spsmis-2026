import { useState } from 'react'
import type { CSSProperties } from 'react'
import type { EarthenDamInputs } from './earthenDamInputs'
import EstimateHeading from '../../components/EstimateHeading'
import { calculateEarthenDam } from './earthenDamCalc'
import type { EarthenDamResult } from './earthenDamCalc'

// Drawing of the Earthen Dam, drawn from the Input Sheet. Nothing is typed
// here. Three views are drawn one below the other:
//   Plan: footprint of the dam, crest lines and the exit weir.
//   Cross section: at the maximum height of the dam, with TBL / MFL / FRL.
//   Longitudinal section: along the dam axis, from the level book.
// Every view has an X and a Y axis. A part marked "No" in the Input Sheet
// (core wall, stone pitching, grass turfing, rock toe) is not drawn.
// "Colour" and "Line" show the same drawing in two styles.

type Props = {
  inputs: EarthenDamInputs
  locationName: string
  estimateNumber: string
  villageName: string
  districtName: string
  // The print view always shows the colour drawing and has no buttons.
  printMode?: boolean
}

const W = 900
const PLAN_H = 400
const LONG_H = 545

function f(value: number): number {
  return Number(value.toFixed(2))
}

function g(value: number): string {
  return String(Number(value.toFixed(2)))
}

// Ticks every `step` between min and max (inclusive, on multiples of step).
function ticks(min: number, max: number, step: number): number[] {
  const out: number[] = []
  const start = Math.ceil(min / step - 1e-9) * step

  for (let v = start; v <= max + 1e-9; v += step) out.push(f(v))

  return out
}

type Style = {
  line: boolean
  ink: string
  ground: string
  embankment: string
  water: string
  core: string
  coreStroke: string
  trench: string
  toeFill: string
  pitch: string
  grass: string
  tbl: string
  mfl: string
  frl: string
}

function styleFor(line: boolean): Style {
  return line
    ? {
        line,
        ink: '#000',
        ground: '#000',
        embankment: 'none',
        water: 'none',
        core: 'none',
        coreStroke: '#000',
        trench: 'none',
        toeFill: 'url(#ed-dots)',
        pitch: '#000',
        grass: '#000',
        tbl: '#000',
        mfl: '#000',
        frl: '#000',
      }
    : {
        line,
        ink: '#333',
        ground: '#6d4c41',
        embankment: '#efe3cf',
        water: '#90caf9',
        core: '#b0866a',
        coreStroke: '#4e342e',
        trench: '#b0866a',
        toeFill: 'url(#ed-hatch)',
        pitch: '#37474f',
        grass: '#2e7d32',
        tbl: '#c62828',
        mfl: '#1565c0',
        frl: '#00838f',
      }
}

const LEVEL_DASH = { TBL: '12 4', MFL: '12 3 2 3', FRL: '4 3' }

function defs(): string {
  return (
    '<defs>' +
    '<marker id="ed-ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#333"/></marker>' +
    '<pattern id="ed-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#555" stroke-width="1.5"/></pattern>' +
    '<pattern id="ed-dots" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="0.9" fill="#000"/></pattern>' +
    '<pattern id="ed-cwh" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#6d4c41" stroke-width="2.5"/></pattern>' +
    '</defs>'
  )
}

const HALO = 'style="paint-order:stroke;stroke:#fff;stroke-width:3"'

type Axis = {
  xticks: number[]
  yticks: number[]
  xfmt: (v: number) => string
  yfmt: (v: number) => string
  xaxisY: number
  yaxisX: number
  xlabel: string
  ylabel: string
  drawXLine?: boolean
  labelDy?: number
  titleDy?: number
}

function axes(
  out: string[],
  X: (v: number) => number,
  Y: (v: number) => number,
  a: Axis
) {
  const xs = a.xticks.map(X)
  const ys = a.yticks.map(Y)
  const labelDy = a.labelDy ?? 15
  const titleDy = a.titleDy ?? 30

  if (ys.length > 0) {
    out.push(
      `<line x1="${a.yaxisX}" y1="${Math.max(...ys)}" x2="${a.yaxisX}" y2="${Math.min(...ys) - 6}" stroke="#444"/>`
    )
  }

  if (xs.length > 0 && a.drawXLine !== false) {
    out.push(
      `<line x1="${Math.min(...xs) - 6}" y1="${a.xaxisY}" x2="${Math.max(...xs) + 6}" y2="${a.xaxisY}" stroke="#444"/>`
    )
  }

  a.yticks.forEach((v, i) => {
    out.push(
      `<line x1="${a.yaxisX - 4}" y1="${ys[i]}" x2="${a.yaxisX}" y2="${ys[i]}" stroke="#444"/><text x="${a.yaxisX - 7}" y="${ys[i] + 4}" text-anchor="end" font-size="10" fill="#444">${a.yfmt(v)}</text>`
    )
  })

  a.xticks.forEach((v, i) => {
    out.push(
      `<line x1="${xs[i]}" y1="${a.xaxisY}" x2="${xs[i]}" y2="${a.xaxisY + 4}" stroke="#444"/><text x="${xs[i]}" y="${a.xaxisY + labelDy}" text-anchor="middle" font-size="10" fill="#444">${a.xfmt(v)}</text>`
    )
  })

  if (xs.length > 0) {
    out.push(
      `<text x="${(Math.min(...xs) + Math.max(...xs)) / 2}" y="${a.xaxisY + titleDy}" text-anchor="middle" font-size="11" fill="#444">${a.xlabel}</text>`
    )
  }

  if (ys.length > 0) {
    out.push(
      `<text x="${a.yaxisX}" y="${Math.min(...ys) - 14}" text-anchor="middle" font-size="11" fill="#444">${a.ylabel}</text>`
    )
  }
}

function legendLines(
  out: string[],
  x: number,
  y: number,
  items: [string, number, string][]
) {
  items.forEach(([dash, width, label], i) => {
    const d = dash ? ` stroke-dasharray="${dash}"` : ''

    out.push(
      `<line x1="${x}" y1="${y + i * 18}" x2="${x + 40}" y2="${y + i * 18}" stroke="#000" stroke-width="${width}"${d}/><text x="${x + 48}" y="${y + i * 18 + 4}" font-size="11">${label}</text>`
    )
  })
}

function legendBoxes(
  out: string[],
  x: number,
  y: number,
  items: [string, string][]
) {
  items.forEach(([fill, label], i) => {
    out.push(
      `<rect x="${x}" y="${y + i * 20}" width="22" height="12" fill="${fill}" stroke="#333"/><text x="${x + 30}" y="${y + i * 20 + 10}" font-size="11">${label}</text>`
    )
  })
}

function title(text: string): string {
  return `<text x="${W / 2}" y="26" text-anchor="middle" font-size="16" font-weight="bold">${text}</text>`
}

// ---------------------------------------------------------------------
function planView(r: EarthenDamResult, st: Style): string[] {
  const out: string[] = [
    title(`Earthen Dam - Plan${st.line ? ' - line diagram' : ''}`),
  ]
  const { stations, design, hydraulic } = r
  const first = stations[0].chainage
  const last = stations[stations.length - 1].chainage
  const exitLength = r.rows.find((row) => row.key === 'exit')?.length ?? 0
  const ew = hydraulic.weirWidth
  const hw = design.topWidth / 2
  const extent = last - first + 5 + ew + 3
  const maxOff = Math.max(
    hw + design.usSlope * design.maxHeight,
    hw + design.dsSlope * design.maxHeight,
    exitLength / 2
  )
  const sc = Math.min(7.3, 740 / extent, 150 / (maxOff + 4))
  const x0 = 70
  const yc = 215
  const X = (c: number) => f(x0 + (c - first) * sc)
  const Y = (o: number) => f(yc + o * sc)
  const P = (pts: [number, number][]) =>
    pts.map(([c, o]) => `${X(c)},${Y(o)}`).join(' ')

  const usToe: [number, number][] = stations.map((s) => [
    s.chainage,
    -(hw + design.usSlope * s.height),
  ])
  const dsToe: [number, number][] = stations.map((s) => [
    s.chainage,
    hw + design.dsSlope * s.height,
  ])
  const fill = st.line ? 'none' : st.embankment

  out.push(
    `<polygon points="${P(usToe)} ${P([...dsToe].reverse())}" fill="${fill}" stroke="#000" stroke-width="1.6"/>`,
    `<line x1="${X(first)}" y1="${Y(-hw)}" x2="${X(last)}" y2="${Y(-hw)}" stroke="#000"/>`,
    `<line x1="${X(first)}" y1="${Y(hw)}" x2="${X(last)}" y2="${Y(hw)}" stroke="#000"/>`
  )

  const ex0 = last + 5

  out.push(
    `<rect x="${X(ex0)}" y="${Y(-exitLength / 2)}" width="${f(ew * sc)}" height="${f(exitLength * sc)}" fill="none" stroke="#000" stroke-dasharray="6 3"/>`,
    `<text x="${f(X(ex0) + (ew * sc) / 2)}" y="${Y(-exitLength / 2) - 6}" text-anchor="middle" font-size="11">Exit weir (position schematic)</text>`,
    `<text x="${f(X(ex0) + (ew * sc) / 2)}" y="${f(Y(exitLength / 2) + 14)}" text-anchor="middle" font-size="11">Width ${g(ew)} m x length ${g(exitLength)} m</text>`,
    `<text x="${X((first + last) / 2)}" y="${Y(0) + 4}" text-anchor="middle" font-size="11">Crest (top width ${g(design.topWidth)} m)</text>`,
    `<text x="${X((first + last) / 2)}" y="${Y(-hw - design.usSlope * design.maxHeight) - 6}" text-anchor="middle" font-weight="bold">UPSTREAM</text>`,
    `<text x="${X((first + last) / 2)}" y="${Y(hw + design.dsSlope * design.maxHeight) + 16}" text-anchor="middle" font-weight="bold">DOWNSTREAM</text>`
  )

  const fx = X(first + (last - first) * 0.85)
  const fy1 = Y(-hw - design.usSlope * design.maxHeight - 2.5)
  const fy2 = Y(-hw - design.usSlope * design.maxHeight - 0.2)

  out.push(
    `<line x1="${fx}" y1="${fy1}" x2="${fx}" y2="${fy2}" stroke="#000" stroke-width="2" marker-end="url(#ed-ar)"/><text x="${fx + 8}" y="${f((fy1 + fy2) / 2)}" font-size="11">flow</text>`
  )

  const xstep = last - first > 120 ? 20 : 10
  const off = Math.ceil(maxOff / 5) * 5

  axes(out, X, Y, {
    xticks: ticks(first, last + 5 + ew, xstep),
    yticks: ticks(-off, off, 5),
    xfmt: g,
    yfmt: g,
    xaxisY: Y(off) + 8,
    yaxisX: 52,
    xlabel: 'X: chainage along the dam (m)',
    ylabel: 'Y: offset (m)',
  })

  return out
}

// ---------------------------------------------------------------------
function crossView(
  r: EarthenDamResult,
  st: Style,
  flags: { core: boolean; pitch: boolean; grass: boolean; toe: boolean },
  trench: { bottom: number; top: number },
  coreGeo: { top: number; us: number; ds: number }
): { svg: string[]; height: number } {
  const out: string[] = []
  const { design, levels } = r
  const H = design.maxHeight
  const TW = design.topWidth
  const US = design.usSlope
  const DS = design.dsSlope
  const { tbl, mfl, frl } = levels
  const ground = f(tbl - H)
  const baseW = TW + H * (US + DS)
  const sc = Math.min(36, 560 / baseW, 190 / Math.max(H, 0.5))
  const a = 0
  const usToe = a - US * H
  const dsToe = a + TW + DS * H
  const cx = a + TW / 2
  const ox = f(70 + US * H * sc)
  const oy = f(150 + H * sc)
  const X = (x: number) => f(ox + x * sc)
  const Y = (z: number) => f(oy - (z - ground) * sc)
  const P = (pts: [number, number][]) =>
    pts.map(([x, z]) => `${X(x)},${Y(z)}`).join(' ')
  const td = (H * design.trenchDepthPct) / 100
  const height = f(oy + td * sc + 130)
  const dim = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    text: string,
    tx: number,
    ty: number,
    anchor = 'middle'
  ) =>
    out.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#333" marker-start="url(#ed-ar)" marker-end="url(#ed-ar)"/>` +
        (text
          ? `<text x="${tx}" y="${ty}" text-anchor="${anchor}">${text}</text>`
          : '')
    )

  out.push(
    title(
      `Earthen Dam - Cross section at maximum height (H = ${g(H)} m)${st.line ? ' - line diagram' : ''}`
    )
  )

  out.push(
    `<line x1="40" y1="${Y(ground)}" x2="${W - 40}" y2="${Y(ground)}" stroke="${st.ground}" stroke-width="2"/>`
  )

  // Water on the upstream side up to FRL (colour drawing only).
  if (!st.line && frl > ground) {
    const xw = usToe + (frl - ground) * US

    out.push(
      `<polygon points="52,${Y(ground)} ${X(usToe)},${Y(ground)} ${X(xw)},${Y(frl)} 52,${Y(frl)}" fill="${st.water}" fill-opacity=".55" stroke="none"/>`
    )
  }

  // Embankment.
  out.push(
    `<polygon points="${P([[usToe, ground], [a, tbl], [a + TW, tbl], [dsToe, ground]])}" fill="${st.embankment}" stroke="${st.line ? '#000' : '#5d4037'}" stroke-width="1.6"/>`
  )

  // Grass: downstream face and top.
  if (flags.grass) {
    out.push(
      st.line
        ? `<polyline points="${P([[a, tbl + 0.07], [a + TW, tbl + 0.07], [dsToe + 0.1, ground + 0.07]])}" fill="none" stroke="#000" stroke-width="2.2" stroke-dasharray="1 3"/>`
        : `<polyline points="${P([[a, tbl], [a + TW, tbl], [dsToe, ground]])}" fill="none" stroke="${st.grass}" stroke-width="5" opacity=".75"/>`
    )
  }

  // Core wall.
  if (flags.core && design.coreLevel > ground) {
    const chh = design.coreLevel - ground
    const left = cx - coreGeo.top / 2 - chh * coreGeo.us
    const right = cx + coreGeo.top / 2 + chh * coreGeo.ds

    out.push(
      `<polygon points="${P([[left, ground], [cx - coreGeo.top / 2, design.coreLevel], [cx + coreGeo.top / 2, design.coreLevel], [right, ground]])}" fill="${st.core}" stroke="${st.coreStroke}"/>`
    )
    out.push(
      `<text x="${X(cx)}" y="${Y(ground + 0.6)}" text-anchor="middle" font-size="11">Core wall</text>`
    )
  }

  // Puddle trench below the ground.
  out.push(
    `<polygon points="${P([[cx - trench.top / 2, ground], [cx + trench.top / 2, ground], [cx + trench.bottom / 2, ground - td], [cx - trench.bottom / 2, ground - td]])}" fill="${st.trench}" stroke="${st.coreStroke}" stroke-dasharray="4 2"/>`,
    `<text x="${f(X(cx) - 34)}" y="${Y(ground) + 16}" text-anchor="end" font-size="11">Puddle trench</text>`
  )

  // Rock toe: inside the downstream toe, outer edge along the DS slope.
  if (flags.toe) {
    const rh = H / 4
    const rb = rh * (DS + 1 / DS)

    out.push(
      `<polygon points="${P([[dsToe - rb, ground], [dsToe, ground], [dsToe - DS * rh, ground + rh]])}" fill="${st.toeFill}" stroke="${st.line ? '#000' : '#333'}"/>`,
      `<text x="${f(X(dsToe) - 20)}" y="${f(Y(ground) - 34)}" text-anchor="end" font-size="11" ${HALO}>Rock toe</text><line x1="${f(X(dsToe) - 18)}" y1="${f(Y(ground) - 38)}" x2="${f(X(dsToe) - 30)}" y2="${f(Y(ground) - 6)}" stroke="#000" stroke-width=".8"/>`
    )
  }

  // Stone pitching: thick line on the upstream face up to FRL / MFL.
  if (flags.pitch && design.pitchLevel > ground) {
    const xf = usToe + (design.pitchLevel - ground) * US

    out.push(
      `<line x1="${X(usToe)}" y1="${Y(ground)}" x2="${X(xf)}" y2="${Y(design.pitchLevel)}" stroke="${st.pitch}" stroke-width="${st.line ? 6 : 7}"/>`,
      `<text x="${f(X(usToe) + 150)}" y="${Y(ground + 0.45)}" font-size="11">Stone pitching</text><line x1="${f(X(usToe) + 146)}" y1="${f(Y(ground + 0.45) - 4)}" x2="${X(usToe + 3.6)}" y2="${f(Y(ground + 1.2) + 4)}" stroke="#000" stroke-width=".8"/>`
    )
  }

  // Level lines start at the downstream face and run to the right.
  const level = (name: 'TBL' | 'MFL' | 'FRL', z: number, colour: string) => {
    out.push(
      `<line x1="${X(a + TW + DS * Math.max(tbl - z, 0))}" y1="${Y(z)}" x2="${f(X(dsToe) + 40)}" y2="${Y(z)}" stroke="${colour}" stroke-dasharray="${st.line ? LEVEL_DASH[name] : '7 4'}"/>`,
      `<text x="${f(X(dsToe) + 44)}" y="${Y(z) + 4}" fill="${colour}" font-weight="bold">${name} ${g(z)}</text>`
    )
  }

  level('TBL', tbl, st.tbl)
  level('MFL', mfl, st.mfl)
  level('FRL', frl, st.frl)

  dim(X(a), Y(tbl) - 30, X(a + TW), Y(tbl) - 30, 'Top width ' + g(TW), X(cx), Y(tbl) - 36)
  dim(f(X(dsToe) + 22), Y(ground), f(X(dsToe) + 22), Y(tbl), `H = ${g(H)}`, f(X(dsToe) + 30), Y(ground + 0.5 * H / 2.8), 'start')
  dim(X(usToe), Y(ground) + td * sc + 40, X(dsToe), Y(ground) + td * sc + 40, 'Base width = top width + H x (US slope + DS slope)', X(cx), Y(ground) + td * sc + 58)

  out.push(
    `<line x1="${X(cx) + 8}" y1="${Y(mfl)}" x2="${X(cx) + 8}" y2="${Y(tbl)}" stroke="#333" marker-start="url(#ed-ar)" marker-end="url(#ed-ar)"/><text x="${X(cx) + 14}" y="${f(Y((mfl + tbl) / 2) + 4)}" font-size="11" ${HALO}>Freeboard</text>`,
    `<line x1="${X(cx) + 8}" y1="${Y(frl)}" x2="${X(cx) + 8}" y2="${Y(mfl)}" stroke="#333" marker-start="url(#ed-ar)" marker-end="url(#ed-ar)"/><text x="${X(cx) + 14}" y="${f(Y((frl + mfl) / 2) + 4)}" font-size="11" ${HALO}>Depth of flow</text>`,
    `<text x="${f(X(usToe) + 10)}" y="${Y(ground) + 18}" font-size="11">US slope 1:${g(US)}</text>`,
    `<text x="${f(X(dsToe) - 95)}" y="${f(Y(ground) - 52)}" font-size="11">DS slope 1:${g(DS)}</text>`
  )

  const xmin = Math.floor((usToe - cx) / 5) * 5
  const xmax = Math.ceil((dsToe - cx) / 5) * 5
  const ystep = H > 6 ? 1 : 0.5

  axes(out, (v) => X(v + cx), Y, {
    xticks: ticks(xmin, xmax, 5),
    yticks: ticks(ground - td, tbl + 0.5, ystep),
    xfmt: g,
    yfmt: (v) => v.toFixed(1),
    xaxisY: Y(ground),
    yaxisX: 44,
    xlabel: 'X: distance from dam axis (m), + = downstream',
    ylabel: 'Y: RL (m)',
    drawXLine: false,
    labelDy: 36,
    titleDy: 54,
  })

  if (st.line) {
    legendLines(out, 80, 64, [
      ['', 2, 'Ground / outline'],
      [LEVEL_DASH.TBL, 1, 'TBL'],
      [LEVEL_DASH.MFL, 1, 'MFL'],
      [LEVEL_DASH.FRL, 1, 'FRL'],
    ])
  } else {
    const items: [string, string][] = [
      [st.water, 'Water stored up to FRL'],
      [st.embankment, 'Casing (net embankment)'],
      [st.core, `${flags.core ? `Core wall (to ${design.coreLevelName}) and ` : ''}puddle trench`],
    ]

    if (flags.toe) items.push([st.toeFill, 'Rock toe'])
    if (flags.pitch) items.push([st.pitch, `Stone pitching, US face (to ${design.pitchLevelName})`])
    if (flags.grass) items.push([st.grass, 'Grass turfing, DS face + top'])
    legendBoxes(out, 80, 64, items)
  }

  return { svg: out, height }
}

// ---------------------------------------------------------------------
function longView(
  r: EarthenDamResult,
  st: Style,
  flags: { core: boolean }
): string[] {
  const out: string[] = []
  const { stations, levels, design } = r
  const { tbl, mfl, frl } = levels
  const first = stations[0].chainage
  const last = stations[stations.length - 1].chainage
  const x0 = 100
  const x1 = 830
  const sx = (x1 - x0) / Math.max(last - first, 1)
  const tr = stations.map((s) => (s.height * design.trenchDepthPct) / 100)
  const zmin = f(Math.min(...stations.map((s, i) => s.rl - tr[i]), frl) - 0.3)
  const zmax = f(tbl + 0.3)
  const y0 = 390
  const y1 = 70
  const sy = (y0 - y1) / Math.max(zmax - zmin, 0.1)
  const X = (c: number) => f(x0 + (c - first) * sx)
  const Y = (z: number) => f(y0 - (z - zmin) * sy)
  const pts = (arr: [number, number][]) => arr.map(([x, y]) => `${x},${y}`).join(' ')
  const ground = stations.map((s) => [X(s.chainage), Y(s.rl)] as [number, number])
  const trench = stations.map(
    (s, i) => [X(s.chainage), Y(s.rl - tr[i])] as [number, number]
  )

  out.push(
    title(
      `Earthen Dam - Longitudinal section along dam axis${st.line ? ' - line diagram' : ' (from level book)'}`
    )
  )

  if (!st.line) {
    out.push(
      `<polygon points="${X(first)},${Y(tbl)} ${X(last)},${Y(tbl)} ${pts([...ground].reverse())}" fill="${st.embankment}" stroke="none"/>`
    )
  }

  // Core wall zone: ground up to the core wall level (water shown over it).
  if (flags.core) {
    const upper = stations.map(
      (s) => [X(s.chainage), Y(design.coreLevel)] as [number, number]
    )
    const lower = stations.map(
      (s) => [X(s.chainage), Y(Math.min(s.rl, design.coreLevel))] as [number, number]
    )
    const zone = `${pts(upper)} ${pts([...lower].reverse())}`

    if (!st.line) {
      out.push(
        `<polygon points="${zone}" fill="${st.core}" opacity=".85"/>`,
        `<polygon points="${zone}" fill="${st.water}" fill-opacity=".9"/>`,
        `<polygon points="${zone}" fill="url(#ed-cwh)"/>`
      )
    }
  }

  // Water up to FRL above the core wall zone is covered above; trench:
  out.push(
    `<polygon points="${pts(ground)} ${pts([...trench].reverse())}" fill="${st.line ? 'none' : '#8d6e63'}" ${st.line ? '' : 'opacity=".6"'} stroke="${st.coreStroke}" stroke-dasharray="4 2"/>`,
    `<polyline points="${pts(ground)}" fill="none" stroke="${st.line ? '#000' : '#4e342e'}" stroke-width="2.5"/>`
  )

  if (st.line && flags.core) {
    stations.forEach((s) => {
      if (s.rl < design.coreLevel) {
        out.push(
          `<line x1="${X(s.chainage)}" y1="${Y(s.rl)}" x2="${X(s.chainage)}" y2="${Y(design.coreLevel)}" stroke="#000" stroke-width=".6"/>`
        )
      }
    })
  }

  const level = (name: 'TBL' | 'MFL' | 'FRL', z: number, colour: string) =>
    out.push(
      `<line x1="${x0 - 10}" y1="${Y(z)}" x2="${x1 + 10}" y2="${Y(z)}" stroke="${colour}" stroke-dasharray="${st.line ? LEVEL_DASH[name] : '7 4'}"/><text x="${x1 + 14}" y="${Y(z) + 4}" fill="${colour}" font-weight="bold">${name} ${g(z)}</text>`
    )

  level('TBL', tbl, st.tbl)
  level('MFL', mfl, st.mfl)
  level('FRL', frl, st.frl)

  // Chainage axis.
  out.push(
    `<line x1="${x0 - 10}" y1="${y0 + 30}" x2="${x1}" y2="${y0 + 30}" stroke="#444"/>`
  )
  const every = Math.max(1, Math.ceil(stations.length / 10))

  stations.forEach((s, i) => {
    out.push(
      `<line x1="${X(s.chainage)}" y1="${y0 + 26}" x2="${X(s.chainage)}" y2="${y0 + 34}" stroke="#444"/>`
    )

    if (i % every === 0 || i === stations.length - 1) {
      out.push(
        `<text x="${X(s.chainage)}" y="${y0 + 48}" text-anchor="middle" font-size="11">${g(s.chainage)}</text>`
      )
    }
  })

  out.push(
    `<text x="${(x0 + x1) / 2}" y="${y0 + 68}" text-anchor="middle">X: chainage (m), stations from the level book  |  Y: RL (m)</text>`
  )

  // Maximum height marker.
  let best = 0

  stations.forEach((s, i) => {
    if (s.height > stations[best].height) best = i
  })

  const m = stations[best]

  if (m.height > 0) {
    out.push(
      `<line x1="${X(m.chainage)}" y1="${Y(tbl)}" x2="${X(m.chainage)}" y2="${Y(m.rl)}" stroke="#333" marker-start="url(#ed-ar)" marker-end="url(#ed-ar)"/><text x="${X(m.chainage) + 6}" y="${Y(tbl) + 70}">max H = ${g(m.height)}</text>`
    )
  }

  out.push(
    `<text x="${x0}" y="46" font-size="11" fill="#555">Left end CH ${g(first)} (left bank) - right end CH ${g(last)} (right bank). Where ground rises above a level, that part is zero (no quantity).</text>`
  )

  const ystep = zmax - zmin > 6 ? 1 : 0.5

  axes(out, X, Y, {
    xticks: [],
    yticks: ticks(zmin, zmax, ystep),
    xfmt: g,
    yfmt: (v) => v.toFixed(1),
    xaxisY: y0 + 30,
    yaxisX: 64,
    xlabel: '',
    ylabel: 'Y: RL (m)',
  })

  // Legend.
  const leg: [string, string][] = []

  if (st.line) {
    legendLines(out, 100, LONG_H - 34, [
      ['', 2.5, 'Ground profile'],
      ['4 2', 1, `Puddle trench (${g(design.trenchDepthPct)}% of H)`],
    ])
    legendLines(out, 420, LONG_H - 34, [
      [LEVEL_DASH.TBL, 1, 'TBL / MFL / FRL (see line styles)'],
    ])
  } else {
    leg.push([st.embankment, 'Embankment (ground to TBL)'])
    if (flags.core) leg.push(['url(#ed-cwh)', `Core wall (ground to ${design.coreLevelName})`])
    leg.push([st.water, 'Water up to FRL'], ['#8d6e63', `Puddle trench (${g(design.trenchDepthPct)}% of H)`])

    let xx = 110

    leg.forEach(([c, label]) => {
      out.push(
        `<rect x="${f(xx)}" y="${LONG_H - 22}" width="18" height="11" fill="${c}" stroke="#333"/><text x="${f(xx + 24)}" y="${LONG_H - 13}" font-size="11">${label}</text>`
      )
      xx += 24 + label.length * 5.6 + 16
    })
  }

  return out
}

export default function EarthenDamDrawing({
  inputs,
  estimateNumber,
  villageName,
  districtName,
  printMode,
}: Props) {
  const [line, setLine] = useState(false)
  const result = calculateEarthenDam(inputs)
  const style = styleFor(printMode ? false : line)

  const num = (value: string) => {
    const n = Number(value)

    return value.trim() !== '' && Number.isFinite(n) ? n : 0
  }

  const needed: [string, boolean][] = [
    ['Level book (bench mark, TBL point and at least one more point)', result.stations.length >= 2 && result.missing.every((m) => !m.startsWith('Level book') && !m.startsWith('Bench mark'))],
    ['Maximum height of dam above zero', result.design.maxHeight > 0],
    ['Upstream and downstream slopes', num(inputs.usSlope) > 0 && num(inputs.dsSlope) > 0],
    ['Top width of dam', result.design.topWidth > 0],
    ['Freeboard', inputs.freeboard.trim() !== ''],
    ['Depth of flow over weir', num(inputs.flowDepth) > 0],
    ["Catchment area and Dicken's coefficient", result.hydraulic.weirWidth > 0],
    ['Bottom and top width of puddle trench', num(inputs.trenchBottomWidth) > 0 && num(inputs.trenchTopWidth) > 0],
  ]
  const missing = needed.filter(([, ok]) => !ok).map(([name]) => name)
  const ready = missing.length === 0

  let svg: string | null = null
  let totalHeight = 0

  if (ready) {
    const flags = {
      core: inputs.coreYes !== '0',
      pitch: inputs.pitchYes !== '0',
      grass: inputs.grassYes !== '0',
      toe: inputs.rockToeYes === '1',
    }
    const plan = planView(result, style)
    const cross = crossView(
      result,
      style,
      flags,
      { bottom: num(inputs.trenchBottomWidth), top: num(inputs.trenchTopWidth) },
      {
        top: num(inputs.coreTopWidth),
        us: num(inputs.coreUsSlope),
        ds: num(inputs.coreDsSlope),
      }
    )
    const long = longView(result, style, flags)
    const crossY = PLAN_H
    const longY = crossY + cross.height

    totalHeight = longY + LONG_H

    svg =
      defs() +
      `<rect width="${W}" height="${totalHeight}" fill="white"/>` +
      `<g>${plan.join('')}</g>` +
      `<g transform="translate(0 ${crossY})">${cross.svg.join('')}</g>` +
      `<g transform="translate(0 ${longY})">${long.join('')}</g>`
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

      {ready && !printMode && (
        <div style={{ margin: '0 0 10px', display: 'flex', gap: '8px' }}>
          <button
            type="button"
            style={line ? buttonStyle : buttonOnStyle}
            onClick={() => setLine(false)}
          >
            Colour drawing
          </button>
          <button
            type="button"
            style={line ? buttonOnStyle : buttonStyle}
            onClick={() => setLine(true)}
          >
            Line drawing
          </button>
        </div>
      )}

      <div style={sheetStyle}>
        {svg && (
          <svg
            viewBox={`0 0 ${W} ${totalHeight}`}
            role="img"
            aria-label="Plan, cross section and longitudinal section of the Earthen Dam"
            fontFamily="Arial"
            fontSize={12}
            style={{ width: '100%', maxWidth: '900px', display: 'block' }}
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        )}
      </div>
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

const buttonStyle: CSSProperties = {
  padding: '6px 14px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #226C50',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '13px',
  cursor: 'pointer',
}

const buttonOnStyle: CSSProperties = {
  ...buttonStyle,
  background: '#226C50',
  color: '#FFFFFF',
  fontWeight: 700,
}
