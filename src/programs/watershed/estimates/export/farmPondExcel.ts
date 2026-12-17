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
  CATCHMENT_WARNING_HA,
  EXTENSION,
  WEIR_COEFFICIENT,
  calculateFarmPond,
} from '../activities/farm-pond/farmPondCalc'
import { buildFarmPondAbstract } from '../activities/farm-pond/farmPondAbstract'
import type { FarmPondInputs } from '../activities/farm-pond/farmPondInputs'

// Excel download of the Farm Pond estimate.
// Sheets: Input Sheet, Basic Detail, Quantity Sheet, Abstract, Drawing,
// Participant List. The Input Sheet holds what staff typed (yellow cells);
// every other number is a live formula, rounded to 2 decimals at each step
// exactly like the screen and the PDF. The Grand Total is a whole rupee.
// The Drawing sheet holds the picture of the Plan and Cross Section.

export async function buildFarmPondExcel(
  inputs: FarmPondInputs,
  data: ExportData
): Promise<Uint8Array> {
  const stoneTask = data.tasks.find((item) => item.id === inputs.transportTaskId)
  const soilTask = data.tasks.find(
    (item) => item.id === inputs.soilTransportTaskId
  )
  const labour = num(inputs.labourPct)
  const soft = num(inputs.softPct)
  const hard = num(inputs.hardPct)
  const murrum = num(inputs.murrumPct)
  const rock = num(inputs.rockPct)

  const result = calculateFarmPond(inputs)
  const q = result.quantities

  // ---- Input Sheet ----
  const { sheet: inputSheet, ref } = buildInputSheet(
    [
      workDetailLines(inputs, data),
      {
        title: 'B. Basic Detail (weir design)',
        lines: [
          { key: 'catchment', label: 'Catchment area', unit: 'ha', kind: 'number', value: typed(inputs.catchmentHa) },
          { key: 'dickens', label: "Dicken's coefficient (C)", unit: '', kind: 'number', value: typed(inputs.dickensC) },
          { key: 'flowHeight', label: 'Height of flow over weir (h)', unit: 'm', kind: 'number', value: typed(inputs.flowHeight) },
          {
            key: 'peak',
            label: "Peak discharge, Dicken's formula Q = C x A^3/4 (A in km2)",
            unit: 'cumec',
            kind: 'formula',
            formula: (cell) => `ROUND(${cell('dickens')}*ROUND(${cell('catchment')}/100,2)^0.75,2)`,
            value: result.hydraulic.peakDischarge,
          },
          {
            key: 'weir',
            label: `Length of weir, L = Q / (${WEIR_COEFFICIENT} x h^3/2)`,
            unit: 'm',
            kind: 'formula',
            formula: (cell) =>
              `IF(N(${cell('flowHeight')})=0,0,ROUND(${cell('peak')}/(${WEIR_COEFFICIENT}*${cell('flowHeight')}^1.5),2))`,
            value: result.hydraulic.weirLength,
          },
          {
            key: 'outlet',
            label: 'Length of Outlet (weir length rounded up to 0.50)',
            unit: 'm',
            kind: 'formula',
            formula: (cell) => `ROUNDUP(ROUND(${cell('weir')}*2,2),0)/2`,
            value: result.hydraulic.outletLength,
          },
        ],
      },
      {
        title: 'C. Size of Farm Pond',
        lines: [
          { key: 'topLength', label: 'Top length of Farm Pond', unit: 'm', kind: 'number', value: typed(inputs.topLength) },
          { key: 'topWidth', label: 'Top width of Farm Pond', unit: 'm', kind: 'number', value: typed(inputs.topWidth) },
          { key: 'depth', label: 'Depth of Farm Pond', unit: 'm', kind: 'number', value: typed(inputs.depth) },
          { key: 'slope', label: 'Side slope (V:H) 1 :', unit: '', kind: 'number', value: typed(inputs.sideSlope) },
          {
            key: 'offset',
            label: 'Side offset (depth x slope)',
            unit: 'm',
            kind: 'formula',
            formula: (cell) => `ROUND(${cell('depth')}*${cell('slope')},2)`,
            value: result.sideOffset,
          },
          {
            key: 'bottomLength',
            label: 'Bottom length',
            unit: 'm',
            kind: 'formula',
            formula: (cell) => `ROUND(${cell('topLength')}-2*${cell('offset')},2)`,
            value: result.bottomLength,
          },
          {
            key: 'bottomWidth',
            label: 'Bottom width',
            unit: 'm',
            kind: 'formula',
            formula: (cell) => `ROUND(${cell('topWidth')}-2*${cell('offset')},2)`,
            value: result.bottomWidth,
          },
        ],
      },
      {
        title: 'D. Excavation',
        lines: [
          { key: 'deduction', label: 'Deduction quantity due to undulation / other excavation', unit: 'cum', kind: 'number', value: typed(inputs.deduction) },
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
        title: 'E. Dressing of bund',
        lines: [
          { key: 'bundLength', label: 'Length of bund', unit: 'm', kind: 'number', value: typed(inputs.bundLength) },
          { key: 'dressingWidth', label: 'Bund dressing width', unit: 'm', kind: 'number', value: typed(inputs.dressingWidth) },
          { key: 'dressingThickness', label: 'Dressing thickness', unit: 'm', kind: 'number', value: typed(inputs.dressingThickness) },
        ],
      },
      {
        title: 'F. Soil transportation and extra lift',
        lines: [
          { key: 'soilLead', label: 'Lead (distance of transportation of soil)', unit: 'km', kind: 'number', value: typed(inputs.soilLeadKm) },
          { key: 'soilPct', label: 'Soil transportation required', unit: '%', kind: 'number', value: typed(inputs.soilTransportPct) },
          { key: 'soilTask', label: 'Soil Transportation Task ID', unit: '', kind: 'text', value: soilTask?.taskNumber ?? '' },
          { key: 'lift1', label: 'Lift 1.5 to 3 m (share of net excavation)', unit: '%', kind: 'number', value: typed(inputs.lift1Pct) },
          { key: 'lift2', label: 'Lift 3 to 4.5 m (share of net excavation)', unit: '%', kind: 'number', value: typed(inputs.lift2Pct) },
        ],
      },
      {
        title: 'G. Inlet and outlet',
        lines: [
          { key: 'inletLength', label: 'Length of Inlet', unit: 'm', kind: 'number', value: typed(inputs.inletLength) },
          { key: 'inletWidth', label: 'Width of Inlet', unit: 'm', kind: 'number', value: typed(inputs.inletWidth) },
          { key: 'inletDepth', label: 'Depth of Inlet', unit: 'm', kind: 'number', value: typed(inputs.inletDepth) },
          { key: 'outletWidth', label: 'Width of Outlet', unit: 'm', kind: 'number', value: typed(inputs.outletWidth) },
          { key: 'outletDepth', label: 'Depth of Outlet', unit: 'm', kind: 'number', value: typed(inputs.outletDepth) },
        ],
      },
      {
        title: 'H. Stone pitching at bund',
        lines: [
          { key: 'pitchLength', label: 'Length of stone pitching', unit: 'm', kind: 'number', value: typed(inputs.pitchLength) },
          { key: 'pitchHeight', label: 'Height of stone pitching', unit: 'm', kind: 'number', value: typed(inputs.pitchHeight) },
          { key: 'pitchThickness', label: 'Thickness of stone pitching', unit: 'm', kind: 'number', value: typed(inputs.pitchThickness) },
        ],
      },
      {
        title: 'I. Transportation of stone and rates',
        lines: [
          { key: 'lead', label: 'Lead (distance of transportation of stone)', unit: 'km', kind: 'number', value: typed(inputs.leadKm) },
          { key: 'transportPct', label: 'Stone transportation required', unit: '%', kind: 'number', value: typed(inputs.transportPct) },
          { key: 'transportTask', label: 'Stone Transportation Task ID', unit: '', kind: 'text', value: stoneTask?.taskNumber ?? '' },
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
  const kmStyle = { ...numberStyle, numFmt: 'General" km"' }

  const { sheet: quantity, rowOf } = buildQuantitySheet(
    result.rows,
    (r) => {
      const H = (key: string) => `H${r(key)}`

      return {
        survey: {
          cConst: 2,
          e: `ROUND(${ref.topLength}+${ref.topWidth},2)`,
          h: `ROUND(C${r('survey')}*E${r('survey')},2)`,
        },
        jungle: {
          cConst: 1,
          e: ref.topLength,
          f: ref.topWidth,
          h: `ROUND(E${r('jungle')}*F${r('jungle')},2)`,
        },
        'top-area': {
          cConst: 1,
          e: ref.topLength,
          f: ref.topWidth,
          h: `ROUND(C${r('top-area')}*E${r('top-area')}*F${r('top-area')},2)`,
        },
        'mid-area': {
          cConst: 1,
          e: `ROUND((${ref.topLength}+${ref.bottomLength})/2,2)`,
          f: `ROUND((${ref.topWidth}+${ref.bottomWidth})/2,2)`,
          h: `ROUND(C${r('mid-area')}*E${r('mid-area')}*F${r('mid-area')},2)`,
        },
        'bottom-area': {
          cConst: 1,
          e: ref.bottomLength,
          f: ref.bottomWidth,
          h: `ROUND(C${r('bottom-area')}*E${r('bottom-area')}*F${r('bottom-area')},2)`,
        },
        'gross-excavation': {
          cConst: 1,
          g: ref.depth,
          h: `ROUND(G${r('gross-excavation')}*ROUND(${H('top-area')}+ROUND(4*${H('mid-area')},2)+${H('bottom-area')},2)/6,2)`,
        },
        deduction: { h: ref.deduction },
        'net-excavation': {
          h: `ROUND(${H('gross-excavation')}-${H('deduction')},2)`,
        },
        labour: { ...percentOf('labour', labour), h: `ROUND(${H('net-excavation')}*C${r('labour')}/100,2)` },
        soft: { ...percentOf('soft', soft), h: `ROUND(${H('labour')}*C${r('soft')}/100,2)` },
        hard: { ...percentOf('hard', hard), h: `ROUND(${H('labour')}*C${r('hard')}/100,2)` },
        murrum: { ...percentOf('murrum', murrum), h: `ROUND(${H('labour')}*C${r('murrum')}/100,2)` },
        rock: { ...percentOf('rock', rock), h: `ROUND(${H('labour')}*C${r('rock')}/100,2)` },
        blasting: {
          ...percentOf('blasting', 100 - (soft + hard + murrum + rock)),
          h: `ROUND(${H('labour')}*C${r('blasting')}/100,2)`,
        },
        machine: { ...percentOf('machine', 100 - labour), h: `ROUND(${H('net-excavation')}*C${r('machine')}/100,2)` },
        'machine-work': { h: H('machine') },
        dressing: {
          cConst: 1,
          e: ref.bundLength,
          f: ref.dressingWidth,
          g: ref.dressingThickness,
          h: `ROUND(E${r('dressing')}*F${r('dressing')}*G${r('dressing')},2)`,
        },
        'soil-transport': {
          ...percentOf('soilPct', num(inputs.soilTransportPct)),
          h: `ROUND(${H('net-excavation')}*C${r('soil-transport')}/100,2)`,
        },
        'soil-lead': {
          c: ref.soilLead,
          cv: num(inputs.soilLeadKm),
          cStyle: kmStyle,
          h: H('soil-transport'),
        },
        lift1: { ...percentOf('lift1', num(inputs.lift1Pct)), h: `ROUND(${H('net-excavation')}*C${r('lift1')}/100,2)` },
        lift2: { ...percentOf('lift2', num(inputs.lift2Pct)), h: `ROUND(${H('net-excavation')}*C${r('lift2')}/100,2)` },
        inlet: {
          cConst: 1,
          e: ref.inletLength,
          f: ref.inletWidth,
          g: ref.inletDepth,
          h: `ROUND(E${r('inlet')}*F${r('inlet')}*G${r('inlet')},2)`,
        },
        outlet: {
          cConst: 1,
          e: ref.outlet,
          f: ref.outletWidth,
          g: ref.outletDepth,
          h: `ROUND(E${r('outlet')}*F${r('outlet')}*G${r('outlet')},2)`,
        },
        extension: {
          cConst: EXTENSION * 100,
          h: `ROUND(ROUND(${H('inlet')}+${H('outlet')},2)*C${r('extension')}/100,2)`,
        },
        'stone-total': {
          h: `ROUND(${H('inlet')}+${H('outlet')}+${H('extension')},2)`,
        },
        collection: { h: H('stone-total') },
        stacking: { h: H('stone-total') },
        pitching: {
          cConst: 1,
          e: ref.pitchLength,
          f: ref.pitchHeight,
          g: ref.pitchThickness,
          h: `ROUND(ROUND(E${r('pitching')}*F${r('pitching')},2)*G${r('pitching')},2)`,
        },
        'stone-transport': {
          ...percentOf('transportPct', num(inputs.transportPct)),
          h: `ROUND(ROUND(${H('stone-total')}+${H('pitching')},2)*C${r('stone-transport')}/100,2)`,
        },
        'stone-lead': {
          c: ref.lead,
          cv: num(inputs.leadKm),
          cStyle: kmStyle,
          h: H('stone-transport'),
        },
      }
    },
    data
  )

  // ---- Abstract ----
  const abstract = buildFarmPondAbstract(
    q,
    data.tasks,
    inputs.transportTaskId,
    inputs.soilTransportTaskId,
    data.sorCode
  )
  const source: Record<string, string> = {
    survey: 'survey',
    jungle: 'jungle',
    soft: 'soft',
    hard: 'hard',
    murrum: 'murrum',
    rock: 'rock',
    blasting: 'blasting',
    machine: 'machine-work',
    dressing: 'dressing',
    'soil-transport': 'soil-lead',
    lift1: 'lift1',
    lift2: 'lift2',
    collection: 'collection',
    stacking: 'stacking',
    pitching: 'pitching',
    'stone-transport': 'stone-lead',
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
    'Cost of Farm Pond',
    data
  )

  // ---- Basic Detail ----
  const show = (key: string, value: string | number) => ({
    formula: `IF(${ref[key]}="","",${ref[key]})`,
    value,
  })
  const dickensReady =
    inputs.catchmentHa.trim() !== '' && inputs.dickensC.trim() !== ''
  const weirReady = dickensReady && inputs.flowHeight.trim() !== ''
  const shapeReady =
    inputs.topLength.trim() !== '' &&
    inputs.topWidth.trim() !== '' &&
    inputs.depth.trim() !== '' &&
    inputs.sideSlope.trim() !== ''
  const catchment = Number(inputs.catchmentHa)
  const warning =
    Number.isFinite(catchment) && catchment > CATCHMENT_WARNING_HA

  const basic = buildBasicDetailSheet(
    [
      ...basicDetailStart(data, ref, { cell: grandCell, value: grand }, RUPEE),
      { label: 'Top Length of Farm Pond in (meter)', ...show('topLength', typed(inputs.topLength)) },
      { label: 'Top Width of Farm Pond in (meter)', ...show('topWidth', typed(inputs.topWidth)) },
      { label: 'Depth of Farm Pond in (meter)', ...show('depth', typed(inputs.depth)) },
      { label: 'Side Slope (V:H) 1 :', ...show('slope', typed(inputs.sideSlope)) },
      {
        label: 'Bottom Length of Farm Pond in (meter)',
        formula: `IF(${ref.topLength}="","",${ref.bottomLength})`,
        value: shapeReady ? result.bottomLength : '',
      },
      {
        label: 'Bottom Width of Farm Pond in (meter)',
        formula: `IF(${ref.topWidth}="","",${ref.bottomWidth})`,
        value: shapeReady ? result.bottomWidth : '',
      },
      { label: 'Catchment area of Farm Pond in ha', ...show('catchment', typed(inputs.catchmentHa)) },
      {
        label: 'Note',
        formula: `IF(N(${ref.catchment})>${CATCHMENT_WARNING_HA},"Catchment area is more than ${CATCHMENT_WARNING_HA} ha. Please check the site.","")`,
        value: warning
          ? `Catchment area is more than ${CATCHMENT_WARNING_HA} ha. Please check the site.`
          : '',
      },
      { label: "Dicken's coefficient (C)", ...show('dickens', typed(inputs.dickensC)) },
      {
        label: "Peak discharge (Dicken's formula, Q = C x A^3/4) in cumec",
        formula: ref.peak,
        value: dickensReady ? result.hydraulic.peakDischarge : '',
      },
      { label: 'Height of flow over weir (h) in (meter)', ...show('flowHeight', typed(inputs.flowHeight)) },
      {
        label: 'Length of weir, L = Q / (1.84 x h^3/2) in (meter)',
        formula: ref.weir,
        value: weirReady ? result.hydraulic.weirLength : '',
      },
      {
        label: 'Length of Outlet (weir length rounded up to 0.50) in (meter)',
        formula: ref.outlet,
        value: weirReady ? result.hydraulic.outletLength : '',
      },
      { label: 'Length of Inlet in (meter)', ...show('inletLength', typed(inputs.inletLength)) },
      { label: 'Width of Inlet in (meter)', ...show('inletWidth', typed(inputs.inletWidth)) },
      { label: 'Depth of Inlet in (meter)', ...show('inletDepth', typed(inputs.inletDepth)) },
      { label: 'Width of Outlet in (meter)', ...show('outletWidth', typed(inputs.outletWidth)) },
      { label: 'Depth of Outlet in (meter)', ...show('outletDepth', typed(inputs.outletDepth)) },
      { label: 'Transportation distance of stone in KM', ...show('lead', typed(inputs.leadKm)) },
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
