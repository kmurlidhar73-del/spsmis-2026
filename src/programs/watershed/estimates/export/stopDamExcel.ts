import { round2 } from '../components/rounding'
import { buildWorkbook } from './xlsxWriter'
import { buildDrawingSheet, buildParticipantSheet, RUPEE } from './excelCommon'
import type { ExportData } from './excelCommon'
import {
  basicDetailEnd,
  basicDetailStart,
  buildAbstractSheet,
  buildBasicDetailSheet,
  buildInputSheet,
  buildQuantitySheet,
  typed,
  workDetailLines,
} from './excelParts'
import type { AbstractLine, InputLine, InputSection, QtyFormula } from './excelParts'
import { calculateStopDam } from '../activities/stop-dam/stopDamCalc'
import { buildStopDamAbstract } from '../activities/stop-dam/stopDamAbstract'
import type { StopDamInputs } from '../activities/stop-dam/stopDamInputs'

// Excel download of the Stop Dam estimate.
// Sheets: Input Sheet, Basic Detail, Quantity Sheet, Abstract, Drawing,
// Participant List. (The Design is in the PDF only.) The Input Sheet holds
// what the staff typed (yellow cells). In the Quantity Sheet every quantity
// is Nos x length x width x height (or the sum of its rows) and in the
// Abstract every cost is quantity x rate, with live formulas; the lengths,
// widths and heights come from the app's design and are shown as numbers.

const QUANTITY = "'Quantity Sheet'"

