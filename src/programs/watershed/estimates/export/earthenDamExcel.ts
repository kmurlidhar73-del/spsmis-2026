import { round2 } from '../components/rounding'
import { buildWorkbook, columnLetter, mergeCells, newSheet, setCell } from './xlsxWriter'
import type { Style } from './xlsxWriter'
import {
  INPUT_YELLOW,
  MONEY,
  RUPEE,
  addHeading,
  buildDrawingSheet,
  buildParticipantSheet,
  centerStyle,
  headerStyle,
  numberStyle,
  sectionStyle,
  textStyle,
  totalStyle,
} from './excelCommon'
import type { ExportData } from './excelCommon'
import {
  basicDetailEnd,
  basicDetailStart,
  buildBasicDetailSheet,
  buildInputSheet,
  num,
  pctStyle,
  typed,
  workDetailLines,
} from './excelParts'
import type { InputLine, InputSection, QtyFormula } from './excelParts'
import {
  TRENCH_DEPTH_PCT,
  WATER_FACTOR,
  WEIR_COEFFICIENT,
  calculateEarthenDam,
} from '../activities/earthen-dam/earthenDamCalc'
import type { StationTable } from '../activities/earthen-dam/earthenDamCalc'
import { buildEarthenDamAbstract } from '../activities/earthen-dam/earthenDamAbstract'
import type { EarthenDamInputs } from '../activities/earthen-dam/earthenDamInputs'

// Excel download of the Earthen Dam estimate.
// Sheets: Input Sheet, Basic Detail, Quantity Sheet, Abstract, Drawing,
// Participant List. The Input Sheet holds what staff typed (yellow cells);
// every other number is a live formula, rounded to 2 decimals at each step
// exactly like the screen and the PDF. The Grand Total is a whole rupee.
// A part marked "No" (core wall, stone pitching, grass turfing, rock toe) is
// left out of every sheet.

const QUANTITY = "'Quantity Sheet'"
const kmStyle: Style = { ...numberStyle, numFmt: 'General" km"' }

