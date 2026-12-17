import { buildWorkbook } from './xlsxWriter'
import {
  RUPEE,
  buildDrawingSheet,
  buildParticipantSheet,
  numberStyle,
} from './excelCommon'
import type { ExportData } from './excelCommon'
import {
  basicDetailEnd,
  basicDetailStart,
  buildAbstractSheet,
  buildBasicDetailSheet,
  buildInputSheet,
  buildQuantitySheet,
  num,
  pctStyle,
  typed,
  workDetailLines,
} from './excelParts'
import type { AbstractLine, QtyFormula } from './excelParts'
import {
  MESH_WASTAGE,
  SIDE_WALLS,
  WEIR_COEFFICIENT,
  calculateGabion,
} from '../activities/gabion/gabionCalc'
import { buildGabionAbstract } from '../activities/gabion/gabionAbstract'
import type { GabionInputs } from '../activities/gabion/gabionInputs'

// Excel download of the Gabion estimate.
// Sheets: Input Sheet, Basic Detail, Quantity Sheet, Abstract, Drawing,
// Participant List. The Input Sheet holds what staff typed (yellow cells);
// every other number is a live formula, rounded to 2 decimals at each step
// exactly like the screen and the PDF. The Grand Total is a whole rupee.
// The Drawing sheet holds the picture of the Plan and Cross Section.