export async function buildStopDamExcel(
  inputs: StopDamInputs,
  data: ExportData
): Promise<Uint8Array> {
  const result = calculateStopDam(inputs)
  const d = result.design

  const n = (key: keyof StopDamInputs, label: string, unit: string): InputLine => ({
    key: String(key),
    label,
    unit,
    kind: 'number',
    value: typed(String(inputs[key])),
  })
  const task = (id: string) => data.tasks.find((item) => item.id === id)
  const taskLine = (key: string, label: string, id: string): InputLine => {
    const found = task(id)

    return {
      key,
      label,
      unit: '',
      kind: 'text',
      value: found ? `${found.taskNumber} ${found.description}`.slice(0, 120) : '',
    }
  }
  const calc = (key: string, label: string, unit: string, value: number): InputLine => ({
    key,
    label,
    unit,
    kind: 'formula',
    value,
  })

  const levelLines: InputLine[] = [
    n('bmBs', 'Bench mark (BM): back sight (BS)', 'm'),
    n('bmRl', 'Bench mark (BM): RL', 'm'),
  ]

  inputs.levelRows.forEach((row, index) => {
    const name = index === 0 ? 'TBL point' : `Point ${index}`

    levelLines.push(
      { key: `ch${index}`, label: `${name}: chainage`, unit: 'm', kind: 'number', value: typed(row.chainage) },
      { key: `bs${index}`, label: `${name}: BS`, unit: 'm', kind: 'number', value: typed(row.bs) },
      { key: `is${index}`, label: `${name}: IS`, unit: 'm', kind: 'number', value: typed(row.is) },
      { key: `fs${index}`, label: `${name}: FS`, unit: 'm', kind: 'number', value: typed(row.fs) }
    )
  })

  const sections: InputSection[] = [
    workDetailLines(inputs, data),
    {
      title: 'B. Hydraulic design data',
      lines: [
        n('catchmentHa', 'Catchment area', 'ha'),
        n('dickensC', 'Coefficient (C)', ''),
        n('nalaSlopePct', 'Slope of nala', '%'),
        n('submergenceHa', 'Area of submergence', 'ha'),
        n('commandHa', 'Command area', 'ha'),
        n('wells', 'Number of wells in the command', ''),
        n('tubewells', 'Number of tubewells in the command', ''),
        { key: 'google', label: 'Google location link', unit: '', kind: 'text', value: inputs.googleLink },
        n('gravityRrm', 'Specific gravity of the wall (1 = RRM 2.54, 0 = PCC 2.24)', ''),
        n('kValue', 'K (hydraulic gradient constant)', ''),
        calc('peak', 'Peak discharge (Q)', 'cumec', d.peakDischarge),
        calc('hDepth', 'Depth of flow over the wall (h)', 'm', d.hydraulicDepth),
      ],
    },
    { title: 'C. Level book', lines: levelLines },
    {
      title: 'D. Site clearance',
      lines: [n('clearLength', 'Length', 'm'), n('clearWidth', 'Width', 'm')],
    },
    {
      title: 'E. Head wall',
      lines: [
        n('headLength', 'Length of head wall', 'm'),
        n('damHeight', 'Height of dam wall (H)', 'm'),
        n('topWidthAdopted', 'Top width, adopted', 'm'),
        n('bottomWidthAdopted', 'Bottom width, adopted', 'm'),
        n('foundationDepthAdopted', 'Depth of foundation, adopted', 'm'),
        calc('topUsed', 'Top width used', 'm', result.topWidth),
        calc('bottomUsed', 'Bottom width used', 'm', result.bottomWidth),
        calc('foundUsed', 'Depth of foundation used', 'm', result.foundationDepth),
      ],
    },
    {
      title: 'F. Aprons and baffle wall',
      lines: [
        n('usApronLengthAdopted', 'U/S apron length, adopted', 'm'),
        n('usApronThicknessAdopted', 'U/S apron thickness, adopted', 'm'),
        n('usApronWidth', 'U/S apron width', 'm'),
        n('dsApronLengthAdopted', 'D/S apron length, adopted', 'm'),
        n('dsApronThicknessAdopted', 'D/S apron thickness, adopted', 'm'),
        n('dsApronWidthAdopted', 'D/S apron average width, adopted', 'm'),
        calc('dsWidthUsed', 'D/S apron average width used', 'm', result.dsApronWidth),
        n('baffleHeight', 'Baffle wall height', 'm'),
        n('baffleThickness', 'Baffle wall thickness', 'm'),
        n('baffleLengthAdopted', 'Baffle wall length, adopted', 'm'),
        calc('baffleUsed', 'Baffle wall length used', 'm', result.baffleLength),
        n('baffleDepth', 'Baffle wall depth of foundation', 'm'),
      ],
    },
    {
      title: 'G. Wing wall and key wall',
      lines: [
        n('wingAngle', 'Wing wall angle', 'degree'),
        n('wingExtension', 'Wing wall extension', 'm'),
        n('wingDsLengthAdopted', 'Wing wall D/S length, adopted', 'm'),
        n('wingUsLengthAdopted', 'Wing wall U/S length, adopted', 'm'),
        n('wingHeightAdopted', 'Wing wall height at the bank, adopted', 'm'),
        n('wingDsEndHeight', 'Wing wall height at D/S end', 'm'),
        n('wingUsEndHeight', 'Wing wall height at U/S end', 'm'),
        n('wingTopWidth', 'Wing wall top width', 'm'),
        n('wingBottomWidth', 'Wing wall bottom width', 'm'),
        n('wingDepth', 'Wing wall depth of foundation', 'm'),
        n('keyLengthLeft', 'Key wall length (left)', 'm'),
        n('keyLengthRight', 'Key wall length (right)', 'm'),
        n('keyTopWidth', 'Key wall top width', 'm'),
        n('keyBottomWidth', 'Key wall bottom width', 'm'),
        n('keyHeight', 'Key wall height above ground level', 'm'),
        n('keyDepth', 'Key wall depth of foundation', 'm'),
      ],
    },
    {
      title: 'H. Working space and nala treatment',
      lines: [
        n('workHead', 'Working space: head wall', 'm'),
        n('workKey', 'Working space: key wall', 'm'),
        n('workWing', 'Working space: wing wall', 'm'),
        n('workBaffle', 'Working space: baffle wall', 'm'),
        n('nalaLeftLength', 'Nala treatment left: length', 'm'),
        n('nalaLeftWidth', 'Nala treatment left: width', 'm'),
        n('nalaLeftDepth', 'Nala treatment left: depth', 'm'),
        n('nalaRightLength', 'Nala treatment right: length', 'm'),
        n('nalaRightWidth', 'Nala treatment right: width', 'm'),
        n('nalaRightDepth', 'Nala treatment right: depth', 'm'),
      ],
    },
    {
      title: 'I. Gates and piers',
      lines: [
        n('gateHeight', 'Height of the gate opening', 'm'),
        n('gateWidth', 'Width of the gate opening', 'm'),
        n('gateCount', 'Number of gate openings', ''),
        n('shutterCount', 'Number of shutters', ''),
        n('shutterAngles', 'Number of angles in a shutter', ''),
        n('middlePiersAdopted', 'Number of middle piers, adopted', ''),
        n('middlePierLength', 'Length of each middle pier', 'm'),
        n('leftEndPier', 'Length of left end pier', 'm'),
        n('rightEndPierAdopted', 'Length of right end pier, adopted', 'm'),
        calc('rightUsed', 'Length of right end pier used', 'm', result.rightEndPier),
      ],
    },
    {
      title: 'J. Excavation, materials and plastering (%)',
      lines: [
        n('labourPct', 'Excavation by labour', '%'),
        n('softPct', 'Loose or soft soil', '%'),
        n('hardPct', 'Dense or hard soil', '%'),
        n('murrumPct', 'Hard moorum', '%'),
        n('rockPct', 'Disintegrated or soft rock', '%'),
        n('glPcc136', 'Up to ground level: PCC 1:3:6', '%'),
        n('glPcc124', 'Up to ground level: PCC 1:2:4', '%'),
        n('glRrm14', 'Up to ground level: RRM 1:4', '%'),
        n('glRrm15', 'Up to ground level: RRM 1:5', '%'),
        n('suPcc136', 'Super structure: PCC 1:3:6', '%'),
        n('suPcc124', 'Super structure: PCC 1:2:4', '%'),
        n('suRrm14', 'Super structure: RRM 1:4', '%'),
        n('suRrm15', 'Super structure: RRM 1:5', '%'),
        n('plaster14', 'Plastering 1:4', '%'),
        n('plaster15', 'Plastering 1:5', '%'),
        n('pointing', 'Raised and cut pointing', '%'),
      ],
    },
    {
      title: 'K. Transportation',
      lines: [
        n('agg40Km', '40 mm aggregate: lead', 'km'),
        n('agg40Pct', '40 mm aggregate: required', '%'),
        taskLine('agg40Task', '40 mm aggregate: task', inputs.agg40TaskId),
        n('agg20Km', '20 mm aggregate: lead', 'km'),
        n('agg20Pct', '20 mm aggregate: required', '%'),
        taskLine('agg20Task', '20 mm aggregate: task', inputs.agg20TaskId),
        n('sandKm', 'Coarse sand: lead', 'km'),
        n('sandPct', 'Coarse sand: required', '%'),
        taskLine('sandTask', 'Coarse sand: task', inputs.sandTaskId),
        n('cementKm', 'Cement: lead', 'km'),
        n('cementPct', 'Cement: required', '%'),
        taskLine('cementTask', 'Cement: task', inputs.cementTaskId),
        n('excKm', 'Excavated material: lead', 'km'),
        n('excPct', 'Excavated material: required', '%'),
        taskLine('excTask', 'Excavated material: task', inputs.excTaskId),
        n('waterCum', 'Water (Actual_Water rate)', 'cum'),
      ],
    },
  ]

  const { sheet: inputSheet, ref } = buildInputSheet(sections, data)

  // ================= Quantity Sheet =================
  const rows = result.rows
  const formulaFor = (rowOf: (key: string) => number): Record<string, QtyFormula> => {
    const out: Record<string, QtyFormula> = {}
    const lit = (value: number | undefined) => String(value ?? 0)
    const sumOf = (keys: string[]) =>
      keys.length === 0
        ? '0'
        : `ROUND(${keys.map((key) => `H${rowOf(key)}`).join('+')},2)`

    // Which rows add up into which total row.
    const totals: Record<string, string[]> = {
      't-exc': rows.filter((r) => r.key.startsWith('exc-')).map((r) => r.key),
      't-pcc148': rows.filter((r) => r.key.startsWith('pcc-')).map((r) => r.key),
      't-gl': rows.filter((r) => r.key.startsWith('gl-')).map((r) => r.key),
      't-super-gross': rows
        .filter((r) => r.key.startsWith('su-') && r.key !== 'su-gate')
        .map((r) => r.key),
      't-shutter': rows.filter((r) => r.key.startsWith('sh-')).map((r) => r.key),
    }

    for (const row of rows) {
      if (row.kind === 'heading') continue

      if (row.kind === 'total') {
        if (totals[row.key]) {
          out[row.key] = { h: sumOf(totals[row.key]) }
        } else if (row.key === 't-super') {
          out[row.key] = { h: `ROUND(H${rowOf('t-super-gross')}-H${rowOf('su-gate')},2)` }
        } else if (row.key === 't-plaster') {
          out[row.key] = { h: `H${rowOf('t-shutter')}` }
        } else if (row.key === 't-backfill') {
          out[row.key] = {
            h: `ROUND(H${rowOf('t-exc')}-H${rowOf('exc-nalal')}-H${rowOf('exc-nalar')}-(H${rowOf('t-pcc148')}+H${rowOf('t-gl')}),2)`,
          }
        } else {
          out[row.key] = { h: lit(row.quantity) }
        }

        continue
      }

      if (row.key === 'jungle') {
        out[row.key] = {
          cConst: 1,
          e: lit(row.length),
          f: lit(row.width),
          h: `ROUND(E${rowOf(row.key)}*F${rowOf(row.key)},2)`,
        }
      } else if (row.nos !== undefined && row.length !== undefined) {
        const shuttering = row.key.startsWith('sh-')

        out[row.key] = {
          cConst: Number(row.nos),
          e: lit(row.length),
          f: lit(row.width),
          g: lit(row.height),
          h: shuttering
            ? `ROUND(C${rowOf(row.key)}*E${rowOf(row.key)}*G${rowOf(row.key)},2)`
            : `ROUND(C${rowOf(row.key)}*E${rowOf(row.key)}*F${rowOf(row.key)}*G${rowOf(row.key)},2)`,
        }
      } else {
        out[row.key] = { h: lit(row.quantity) }
      }
    }

    return out
  }

  const { sheet: qtySheet, rowOf } = buildQuantitySheet(rows, formulaFor, data)
  const qtyCell = (key: string) => `${QUANTITY}!$H$${rowOf[key]}`

  // ================= Abstract =================
  const abstract = buildStopDamAbstract(result.quantities, inputs, data.tasks, data.sorCode)
  const share = (value: string) => Number(value) / 100 || 0
  const labourPart = (soilPct: string) =>
    `ROUND(ROUND(${qtyCell('t-exc')}*${share(inputs.labourPct)},2)*${share(soilPct)},2)`
  const formulaOf: Record<string, string> = {
    jungle: qtyCell('jungle'),
    'exc-soft': labourPart(inputs.softPct),
    'exc-hard': labourPart(inputs.hardPct),
    'exc-murrum': labourPart(inputs.murrumPct),
    'exc-rock': labourPart(inputs.rockPct),
    pcc148: qtyCell('t-pcc148'),
    'gl-136': `ROUND(${qtyCell('t-gl')}*${share(inputs.glPcc136)},2)`,
    'gl-124': `ROUND(${qtyCell('t-gl')}*${share(inputs.glPcc124)},2)`,
    'gl-rrm14': `ROUND(${qtyCell('t-gl')}*${share(inputs.glRrm14)},2)`,
    'gl-rrm15': `ROUND(${qtyCell('t-gl')}*${share(inputs.glRrm15)},2)`,
    'su-136': `ROUND(${qtyCell('t-super')}*${share(inputs.suPcc136)},2)`,
    'su-136x': `ROUND(${qtyCell('t-super')}*${share(inputs.suPcc136)},2)`,
    'su-124': `ROUND(${qtyCell('t-super')}*${share(inputs.suPcc124)},2)`,
    'su-124x': `ROUND(${qtyCell('t-super')}*${share(inputs.suPcc124)},2)`,
    'su-rrm14': `ROUND(${qtyCell('t-super')}*${share(inputs.suRrm14)},2)`,
    'su-rrm15': `ROUND(${qtyCell('t-super')}*${share(inputs.suRrm15)},2)`,
    shuttering: qtyCell('t-shutter'),
    plaster14: `ROUND(${qtyCell('t-plaster')}*${share(inputs.plaster14)},2)`,
    plaster15: `ROUND(${qtyCell('t-plaster')}*${share(inputs.plaster15)},2)`,
    pointing: `ROUND(${qtyCell('t-plaster')}*${share(inputs.pointing)},2)`,
    backfill: qtyCell('t-backfill'),
  }

  const lines: AbstractLine[] = abstract.rows
    .filter((row) => row.kind === 'item')
    .map((row) => ({
      sr: row.sr,
      taskNumber: row.taskNumber,
      item: row.item,
      unit: row.unit,
      quantity: row.quantity ?? 0,
      rate: row.rate,
      cost: row.cost,
      quantityFormula: formulaOf[row.key] ?? String(row.quantity ?? 0),
    }))

  const { sheet: ab, grandCell, grand } = buildAbstractSheet(lines, 'Total Cost of Stop Dam', data)

  // ================= Basic Detail =================
  const show = (key: string, value: string | number) => ({
    formula: `IF(${ref[key]}="","",${ref[key]})`,
    value,
  })
  const ready = inputs.catchmentHa.trim() !== '' && inputs.dickensC.trim() !== '' && inputs.headLength.trim() !== ''
  const ok = (value: number) => (ready ? value : '')
  const storage =
    inputs.submergenceHa.trim() !== '' && inputs.damHeight.trim() !== ''
      ? round2(Number(inputs.submergenceHa) * 0.4 * Number(inputs.damHeight) * 10000)
      : ''

  const basic = buildBasicDetailSheet(
    [
      ...basicDetailStart(data, ref, { cell: grandCell, value: grand }, RUPEE),
      { label: 'Catchment area in ha', ...show('catchmentHa', typed(inputs.catchmentHa)) },
      { label: 'Coefficient (C)', ...show('dickensC', typed(inputs.dickensC)) },
      { label: 'Slope of nala in %', ...show('nalaSlopePct', typed(inputs.nalaSlopePct)) },
      { label: 'Area of submergence in ha', ...show('submergenceHa', typed(inputs.submergenceHa)) },
      {
        label: 'Storage capacity in cum (submergence area x 0.4 x H x 10000)',
        formula: `IF(OR(${ref.submergenceHa}="",${ref.damHeight}=""),"",ROUND(${ref.submergenceHa}*0.4*${ref.damHeight}*10000,2))`,
        value: storage,
      },
      { label: 'Command area in ha', ...show('commandHa', typed(inputs.commandHa)) },
      { label: 'Number of wells in the command', ...show('wells', typed(inputs.wells)) },
      { label: 'Number of tubewells in the command', ...show('tubewells', typed(inputs.tubewells)) },
      { label: 'Peak discharge (Q) in cumec', formula: ref.peak, value: ok(d.peakDischarge) },
      { label: 'Length of head wall in (meter)', ...show('headLength', typed(inputs.headLength)) },
      { label: 'Height of dam wall (H) in (meter)', ...show('damHeight', typed(inputs.damHeight)) },
      { label: 'Depth of flow over the wall (h) in (meter)', formula: ref.hDepth, value: ok(d.hydraulicDepth) },
      { label: 'Top width of head wall, used in the estimate in (meter)', formula: ref.topUsed, value: ok(result.topWidth) },
      { label: 'Bottom width of head wall, used in the estimate in (meter)', formula: ref.bottomUsed, value: ok(result.bottomWidth) },
      { label: 'Depth of foundation of head wall in (meter)', formula: ref.foundUsed, value: ok(result.foundationDepth) },
      { label: 'Length of baffle wall (toe wall) in (meter)', formula: ref.baffleUsed, value: ok(result.baffleLength) },
      { label: 'Number of gate openings', ...show('gateCount', typed(inputs.gateCount)) },
      { label: 'Right end pier in (meter)', formula: ref.rightUsed, value: ok(result.rightEndPier) },
      ...basicDetailEnd(inputs, ref),
    ],
    data
  )

  return buildWorkbook([
    inputSheet,
    basic,
    qtySheet,
    ab,
    buildDrawingSheet(data),
    buildParticipantSheet(data),
  ])
}