export async function buildEarthenDamExcel(
  inputs: EarthenDamInputs,
  data: ExportData
): Promise<Uint8Array> {
  const result = calculateEarthenDam(inputs)
  const q = result.quantities
  const core = inputs.coreYes !== '0'
  const pitch = inputs.pitchYes !== '0'
  const grass = inputs.grassYes !== '0'
  const toe = inputs.rockToeYes === '1'
  const stations = result.stations
  const clayTask = data.tasks.find((item) => item.id === inputs.clayTaskId)
  const leadTask = data.tasks.find((item) => item.id === inputs.leadTaskId)
  const stoneTask = data.tasks.find((item) => item.id === inputs.stoneTaskId)
  const yesNo = (on: boolean) => (on ? 'Yes' : 'No')

  const rest = (...values: string[]) =>
    100 - values.reduce((total, value) => total + num(value), 0)

  const line = (
    key: string,
    label: string,
    unit: string,
    value: string,
    kind: InputLine['kind'] = 'number'
  ): InputLine => ({ key, label, unit, kind, value: kind === 'number' ? typed(value) : value })

  const formula = (
    key: string,
    label: string,
    unit: string,
    make: InputLine['formula'],
    value: number
  ): InputLine => ({ key, label, unit, kind: 'formula', formula: make, value })

  const restLine = (key: string, label: string, keys: string[], values: string[]) =>
    formula(
      key,
      label,
      '%',
      (cell) => `100-(${keys.map((k) => cell(k)).join('+')})`,
      rest(...values)
    )

  // Level book: bench mark, then one block per point of the cross section.
  const levelBookLines: InputLine[] = [
    line('bmBs', 'Bench mark (BM): back sight (BS)', 'm', inputs.bmBs),
    line('bmRl', 'Bench mark (BM): RL', 'm', inputs.bmRl),
    formula('hiBm', 'Height of instrument at BM (RL + BS)', 'm',
      (cell) => `ROUND(${cell('bmRl')}+${cell('bmBs')},2)`,
      round2(num(inputs.bmRl) + num(inputs.bmBs))),
  ]

  stations.forEach((s, i) => {
    const name = `Point ${s.point} (station ${s.station})`
    const before = i === 0 ? 'hiBm' : `hi${i - 1}`

    levelBookLines.push(
      { key: `ch${i}`, label: `${name}: chainage`, unit: 'm', kind: 'number', value: s.chainage },
      line(`bs${i}`, `${name}: BS`, 'm', s.bs),
      line(`is${i}`, `${name}: IS`, 'm', s.is),
      line(`fs${i}`, `${name}: FS`, 'm', s.fs),
      formula(`rl${i}`, `${name}: RL = HI - IS (or FS)`, 'm',
        (cell) => `ROUND(${cell(before)}-IF(ISNUMBER(${cell(`fs${i}`)}),${cell(`fs${i}`)},${cell(`is${i}`)}),2)`,
        s.rl),
      formula(`hi${i}`, `${name}: HI after this row (RL + BS when a BS is typed)`, 'm',
        (cell) => `IF(ISNUMBER(${cell(`bs${i}`)}),ROUND(${cell(`rl${i}`)}+${cell(`bs${i}`)},2),${cell(before)})`,
        s.hi)
    )
  })

  const rl = (cell: (k: string) => string, i: number) => cell(`rl${i}`)
  const heightOf = (cell: (k: string) => string, i: number) =>
    `MAX(ROUND(${cell('tbl')}-${rl(cell, i)},2),0)`

  const sections: InputSection[] = [
    workDetailLines(inputs, data),
    {
      title: 'B. Catchment and Peak Discharge',
      lines: [
        line('catchment', 'Catchment area', 'ha', inputs.catchmentHa),
        line('dickens', "Dicken's coefficient (C)", '', inputs.dickensC),
        formula('peak', "Peak discharge, Dicken's formula Q = C x A^3/4 (A in km2)", 'cumec',
          (cell) => `ROUND(${cell('dickens')}*ROUND(${cell('catchment')}/100,2)^0.75,2)`,
          result.hydraulic.peakDischarge),
      ],
    },
    {
      title: 'C. Level Book',
      lines: [
        ...levelBookLines,
        formula('tbl', 'TBL (top bund level) = RL of the TBL point', 'm',
          (cell) => (stations.length >= 1 ? cell('rl0') : '0'), result.levels.tbl),
        formula('damLength', 'Length of dam (last chainage - first chainage)', 'm',
          (cell) => stations.length >= 2 ? `ROUND(${cell(`ch${stations.length - 1}`)}-${cell('ch0')},2)` : '0',
          result.design.damLength),
        formula('maxH', 'Height of dam (maximum of the heights)', 'm',
          (cell) => stations.length >= 1
            ? `MAX(0,${stations.map((_, i) => heightOf(cell, i)).join(',')})`
            : '0',
          result.design.maxHeight),
      ],
    },
    {
      title: 'D. Dam Levels',
      lines: [
        line('freeboard', 'Freeboard', 'm', inputs.freeboard),
        formula('mfl', 'MFL = TBL - Freeboard', 'm',
          (cell) => `ROUND(${cell('tbl')}-${cell('freeboard')},2)`, result.levels.mfl),
        line('settlement', 'Settlement allowance (information only, not used in cost)', '%', inputs.settlementPct),
      ],
    },
    {
      title: 'E. Exit Weir Design',
      lines: [
        line('flowDepth', 'Depth of flow over weir (h)', 'm', inputs.flowDepth),
        formula('frl', 'FRL = MFL - Depth of flow', 'm',
          (cell) => `ROUND(${cell('mfl')}-${cell('flowDepth')},2)`, result.levels.frl),
        formula('weirDesigned', `Width of exit weir, designed: W = Q / (${WEIR_COEFFICIENT} x h^3/2)`, 'm',
          (cell) => `IF(N(${cell('flowDepth')})=0,0,ROUND(${cell('peak')}/(${WEIR_COEFFICIENT}*${cell('flowDepth')}^1.5),2))`,
          result.hydraulic.weirWidthDesigned),
        line('weirAdopted', 'Width of exit weir, Adopted (used when filled)', 'm', inputs.exitWidthAdopted),
        formula('weir', 'Width of exit weir, used in the estimate', 'm',
          (cell) => `IF(N(${cell('weirAdopted')})>0,${cell('weirAdopted')},${cell('weirDesigned')})`,
          result.hydraulic.weirWidth),
        line('exitLength', 'Length of exit weir', 'm', inputs.exitLength),
        line('exitDepth', 'Average depth of exit weir', 'm', inputs.exitDepth),
        line('exitSoft', 'Exit weir: soft soil / ordinary soil', '%', inputs.exitSoftPct),
        line('exitHard', 'Exit weir: hard soil', '%', inputs.exitHardPct),
        line('exitMurrum', 'Exit weir: murrum', '%', inputs.exitMurrumPct),
        restLine('exitRock', 'Exit weir: disintegrated rock (rest)', ['exitSoft', 'exitHard', 'exitMurrum'],
          [inputs.exitSoftPct, inputs.exitHardPct, inputs.exitMurrumPct]),
      ],
    },
    {
      title: 'F. Dam Body (Embankment)',
      lines: [
        formula('topDesigned', 'Top width, designed: 0.4 x H + 1', 'm',
          (cell) => `ROUND(0.4*${cell('maxH')}+1,2)`, result.design.topWidthDesigned),
        line('topAdopted', 'Top width, Adopted (used when filled)', 'm', inputs.topWidthAdopted),
        formula('top', 'Top width, used in the estimate', 'm',
          (cell) => `IF(N(${cell('topAdopted')})>0,${cell('topAdopted')},${cell('topDesigned')})`,
          result.design.topWidth),
        line('us', 'Upstream slope (1 : )', '', inputs.usSlope),
        line('ds', 'Downstream slope (1 : )', '', inputs.dsSlope),
        line('embSoft', 'Embankment: soft soil / ordinary soil', '%', inputs.embSoftPct),
        line('embHard', 'Embankment: hard soil', '%', inputs.embHardPct),
        line('embMurrum', 'Embankment: murrum', '%', inputs.embMurrumPct),
        restLine('embRock', 'Embankment: disintegrated rock (rest)', ['embSoft', 'embHard', 'embMurrum'],
          [inputs.embSoftPct, inputs.embHardPct, inputs.embMurrumPct]),
        line('leadPct', 'Extra lead required (share of net embankment)', '%', inputs.leadPct),
        line('leadKm', 'Extra lead distance', 'km', inputs.leadKm),
        line('leadTask', 'Extra lead Task ID', '', leadTask?.taskNumber ?? '', 'text'),
        line('lift1', 'Lift 1.5 to 3 m (share of net embankment)', '%', inputs.lift1Pct),
        line('lift2', 'Lift 3 to 4.5 m (share of net embankment)', '%', inputs.lift2Pct),
        line('lift3', 'Lift 4.5 to 6 m (share of net embankment)', '%', inputs.lift3Pct),
        line('lift4', 'Lift 6 to 7.5 m (share of net embankment)', '%', inputs.lift4Pct),
        formula('waterDesigned', 'Water for compaction, designed (cum per cum of net embankment)', '',
          () => String(WATER_FACTOR), WATER_FACTOR),
        line('waterAdopted', 'Water for compaction, Adopted (used when filled)', 'cum / cum', inputs.waterAdopted),
        formula('water', 'Water for compaction, used in the estimate', 'cum / cum',
          (cell) => `IF(${cell('waterAdopted')}="",${cell('waterDesigned')},${cell('waterAdopted')})`,
          result.design.waterFactor),
      ],
    },
    {
      title: 'G. Site Clearance and Stripping',
      lines: [line('strippingDepth', 'Depth of stripping', 'm', inputs.strippingDepth)],
    },
    {
      title: 'H. Cut-off / Puddle Trench',
      lines: [
        line('trenchBottom', 'Bottom width of puddle trench', 'm', inputs.trenchBottomWidth),
        line('trenchTop', 'Top width of puddle trench', 'm', inputs.trenchTopWidth),
        formula('trenchPctDesigned', 'Depth of trench, designed (share of the height of dam)', '%',
          () => String(TRENCH_DEPTH_PCT), TRENCH_DEPTH_PCT),
        line('trenchPctAdopted', 'Depth of trench, Adopted (used when filled)', '% of height', inputs.trenchDepthPctAdopted),
        formula('trenchPct', 'Depth of trench, used in the estimate', '%',
          (cell) => `IF(${cell('trenchPctAdopted')}="",${cell('trenchPctDesigned')},${cell('trenchPctAdopted')})`,
          result.design.trenchDepthPct),
        line('trenchSoft', 'Trench: soft soil / ordinary soil', '%', inputs.trenchSoftPct),
        line('trenchHard', 'Trench: hard soil', '%', inputs.trenchHardPct),
        line('trenchMurrum', 'Trench: murrum', '%', inputs.trenchMurrumPct),
        restLine('trenchRock', 'Trench: disintegrated rock (rest)', ['trenchSoft', 'trenchHard', 'trenchMurrum'],
          [inputs.trenchSoftPct, inputs.trenchHardPct, inputs.trenchMurrumPct]),
        line('clayPct', 'Clay transportation required', '%', inputs.clayPct),
        line('clayKm', 'Clay transportation lead', 'km', inputs.clayKm),
        line('clayTask', 'Clay Transportation Task ID', '', clayTask?.taskNumber ?? '', 'text'),
        line('puddleWater', 'Water for puddle filling (cum per cum)', 'cum / cum', inputs.puddleWater),
      ],
    },
    {
      title: 'I. Core Wall (Hearting)',
      lines: [
        line('coreYes', 'Core wall provided', '', yesNo(core), 'text'),
        ...(core
          ? [
              line('coreTopName', 'Core wall height up to', '', result.design.coreLevelName, 'text'),
              line('coreTopWidth', 'Top width of core wall', 'm', inputs.coreTopWidth),
              line('coreUs', 'Upstream slope of core wall (1 : )', '', inputs.coreUsSlope),
              line('coreDs', 'Downstream slope of core wall (1 : )', '', inputs.coreDsSlope),
            ]
          : []),
      ],
    },
    {
      title: 'J. Stone Pitching (Upstream Face)',
      lines: [
        line('pitchYes', 'Stone pitching provided', '', yesNo(pitch), 'text'),
        ...(pitch
          ? [
              line('pitchTopName', 'Stone pitching height up to', '', result.design.pitchLevelName, 'text'),
              line('pitchThickness', 'Thickness of stone pitching', 'm', inputs.pitchThickness),
              line('stoneKm', 'Stone transportation lead', 'km', inputs.stoneKm),
              line('stonePct', 'Stone transportation required', '%', inputs.stonePct),
              line('stoneTask', 'Stone Transportation Task ID', '', stoneTask?.taskNumber ?? '', 'text'),
            ]
          : []),
      ],
    },
    {
      title: 'K. Grass Turfing and Rock Toe',
      lines: [
        line('grassYes', 'Grass turfing provided', '', yesNo(grass), 'text'),
        ...(grass ? [line('seed', 'Quantity of grass seed', 'kg', inputs.seedKg)] : []),
        line('toeYes', 'Rock toe provided', '', yesNo(toe), 'text'),
      ],
    },
    {
      title: 'L. Cement Exit Cost and Rates',
      lines: [
        line('exitCost', 'Cement exit cost (lump sum)', 'Rs', inputs.exitCost),
        {
          key: 'sor',
          label: 'SOR applied',
          unit: '',
          kind: 'text',
          value: data.sorCode ? `${data.sorCode} (applied ${data.sorAppliedDate})` : '',
        },
      ],
    },
  ]

  const { sheet: inputSheet, ref } = buildInputSheet(sections, data)
  const coreLevelRef = inputs.coreTop === '1' ? ref.mfl : ref.frl
  const pitchLevelRef = inputs.pitchTop === '1' ? ref.mfl : ref.frl

  // ================= Quantity Sheet =================
  const sheet = newSheet('Quantity Sheet')

  ;[10, 62, 12, 14, 12, 14, 14, 14].forEach((width, index) =>
    sheet.colWidths.set(index + 1, width)
  )
  addHeading(sheet, 8, 'Quantity Sheet', data)

  const headRow = 6

  ;[
    'Sr. No.', 'Item', 'Nos / %', 'Unit', 'Length in meter',
    'Average width in meter', 'Height / Depth in meter', 'Total Quantity',
  ].forEach((head, index) =>
    setCell(sheet, index + 1, headRow, { value: head, style: headerStyle })
  )
  sheet.rowHeights.set(headRow, 46)

  const summaryRow: Record<string, number> = {}

  result.rows.forEach((row, index) => {
    summaryRow[row.key] = headRow + 1 + index
  })

  // ---- Station tables below the summary ----
  let at = headRow + result.rows.length + 3
  const totalCell: Record<string, string> = {}
  const extraCell: Record<string, string[]> = {}
  const L = columnLetter

  const tableOf = (key: string) => result.tables.find((t) => t.key === key)

  function writeTable(
    table: StationTable,
    heightFormula: (cell: (k: string) => string, i: number) => string,
    // Formulas of the columns after Chainage and Height (column letters
    // C onward): receives the row number and the first / last data rows.
    cols: ((r: number, first: number, i: number) => string | null)[],
    totalColumn: number,
    extraFormulas: ((totalRef: string) => string)[] = []
  ) {
    const local = (k: string) => ref[k]

    mergeCells(sheet, 1, at, 8, at, { value: table.title, style: sectionStyle })
    mergeCells(sheet, 1, at + 1, 8, at + 1, {
      value: table.note,
      style: { italic: true, color: '555555', wrap: true },
    })
    sheet.rowHeights.set(at + 1, 32)
    table.columns.forEach((head, index) =>
      setCell(sheet, index + 1, at + 2, { value: head, style: headerStyle })
    )
    sheet.rowHeights.set(at + 2, 46)

    const first = at + 3

    table.rows.forEach((cells, i) => {
      const r = first + i

      cells.forEach((value, c) => {
        const style = numberStyle

        if (c === 0) {
          setCell(sheet, 1, r, { formula: ref[`ch${i}`], value: value ?? undefined, style })
        } else if (c === 1) {
          setCell(sheet, 2, r, { formula: heightFormula(local, i), value: value ?? undefined, style })
        } else {
          const make = cols[c - 2]
          const f = make ? make(r, first, i) : null

          setCell(sheet, c + 1, r, {
            formula: f ?? undefined,
            value: value === null ? undefined : value,
            style,
          })
        }
      })
    })

    const last = first + table.rows.length - 1
    const totalRow = last + 1
    const col = L(totalColumn)

    mergeCells(sheet, 1, totalRow, totalColumn - 1, totalRow, {
      value: `${table.totalLabel} (${table.unit})`,
      style: { ...totalStyle, align: 'left', numFmt: undefined },
    })
    setCell(sheet, totalColumn, totalRow, {
      formula: `ROUND(SUM(${col}${first + 1}:${col}${last}),2)`,
      value: table.total,
      style: totalStyle,
    })
    totalCell[table.key] = `${col}${totalRow}`
    extraCell[table.key] = []

    let extraRow = totalRow + 1

    table.extra.forEach((extra, index) => {
      mergeCells(sheet, 1, extraRow, totalColumn - 1, extraRow, {
        value: `${extra.label} (${extra.unit})`,
        style: { ...totalStyle, align: 'left', numFmt: undefined },
      })
      setCell(sheet, totalColumn, extraRow, {
        formula: extraFormulas[index]?.(`${col}${totalRow}`),
        value: extra.value,
        style: totalStyle,
      })
      extraCell[table.key].push(`${col}${extraRow}`)
      extraRow += 1
    })

    at = extraRow + 1
  }

  const prevLen = (r: number) => `ROUND(A${r}-A${r - 1},2)`
  const avg = (c: string) => (r: number, first: number) =>
    r === first ? null : `ROUND((${c}${r - 1}+${c}${r})/2,2)`
  const sectionQty = (avgCol: string, lenCol: string) => (r: number, first: number) =>
    r === first ? null : `ROUND(${avgCol}${r}*${lenCol}${r},2)`
  const lengthCol = (r: number, first: number) => (r === first ? null : prevLen(r))
  const slopes = `(${ref.us}+${ref.ds})`

  const stripping = tableOf('stripping')

  if (stripping) {
    writeTable(
      stripping,
      (cell, i) => heightOf(cell, i),
      [
        (r) => `ROUND(${ref.top}+B${r}*${slopes},2)`,
        avg('C'),
        lengthCol,
        (r, first) => (r === first ? null : `ROUND(D${r}*E${r},2)`),
      ],
      6,
      [(total) => `ROUND(${total}*${ref.strippingDepth},2)`]
    )
  }

  const trench = tableOf('trench')

  if (trench) {
    writeTable(
      trench,
      (cell, i) => heightOf(cell, i),
      [
        (r) => `ROUND(B${r}*${ref.trenchPct}/100,2)`,
        (r) => `ROUND(((${ref.trenchBottom}+${ref.trenchTop})/2)*C${r},2)`,
        avg('D'),
        lengthCol,
        sectionQty('E', 'F'),
      ],
      7
    )
  }

  const coreTable = tableOf('core')

  if (coreTable) {
    writeTable(
      coreTable,
      (cell, i) => `MAX(ROUND(${coreLevelRef}-${rl(cell, i)},2),0)`,
      [
        (r) => `ROUND(${ref.coreTopWidth}+B${r}*(${ref.coreUs}+${ref.coreDs}),2)`,
        (r) => `ROUND(B${r}*((C${r}+${ref.coreTopWidth})/2),2)`,
        avg('D'),
        lengthCol,
        sectionQty('E', 'F'),
      ],
      7
    )
  }

  const emb = tableOf('embankment')

  if (emb) {
    writeTable(
      emb,
      (cell, i) => heightOf(cell, i),
      [
        (r) => `ROUND(${ref.top}+B${r}*${slopes},2)`,
        (r) => `ROUND(((${ref.top}+C${r})/2)*B${r},2)`,
        avg('D'),
        lengthCol,
        sectionQty('E', 'F'),
      ],
      7
    )
  }

  const toeTable = tableOf('rocktoe')

  if (toeTable) {
    writeTable(
      toeTable,
      (cell, i) => heightOf(cell, i),
      [
        (r) =>
          `IF(${ref.ds}>0,ROUND(((B${r}*B${r})/32)*((1+${ref.ds}*${ref.ds})/${ref.ds}),2),0)`,
        avg('C'),
        lengthCol,
        sectionQty('D', 'E'),
      ],
      6
    )
  }

  const pitchTable = tableOf('pitching')

  if (pitchTable) {
    writeTable(
      pitchTable,
      (cell, i) => `MAX(ROUND(${pitchLevelRef}-${rl(cell, i)},2),0)`,
      [
        (r) => `ROUND(SQRT(B${r}*B${r}+(B${r}*${ref.us})^2),2)`,
        avg('C'),
        lengthCol,
        (r, first) => (r === first ? null : `ROUND(D${r}*E${r},2)`),
      ],
      6,
      [(total) => `ROUND(${total}*${ref.pitchThickness},2)`]
    )
  }

  const grassTable = tableOf('grass')

  if (grassTable) {
    writeTable(
      grassTable,
      (cell, i) => heightOf(cell, i),
      [
        (r) => `ROUND(SQRT(B${r}*B${r}+(B${r}*${ref.ds})^2),2)`,
        avg('C'),
        lengthCol,
        (r, first) => (r === first ? null : `ROUND(D${r}*E${r},2)`),
      ],
      6,
      [
        () => `ROUND(${ref.top}*${ref.damLength},2)`,
        // total grass = slope area + top area (the previous extra line)
        () => '',
      ]
    )
  }

  // The last grass line adds the two areas (written after the table).
  if (grassTable) {
    const slope = totalCell.grass
    const top = extraCell.grass[0]
    const all = extraCell.grass[1]
    const cell = sheet.cells.get(all)

    if (cell) cell.formula = `ROUND(${slope}+${top},2)`
  }

  // ---- Summary rows ----
  const H = (key: string) => `H${summaryRow[key]}`
  const pct = (key: string, value: number): QtyFormula => ({
    c: ref[key],
    cv: value,
    cStyle: pctStyle,
  })
  const share = (key: string, base: string, refKey: string, value: number): QtyFormula => ({
    ...pct(refKey, value),
    h: `ROUND(${H(base)}*C${summaryRow[key]}/100,2)`,
  })

  const formulas: Record<string, QtyFormula> = {
    jungle: {
      cConst: 1,
      e: `ROUND(${ref.damLength}+10,2)`,
      h: `ROUND(E${summaryRow.jungle}*F${summaryRow.jungle},2)`,
    },
    stripping: {
      cConst: 1,
      e: stripping ? totalCell.stripping : undefined,
      g: ref.strippingDepth,
      h: stripping ? extraCell.stripping[0] : undefined,
    },
    trench: { h: trench ? totalCell.trench : undefined },
    'trench-soft': share('trench-soft', 'trench', 'trenchSoft', num(inputs.trenchSoftPct)),
    'trench-hard': share('trench-hard', 'trench', 'trenchHard', num(inputs.trenchHardPct)),
    'trench-murrum': share('trench-murrum', 'trench', 'trenchMurrum', num(inputs.trenchMurrumPct)),
    'trench-rock': share('trench-rock', 'trench', 'trenchRock', rest(inputs.trenchSoftPct, inputs.trenchHardPct, inputs.trenchMurrumPct)),
    puddle: { h: H('trench') },
    'puddle-clay': share('puddle-clay', 'puddle', 'clayPct', num(inputs.clayPct)),
    'puddle-clay-lead': { c: ref.clayKm, cv: num(inputs.clayKm), cStyle: kmStyle, h: H('puddle-clay') },
    'puddle-water': {
      c: ref.puddleWater,
      cv: num(inputs.puddleWater),
      h: `ROUND(${H('puddle')}*C${summaryRow['puddle-water']},2)`,
    },
    core: { h: coreTable ? totalCell.core : undefined },
    'core-clay': share('core-clay', 'core', 'clayPct', num(inputs.clayPct)),
    'core-clay-lead': { c: ref.clayKm, cv: num(inputs.clayKm), cStyle: kmStyle, h: H('core-clay') },
    'core-water': {
      c: ref.puddleWater,
      cv: num(inputs.puddleWater),
      h: `ROUND(${H('core')}*C${summaryRow['core-water']},2)`,
    },
    'emb-total': { h: emb ? totalCell.embankment : undefined },
    'emb-less': {
      h: `ROUND(${core ? H('core') : '0'}+${toe ? H('rocktoe') : '0'},2)`,
    },
    'emb-net': {
      h: `ROUND(${H('emb-total')}-${summaryRow['emb-less'] ? H('emb-less') : '0'},2)`,
    },
    'emb-soft': share('emb-soft', 'emb-net', 'embSoft', num(inputs.embSoftPct)),
    'emb-hard': share('emb-hard', 'emb-net', 'embHard', num(inputs.embHardPct)),
    'emb-murrum': share('emb-murrum', 'emb-net', 'embMurrum', num(inputs.embMurrumPct)),
    'emb-rock': share('emb-rock', 'emb-net', 'embRock', rest(inputs.embSoftPct, inputs.embHardPct, inputs.embMurrumPct)),
    'emb-lead': share('emb-lead', 'emb-net', 'leadPct', num(inputs.leadPct)),
    'emb-lead-km': { c: ref.leadKm, cv: num(inputs.leadKm), cStyle: kmStyle, h: H('emb-lead') },
    'emb-water': {
      c: ref.water,
      cv: result.design.waterFactor,
      h: `ROUND(${H('emb-net')}*C${summaryRow['emb-water']},2)`,
    },
    lift1: share('lift1', 'emb-net', 'lift1', num(inputs.lift1Pct)),
    lift2: share('lift2', 'emb-net', 'lift2', num(inputs.lift2Pct)),
    lift3: share('lift3', 'emb-net', 'lift3', num(inputs.lift3Pct)),
    lift4: share('lift4', 'emb-net', 'lift4', num(inputs.lift4Pct)),
    pitching: {
      cConst: 1,
      e: pitchTable ? totalCell.pitching : undefined,
      g: pitch ? ref.pitchThickness : undefined,
      h: pitchTable ? extraCell.pitching[0] : undefined,
    },
    'stone-transport': pitch
      ? share('stone-transport', 'pitching', 'stonePct', num(inputs.stonePct))
      : {},
    'stone-lead': pitch
      ? { c: ref.stoneKm, cv: num(inputs.stoneKm), cStyle: kmStyle, h: H('stone-transport') }
      : {},
    grass: { h: grassTable ? extraCell.grass[1] : undefined },
    seed: { h: grass ? ref.seed : undefined },
    exit: {
      cConst: 1,
      e: ref.exitLength,
      f: ref.weir,
      g: ref.exitDepth,
      h: `ROUND(ROUND(E${summaryRow.exit}*F${summaryRow.exit},2)*G${summaryRow.exit},2)`,
    },
    'exit-soft': share('exit-soft', 'exit', 'exitSoft', num(inputs.exitSoftPct)),
    'exit-hard': share('exit-hard', 'exit', 'exitHard', num(inputs.exitHardPct)),
    'exit-murrum': share('exit-murrum', 'exit', 'exitMurrum', num(inputs.exitMurrumPct)),
    'exit-rock': share('exit-rock', 'exit', 'exitRock', rest(inputs.exitSoftPct, inputs.exitHardPct, inputs.exitMurrumPct)),
    rocktoe: { h: toeTable ? totalCell.rocktoe : undefined },
  }

  // The maximum base width of the dam is the largest base width of the
  // embankment table (column C).
  if (emb && totalCell.embankment) {
    const totalRowNumber = Number(totalCell.embankment.replace(/\D/g, ''))
    const firstRow = totalRowNumber - emb.rows.length

    formulas.jungle.f = `ROUND(MAX(C${firstRow}:C${totalRowNumber - 1})+10,2)`
  }

  result.rows.forEach((item) => {
    const row = summaryRow[item.key]
    const f = formulas[item.key] ?? {}

    if (item.kind === 'heading') {
      setCell(sheet, 1, row, { value: item.sr, style: { ...sectionStyle, align: 'center' } })
      mergeCells(sheet, 2, row, 8, row, { value: item.item, style: sectionStyle })

      return
    }

    const total = item.kind === 'total'
    const numeric: Style = total ? totalStyle : numberStyle
    const text: Style = total ? { ...totalStyle, align: 'left' } : textStyle

    setCell(sheet, 1, row, { value: item.sr, style: total ? { ...totalStyle, align: 'center' } : centerStyle })
    setCell(sheet, 2, row, { value: item.item, style: text })

    if (f.cConst !== undefined) {
      setCell(sheet, 3, row, { value: f.cConst, style: { ...numberStyle, numFmt: 'General' } })
    } else if (f.c) {
      setCell(sheet, 3, row, { formula: f.c, value: f.cv, style: f.cStyle ?? { ...numberStyle, numFmt: 'General' } })
    } else {
      setCell(sheet, 3, row, { style: numeric })
    }

    setCell(sheet, 4, row, { value: item.unit ?? '', style: text })

    const calc = (column: number, fx: string | undefined, value: number | undefined) =>
      setCell(sheet, column, row, {
        formula: fx,
        value: fx === undefined ? undefined : value,
        style: numeric,
      })

    calc(5, f.e, item.length)
    calc(6, f.f, item.width)
    calc(7, f.g, item.height)
    calc(8, f.h, item.quantity)
  })

  // ================= Abstract =================
  const abstract = buildEarthenDamAbstract(
    q,
    { core, pitch, grass, rockToe: toe },
    data.tasks,
    { clay: inputs.clayTaskId, lead: inputs.leadTaskId, stone: inputs.stoneTaskId },
    data.sorCode
  )

  const source: Record<string, string> = {
    jungle: 'jungle',
    stripping: 'stripping',
    'trench-soft': 'trench-soft',
    'trench-hard': 'trench-hard',
    'trench-murrum': 'trench-murrum',
    'trench-rock': 'trench-rock',
    puddle: 'puddle',
    'puddle-clay': 'puddle-clay-lead',
    'puddle-water': 'puddle-water',
    core: 'core',
    'core-clay': 'core-clay-lead',
    'core-water': 'core-water',
    'emb-soft': 'emb-soft',
    'emb-hard': 'emb-hard',
    'emb-murrum': 'emb-murrum',
    'emb-rock': 'emb-rock',
    'emb-lead': 'emb-lead-km',
    'emb-water': 'emb-water',
    lift1: 'lift1',
    lift2: 'lift2',
    lift3: 'lift3',
    lift4: 'lift4',
    pitching: 'pitching',
    'stone-transport': 'stone-lead',
    seed: 'seed',
    'exit-soft': 'exit-soft',
    'exit-hard': 'exit-hard',
    'exit-murrum': 'exit-murrum',
    'exit-rock': 'exit-rock',
    rocktoe: 'rocktoe',
  }
  const headingSource: Record<string, string> = {
    'h-trench': 'trench',
    'h-puddle': 'puddle',
    'h-core': 'core',
    'h-emb': 'emb-net',
    'h-pitch': 'pitching',
    'h-grass': 'grass',
    'h-exit': 'exit',
    'h-toe': 'rocktoe',
  }

  const ab = newSheet('Abstract')

  ;[7, 14, 62, 14, 13, 13, 18].forEach((width, index) =>
    ab.colWidths.set(index + 1, width)
  )
  addHeading(ab, 7, 'Abstract', data)

  if (data.sorCode) {
    mergeCells(ab, 1, 5, 7, 5, {
      value: `SOR: ${data.sorCode} (applied ${data.sorAppliedDate})`,
      style: { bold: true, align: 'center' },
    })
  }

  ;['Sr. No.', 'SOR task no.', 'Item', 'Unit', 'Quantity', 'Rate (₹)', 'Total Cost (₹)'].forEach(
    (head, index) => setCell(ab, index + 1, 6, { value: head, style: headerStyle })
  )
  ab.rowHeights.set(6, 32)

  const moneyStyle: Style = { ...numberStyle, numFmt: MONEY }
  const rateStyle: Style = { ...moneyStyle, fill: INPUT_YELLOW }
  let row = 7
  const first = row
  let costOfWork = 0

  abstract.rows.forEach((item) => {
    if (item.kind === 'heading') {
      setCell(ab, 1, row, { value: item.sr, style: { ...sectionStyle, align: 'center' } })
      setCell(ab, 2, row, { style: sectionStyle })
      setCell(ab, 3, row, { value: item.item, style: { ...sectionStyle, wrap: true } })
      setCell(ab, 4, row, { value: item.unit, style: sectionStyle })

      const src = headingSource[item.key]

      setCell(ab, 5, row, {
        formula: src ? `${QUANTITY}!H${summaryRow[src]}` : undefined,
        value: src && item.quantity !== null ? item.quantity : undefined,
        style: { ...sectionStyle, align: 'right', numFmt: '#,##0.00' },
      })
      setCell(ab, 6, row, { style: sectionStyle })
      setCell(ab, 7, row, { style: sectionStyle })
      row += 1

      return
    }

    const cost = item.cost ?? 0

    costOfWork += cost
    setCell(ab, 1, row, { value: item.sr, style: centerStyle })
    setCell(ab, 2, row, { value: item.taskNumber, style: textStyle })
    setCell(ab, 3, row, { value: item.item, style: textStyle })
    setCell(ab, 4, row, { value: item.unit, style: textStyle })
    setCell(ab, 5, row, {
      formula: `${QUANTITY}!H${summaryRow[source[item.key]]}`,
      value: item.quantity ?? 0,
      style: numberStyle,
    })
    setCell(ab, 6, row, { value: item.rate ?? '', style: rateStyle })
    setCell(ab, 7, row, { formula: `ROUND(E${row}*F${row},2)`, value: cost, style: moneyStyle })
    row += 1
  })

  const last = row - 1
  const totals = abstract.totals
  const one = Math.round(costOfWork * 100) / 100
  const summary = (
    at2: number,
    label: string,
    fx: string,
    value: number,
    style: Style,
    format: string
  ) => {
    mergeCells(ab, 1, at2, 6, at2, {
      value: label,
      style: { ...style, align: 'left', numFmt: undefined },
    })
    setCell(ab, 7, at2, { formula: fx, value, style: { ...style, numFmt: format } })
  }
  const plain: Style = { border: true, align: 'right' }

  summary(row, 'Total Cost of Earthen Dam', `ROUND(SUM(G${first}:G${last}),2)`, totals?.costOfWork ?? one, totalStyle, MONEY)
  summary(row + 1, 'Add @3% for Work site facility', `ROUND(G${row}*0.03,2)`, totals?.workSiteFacility ?? 0, plain, MONEY)
  summary(row + 2, 'Sub Total', `ROUND(G${row}+G${row + 1},2)`, totals?.subTotal ?? 0, totalStyle, MONEY)
  summary(row + 3, 'Add @2% for Supervision cost', `ROUND(G${row + 2}*0.02,2)`, totals?.supervision ?? 0, plain, MONEY)
  summary(row + 4, 'Cement exit cost', `N(${ref.exitCost})`, totals?.exitCost ?? num(inputs.exitCost), plain, MONEY)
  summary(
    row + 5,
    'Grand Total Cost',
    `ROUND(G${row + 2}+G${row + 3}+G${row + 4},0)`,
    totals?.grandTotal ?? 0,
    { ...totalStyle, fill: 'CFE3D6', size: 12 },
    '[>=10000000]"₹ "##\\,##\\,##\\,##0;[>=100000]"₹ "##\\,##\\,##0;"₹ "##,##0'
  )

  const grandCell = `Abstract!G${row + 5}`
  const grand = totals?.grandTotal ?? 0

  // ================= Basic Detail =================
  const show = (key: string, value: string | number) => ({
    formula: `IF(${ref[key]}="","",${ref[key]})`,
    value,
  })
  const dickensReady = inputs.catchmentHa.trim() !== '' && inputs.dickensC.trim() !== ''
  const weirReady = dickensReady && inputs.flowDepth.trim() !== ''
  const bookOk = result.missing.every((m) => !m.startsWith('Level book') && !m.startsWith('Bench mark'))
  const levelsReady = bookOk && inputs.freeboard.trim() !== ''
  const frlReady = levelsReady && inputs.flowDepth.trim() !== ''
  const bookReady = stations.length >= 2 && bookOk
  const damReady = bookReady && levelsReady
  const ok = (ready: boolean, value: number) => (ready ? value : '')

  const basic = buildBasicDetailSheet(
    [
      ...basicDetailStart(data, ref, { cell: grandCell, value: grand }, RUPEE),
      { label: 'Catchment area in ha', ...show('catchment', typed(inputs.catchmentHa)) },
      { label: "Dicken's coefficient (C)", ...show('dickens', typed(inputs.dickensC)) },
      { label: "Peak discharge (Dicken's formula, Q = C x A^3/4) in cumec", formula: ref.peak, value: ok(dickensReady, result.hydraulic.peakDischarge) },
      { label: 'TBL (top bund level, RL of the first point) in (meter)', formula: ref.tbl, value: ok(bookOk, result.levels.tbl) },
      { label: 'Freeboard in (meter)', ...show('freeboard', typed(inputs.freeboard)) },
      { label: 'MFL = TBL - Freeboard in (meter)', formula: ref.mfl, value: ok(levelsReady, result.levels.mfl) },
      { label: 'Depth of flow over weir (h) in (meter)', ...show('flowDepth', typed(inputs.flowDepth)) },
      { label: 'FRL = MFL - Depth of flow in (meter)', formula: ref.frl, value: ok(frlReady, result.levels.frl) },
      { label: 'Settlement allowance (information only) in %', ...show('settlement', typed(inputs.settlementPct)) },
      { label: 'Length of dam in (meter)', formula: ref.damLength, value: ok(bookReady, result.design.damLength) },
      { label: 'Height of dam (maximum) in (meter)', formula: ref.maxH, value: ok(damReady, result.design.maxHeight) },
      { label: 'Top width of dam, designed (0.4 x H + 1) in (meter)', formula: ref.topDesigned, value: ok(damReady, result.design.topWidthDesigned) },
      { label: 'Top width of dam, adopted in (meter)', ...show('topAdopted', typed(inputs.topWidthAdopted)) },
      { label: 'Top width of dam, used in the estimate in (meter)', formula: ref.top, value: ok(damReady, result.design.topWidth) },
      { label: 'Upstream slope 1 :', ...show('us', typed(inputs.usSlope)) },
      { label: 'Downstream slope 1 :', ...show('ds', typed(inputs.dsSlope)) },
      { label: 'Depth of puddle trench in % of height of dam', formula: ref.trenchPct, value: result.design.trenchDepthPct },
      { label: 'Core wall provided', formula: ref.coreYes, value: yesNo(core) },
      ...(core ? [{ label: 'Core wall height up to', formula: ref.coreTopName, value: result.design.coreLevelName }] : []),
      { label: 'Stone pitching provided', formula: ref.pitchYes, value: yesNo(pitch) },
      ...(pitch ? [{ label: 'Stone pitching height up to', formula: ref.pitchTopName, value: result.design.pitchLevelName }] : []),
      { label: 'Grass turfing provided', formula: ref.grassYes, value: yesNo(grass) },
      { label: 'Rock toe provided', formula: ref.toeYes, value: yesNo(toe) },
      { label: 'Width of exit weir, designed: W = Q / (1.84 x h^3/2) in (meter)', formula: ref.weirDesigned, value: ok(weirReady, result.hydraulic.weirWidthDesigned) },
      { label: 'Width of exit weir, adopted in (meter)', ...show('weirAdopted', typed(inputs.exitWidthAdopted)) },
      { label: 'Width of exit weir, used in the estimate in (meter)', formula: ref.weir, value: ok(weirReady, result.hydraulic.weirWidth) },
      { label: 'Length of exit weir in (meter)', ...show('exitLength', typed(inputs.exitLength)) },
      { label: 'Average depth of exit weir in (meter)', ...show('exitDepth', typed(inputs.exitDepth)) },
      { label: 'Transportation distance of clay in KM', ...show('clayKm', typed(inputs.clayKm)) },
      { label: 'Extra lead of embankment in KM', ...show('leadKm', typed(inputs.leadKm)) },
      ...(pitch ? [{ label: 'Transportation distance of stone in KM', ...show('stoneKm', typed(inputs.stoneKm)) }] : []),
      ...(grass ? [{ label: 'Quantity of grass seed in Kg', ...show('seed', typed(inputs.seedKg)) }] : []),
      ...basicDetailEnd(inputs, ref),
    ],
    data
  )

  return buildWorkbook([
    inputSheet,
    basic,
    sheet,
    ab,
    buildDrawingSheet(data),
    buildParticipantSheet(data),
  ])
}