export async function buildGabionExcel(
  inputs: GabionInputs,
  data: ExportData
): Promise<Uint8Array> {
  const transport = data.tasks.find((item) => item.id === inputs.transportTaskId)
  const labour = num(inputs.labourPct)
  const soft = num(inputs.softPct)
  const hard = num(inputs.hardPct)
  const murrum = num(inputs.murrumPct)
  const rock = num(inputs.rockPct)

  const result = calculateGabion(inputs)

  // ---- Input Sheet ----
  const { sheet: inputSheet, ref } = buildInputSheet(
    [
      workDetailLines(inputs, data),
      {
        title: 'B. Gabion box and structure',
        lines: [
          { key: 'boxLength', label: 'Length of box', unit: 'm', kind: 'number', value: typed(inputs.boxLength) },
          { key: 'boxWidth', label: 'Width of box', unit: 'm', kind: 'number', value: typed(inputs.boxWidth) },
          { key: 'boxHeight', label: 'Height of box', unit: 'm', kind: 'number', value: typed(inputs.boxHeight) },
          { key: 'meshWidth', label: 'Width of GI wire mesh', unit: 'm', kind: 'number', value: typed(inputs.meshWidth) },
          { key: 'meshGauge', label: 'Gauge of GI wire mesh (information only)', unit: '', kind: 'number', value: typed(inputs.meshGauge) },
          { key: 'depth', label: 'Depth of foundation', unit: 'm', kind: 'number', value: typed(inputs.foundationDepth) },
          { key: 'headLength', label: 'Length of Head Wall', unit: 'm', kind: 'number', value: typed(inputs.headLength) },
          { key: 'steps', label: 'Number of steps in Head Wall', unit: '', kind: 'number', value: typed(inputs.headSteps) },
          { key: 'sideLength', label: 'Length of Side Wall (both side walls)', unit: 'm', kind: 'number', value: typed(inputs.sideLength) },
          { key: 'keyLeft', label: 'Length of Left Key Wall', unit: 'm', kind: 'number', value: typed(inputs.keyLengthLeft) },
          { key: 'keyRight', label: 'Length of Right Key Wall', unit: 'm', kind: 'number', value: typed(inputs.keyLengthRight) },
          { key: 'keyAcross', label: 'Boxes across in Key Wall (one row high)', unit: '', kind: 'number', value: typed(inputs.keyAcross) },
          { key: 'apronLength', label: 'Length of Apron', unit: 'm', kind: 'number', value: typed(inputs.apronLength) },
          { key: 'apronWidth', label: 'Width of Apron', unit: 'm', kind: 'number', value: typed(inputs.apronWidth) },
        ],
      },
      {
        title: 'C. Hydraulic design data',
        lines: [
          { key: 'catchment', label: 'Catchment area', unit: 'ha', kind: 'number', value: typed(inputs.catchmentHa) },
          { key: 'dickens', label: "Dicken's coefficient (C)", unit: '', kind: 'number', value: typed(inputs.dickensC) },
          { key: 'nalaSlope', label: 'Slope of the nala bed', unit: '%', kind: 'number', value: typed(inputs.nalaSlopePct) },
          {
            key: 'peak',
            label: "Peak discharge, Dicken's formula Q = C x A^3/4 (A in km2)",
            unit: 'cumec',
            kind: 'formula',
            formula: (cell) => `ROUND(${cell('dickens')}*(${cell('catchment')}/100)^0.75,2)`,
            value: result.hydraulic.peakDischarge,
          },
          {
            key: 'flow',
            label: `Depth of flow over exit weir, hf = (Q / (${WEIR_COEFFICIENT} x L))^2/3`,
            unit: 'm',
            kind: 'formula',
            formula: (cell) =>
              `ROUND((${cell('peak')}/(${WEIR_COEFFICIENT}*${cell('headLength')}))^(2/3),2)`,
            value: result.hydraulic.depthOfFlow,
          },
        ],
      },
      {
        title: 'D. Foundation excavation',
        lines: [
          { key: 'labour', label: 'Excavation by Labour', unit: '%', kind: 'number', value: typed(inputs.labourPct) },
          {
            key: 'machine',
            label: 'Excavation by Machine (100 - Labour)',
            unit: '%',
            kind: 'formula',
            formula: (cell) => `100-${cell('labour')}`,
            value: 100 - labour,
          },
          { key: 'soft', label: 'Labour: loose or soft soil', unit: '%', kind: 'number', value: typed(inputs.softPct) },
          { key: 'hard', label: 'Labour: dense or hard soil', unit: '%', kind: 'number', value: typed(inputs.hardPct) },
          { key: 'murrum', label: 'Labour: hard moorum', unit: '%', kind: 'number', value: typed(inputs.murrumPct) },
          { key: 'rock', label: 'Labour: disintegrated or soft rock', unit: '%', kind: 'number', value: typed(inputs.rockPct) },
          {
            key: 'blasting',
            label: 'Labour: hard rock requiring blasting (rest)',
            unit: '%',
            kind: 'formula',
            formula: (cell) =>
              `100-(${cell('soft')}+${cell('hard')}+${cell('murrum')}+${cell('rock')})`,
            value: 100 - (soft + hard + murrum + rock),
          },
        ],
      },
      {
        title: 'E. Transportation and rates',
        lines: [
          { key: 'lead', label: 'Lead (distance of transportation of stone)', unit: 'km', kind: 'number', value: typed(inputs.leadKm) },
          { key: 'transportPct', label: 'Stone transportation required', unit: '%', kind: 'number', value: typed(inputs.transportPct) },
          { key: 'transportTask', label: 'Stone Transportation Task ID', unit: '', kind: 'text', value: transport?.taskNumber ?? '' },
          {
            key: 'sor',
            label: 'SOR applied',
            unit: '',
            kind: 'text',
            value: data.sorCode ? `${data.sorCode} (applied ${data.sorAppliedDate})` : '',
          },
        ],
      },
    ],
    data
  )

  // ---- Quantity Sheet ----
  const percentOf = (key: string, value: number): QtyFormula => ({
    c: ref[key],
    cv: value,
    cStyle: pctStyle,
  })
  const general = { ...numberStyle, numFmt: 'General' }

  const n = ref.steps
  const headBoxesF = `${n}*(${n}+1)/2`
  // Side wall: one box wide, a staircase along its length: m steps,
  // m (m + 1) / 2 boxes in each wall.
  const sideStepsF = `ROUNDUP(ROUND(${ref.sideLength}/${ref.boxLength},2),0)`
  const sideBoxesF = `${sideStepsF}*(${sideStepsF}+1)/2`
  const headWidthF = `ROUND(${n}*${ref.boxWidth},2)`
  const sideWidthF = ref.boxWidth
  const keyWidthF = `ROUND(${ref.keyAcross}*${ref.boxWidth},2)`

  // Wire mesh of one wall, shared faces counted once (see gabionCalc.ts).
  const meshF = (
    horizontal: string,
    vertical: string,
    cells: string,
    length: string
  ) =>
    `ROUND(ROUND((${horizontal}*${ref.boxWidth}+${vertical}*${ref.boxHeight})*${length},2)+ROUND((ROUNDUP(ROUND(${length}/${ref.boxLength},2),0)+1)*${cells}*${ref.boxWidth}*${ref.boxHeight},2),2)`

  const stairHV = (steps: string) => `${steps}*(${steps}+3)/2`

  // Wire mesh of ONE side wall (one box wide, staircase along its length):
  // 2B faces of length x height + (B + m) faces of width x height +
  // (B + m) faces of length x width, shared faces counted once.
  const sideMeshF = `ROUND(ROUND(2*(${sideBoxesF})*${ref.boxLength}*${ref.boxHeight},2)+ROUND(((${sideBoxesF})+${sideStepsF})*${ref.boxWidth}*${ref.boxHeight},2)+ROUND(((${sideBoxesF})+${sideStepsF})*${ref.boxLength}*${ref.boxWidth},2),2)`

  const { sheet: quantity, rowOf } = buildQuantitySheet(
    result.rows,
    (r) => {
      const H = (key: string) => `H${r(key)}`
      const sum = (keys: string[]) => keys.map(H).join('+')
      const meshKeys = [
        'mesh-head',
        'mesh-side',
        'mesh-key-l',
        'mesh-key-r',
        'mesh-apron',
        'mesh-found-head',
        'mesh-found-side',
        'mesh-found-key-l',
        'mesh-found-key-r',
      ]

      return {
        jungle: {
          cConst: 1,
          e: `ROUND(${ref.headLength}*2,2)`,
          f: `ROUND(${ref.apronWidth}*2,2)`,
          h: `ROUND(E${r('jungle')}*F${r('jungle')},2)`,
        },
        'exc-head': {
          cConst: 1,
          e: ref.headLength,
          f: headWidthF,
          g: ref.depth,
          h: `ROUND(E${r('exc-head')}*F${r('exc-head')}*G${r('exc-head')},2)`,
        },
        'exc-side': {
          cConst: SIDE_WALLS,
          e: ref.sideLength,
          f: sideWidthF,
          g: ref.depth,
          h: `ROUND(C${r('exc-side')}*E${r('exc-side')}*F${r('exc-side')}*G${r('exc-side')},2)`,
        },
        'exc-key-l': {
          cConst: 1,
          e: ref.keyLeft,
          f: keyWidthF,
          g: ref.depth,
          h: `ROUND(E${r('exc-key-l')}*F${r('exc-key-l')}*G${r('exc-key-l')},2)`,
        },
        'exc-key-r': {
          cConst: 1,
          e: ref.keyRight,
          f: keyWidthF,
          g: ref.depth,
          h: `ROUND(E${r('exc-key-r')}*F${r('exc-key-r')}*G${r('exc-key-r')},2)`,
        },
        'exc-apron': {
          cConst: 1,
          e: ref.apronLength,
          f: ref.apronWidth,
          g: ref.depth,
          h: `ROUND(E${r('exc-apron')}*F${r('exc-apron')}*G${r('exc-apron')},2)`,
        },
        'total-excavation': {
          h: `ROUND(${sum(['exc-head', 'exc-side', 'exc-key-l', 'exc-key-r', 'exc-apron'])},2)`,
        },
        labour: { ...percentOf('labour', labour), h: `ROUND(${H('total-excavation')}*C${r('labour')}/100,2)` },
        soft: { ...percentOf('soft', soft), h: `ROUND(${H('labour')}*C${r('soft')}/100,2)` },
        hard: { ...percentOf('hard', hard), h: `ROUND(${H('labour')}*C${r('hard')}/100,2)` },
        murrum: { ...percentOf('murrum', murrum), h: `ROUND(${H('labour')}*C${r('murrum')}/100,2)` },
        rock: { ...percentOf('rock', rock), h: `ROUND(${H('labour')}*C${r('rock')}/100,2)` },
        blasting: {
          ...percentOf('blasting', 100 - (soft + hard + murrum + rock)),
          h: `ROUND(${H('labour')}*C${r('blasting')}/100,2)`,
        },
        machine: { ...percentOf('machine', 100 - labour), h: `ROUND(${H('total-excavation')}*C${r('machine')}/100,2)` },
        'machine-work': { h: H('machine') },
        'found-head': {
          cConst: 1,
          e: ref.headLength,
          f: headWidthF,
          g: ref.depth,
          h: `ROUND(E${r('found-head')}*F${r('found-head')}*G${r('found-head')},2)`,
        },
        'found-side': {
          cConst: SIDE_WALLS,
          e: ref.sideLength,
          f: sideWidthF,
          g: ref.depth,
          h: `ROUND(C${r('found-side')}*E${r('found-side')}*F${r('found-side')}*G${r('found-side')},2)`,
        },
        'found-key-l': {
          cConst: 1,
          e: ref.keyLeft,
          f: keyWidthF,
          g: ref.depth,
          h: `ROUND(E${r('found-key-l')}*F${r('found-key-l')}*G${r('found-key-l')},2)`,
        },
        'found-key-r': {
          cConst: 1,
          e: ref.keyRight,
          f: keyWidthF,
          g: ref.depth,
          h: `ROUND(E${r('found-key-r')}*F${r('found-key-r')}*G${r('found-key-r')},2)`,
        },
        'stone-head': {
          c: headBoxesF,
          cv: result.headBoxes,
          cStyle: general,
          e: ref.headLength,
          f: ref.boxWidth,
          g: ref.boxHeight,
          h: `ROUND(C${r('stone-head')}*E${r('stone-head')}*ROUND(F${r('stone-head')}*G${r('stone-head')},2),2)`,
        },
        'stone-side': {
          c: `${SIDE_WALLS}*(${sideBoxesF})`,
          cv: SIDE_WALLS * result.sideBoxes,
          cStyle: general,
          e: ref.boxLength,
          f: ref.boxWidth,
          g: ref.boxHeight,
          h: `ROUND(C${r('stone-side')}*E${r('stone-side')}*ROUND(F${r('stone-side')}*G${r('stone-side')},2),2)`,
        },
        'stone-key-l': {
          c: ref.keyAcross,
          cv: result.keyBoxes,
          cStyle: general,
          e: ref.keyLeft,
          f: ref.boxWidth,
          g: ref.boxHeight,
          h: `ROUND(C${r('stone-key-l')}*E${r('stone-key-l')}*ROUND(F${r('stone-key-l')}*G${r('stone-key-l')},2),2)`,
        },
        'stone-key-r': {
          c: ref.keyAcross,
          cv: result.keyBoxes,
          cStyle: general,
          e: ref.keyRight,
          f: ref.boxWidth,
          g: ref.boxHeight,
          h: `ROUND(C${r('stone-key-r')}*E${r('stone-key-r')}*ROUND(F${r('stone-key-r')}*G${r('stone-key-r')},2),2)`,
        },
        'stone-apron': {
          cConst: 1,
          e: ref.apronLength,
          f: ref.apronWidth,
          g: ref.depth,
          h: `ROUND(E${r('stone-apron')}*F${r('stone-apron')}*G${r('stone-apron')},2)`,
        },
        'stone-total': {
          h: `ROUND(${sum(['found-head', 'found-side', 'found-key-l', 'found-key-r', 'stone-head', 'stone-side', 'stone-key-l', 'stone-key-r', 'stone-apron'])},2)`,
        },
        stacking: { h: H('stone-total') },
        collection: { h: H('stone-total') },
        transport: {
          ...percentOf('transportPct', num(inputs.transportPct)),
          h: `ROUND(${H('stone-total')}*C${r('transport')}/100,2)`,
        },
        lead: {
          c: ref.lead,
          cv: num(inputs.leadKm),
          cStyle: { ...numberStyle, numFmt: 'General" km"' },
          h: H('transport'),
        },
        'mesh-head': {
          c: headBoxesF,
          cv: result.headBoxes,
          cStyle: general,
          e: ref.headLength,
          h: meshF(stairHV(n), stairHV(n), `C${r('mesh-head')}`, `E${r('mesh-head')}`),
        },
        'mesh-side': {
          c: `${SIDE_WALLS}*(${sideBoxesF})`,
          cv: SIDE_WALLS * result.sideBoxes,
          cStyle: general,
          e: ref.sideLength,
          h: `ROUND(${SIDE_WALLS}*${sideMeshF},2)`,
        },
        'mesh-key-l': {
          c: ref.keyAcross,
          cv: result.keyBoxes,
          cStyle: general,
          e: ref.keyLeft,
          h: meshF(
            `2*${ref.keyAcross}`,
            `(${ref.keyAcross}+1)`,
            ref.keyAcross,
            `E${r('mesh-key-l')}`
          ),
        },
        'mesh-key-r': {
          c: ref.keyAcross,
          cv: result.keyBoxes,
          cStyle: general,
          e: ref.keyRight,
          h: meshF(
            `2*${ref.keyAcross}`,
            `(${ref.keyAcross}+1)`,
            ref.keyAcross,
            `E${r('mesh-key-r')}`
          ),
        },
        'mesh-apron': {
          cConst: 1,
          e: ref.apronLength,
          f: ref.apronWidth,
          h: `ROUND(E${r('mesh-apron')}*F${r('mesh-apron')},2)`,
        },
        'mesh-found-head': {
          cConst: 1,
          e: ref.headLength,
          f: ref.meshWidth,
          h: `ROUND(2*E${r('mesh-found-head')}*F${r('mesh-found-head')},2)`,
        },
        'mesh-found-side': {
          cConst: SIDE_WALLS,
          e: ref.sideLength,
          f: ref.meshWidth,
          h: `ROUND(C${r('mesh-found-side')}*2*E${r('mesh-found-side')}*F${r('mesh-found-side')},2)`,
        },
        'mesh-found-key-l': {
          cConst: 1,
          e: ref.keyLeft,
          f: ref.meshWidth,
          h: `ROUND(2*E${r('mesh-found-key-l')}*F${r('mesh-found-key-l')},2)`,
        },
        'mesh-found-key-r': {
          cConst: 1,
          e: ref.keyRight,
          f: ref.meshWidth,
          h: `ROUND(2*E${r('mesh-found-key-r')}*F${r('mesh-found-key-r')},2)`,
        },
        'mesh-wastage': {
          cConst: MESH_WASTAGE * 100,
          h: `ROUND(ROUND(${sum(meshKeys)},2)*C${r('mesh-wastage')}/100,2)`,
        },
        'mesh-total': {
          h: `ROUND(ROUND(${sum(meshKeys)},2)+${H('mesh-wastage')},2)`,
        },
      }
    },
    data
  )

  // ---- Abstract ----
  const abstract = buildGabionAbstract(
    result.quantities,
    data.tasks,
    inputs.transportTaskId,
    data.sorCode
  )
  const source: Record<string, string> = {
    jungle: 'jungle',
    soft: 'soft',
    hard: 'hard',
    murrum: 'murrum',
    rock: 'rock',
    blasting: 'blasting',
    machine: 'machine-work',
    stacking: 'stacking',
    collection: 'collection',
    transport: 'lead',
    mesh: 'mesh-total',
  }
  const lines: AbstractLine[] = abstract.rows.map((item) => ({
    sr: item.sr,
    taskNumber: item.taskNumber,
    item: item.item,
    unit: item.unit,
    quantity: item.quantity,
    rate: item.rate,
    cost: item.cost,
    quantityFormula: `'Quantity Sheet'!H${rowOf[source[item.key]]}`,
  }))
  const { sheet: abstractSheet, grandCell, grand } = buildAbstractSheet(
    lines,
    'Cost of Gabion',
    data
  )

  // ---- Basic Detail ----
  const show = (key: string, value: string | number) => ({
    formula: `IF(${ref[key]}="","",${ref[key]})`,
    value,
  })
  const hydraulicReady =
    inputs.catchmentHa.trim() !== '' && inputs.dickensC.trim() !== ''

  const basic = buildBasicDetailSheet(
    [
      ...basicDetailStart(data, ref, { cell: grandCell, value: grand }, RUPEE),
      { label: 'Catchment area in ha', ...show('catchment', typed(inputs.catchmentHa)) },
      { label: "Dicken's coefficient (C)", ...show('dickens', typed(inputs.dickensC)) },
      { label: 'Slope of the nala bed in %', ...show('nalaSlope', typed(inputs.nalaSlopePct)) },
      {
        label: "Peak discharge (Dicken's formula, Q = C x A^3/4) in cumec",
        formula: ref.peak,
        value: hydraulicReady ? result.hydraulic.peakDischarge : '',
      },
      {
        label: 'Depth of flow over exit weir (hf) in (meter)',
        formula: ref.flow,
        value:
          hydraulicReady && inputs.headLength.trim() !== ''
            ? result.hydraulic.depthOfFlow
            : '',
      },
      { label: 'Length of Head Wall in (meter)', ...show('headLength', typed(inputs.headLength)) },
      { label: 'Number of steps in Head Wall', ...show('steps', typed(inputs.headSteps)) },
      {
        label: 'Boxes per meter in Head Wall',
        formula: `IF(${n}="","",${headBoxesF})`,
        value: inputs.headSteps.trim() !== '' ? result.headBoxes : '',
      },
      { label: 'Length of Side Wall in (meter)', ...show('sideLength', typed(inputs.sideLength)) },
      { label: 'Length of Left Key Wall in (meter)', ...show('keyLeft', typed(inputs.keyLengthLeft)) },
      { label: 'Length of Right Key Wall in (meter)', ...show('keyRight', typed(inputs.keyLengthRight)) },
      { label: 'Length of Apron in (meter)', ...show('apronLength', typed(inputs.apronLength)) },
      { label: 'Width of Apron in (meter)', ...show('apronWidth', typed(inputs.apronWidth)) },
      { label: 'Depth of Foundation in (meter)', ...show('depth', typed(inputs.foundationDepth)) },
      { label: 'Length of Box in (meter)', ...show('boxLength', typed(inputs.boxLength)) },
      { label: 'Width of Box in (meter)', ...show('boxWidth', typed(inputs.boxWidth)) },
      { label: 'Height of Box in (meter)', ...show('boxHeight', typed(inputs.boxHeight)) },
      { label: 'Width of GI Wire Mesh in (meter)', ...show('meshWidth', typed(inputs.meshWidth)) },
      { label: 'Gauge of GI Wire Mesh', ...show('meshGauge', typed(inputs.meshGauge)) },
      { label: 'Distance of Transportation of loose stone in KM', ...show('lead', typed(inputs.leadKm)) },
      ...basicDetailEnd(inputs, ref),
    ],
    data
  )

  return buildWorkbook([
    inputSheet,
    basic,
    quantity,
    abstractSheet,
    buildDrawingSheet(data),
    buildParticipantSheet(data),
  ])
}
