import { buildWorkbook } from './xlsxWriter'
import {
  RUPEE,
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
import { calculateNaalaTraining } from '../activities/naala-training/naalaTrainingCalc'
import { buildNaalaTrainingAbstract } from '../activities/naala-training/naalaTrainingAbstract'
import type { NaalaTrainingInputs } from '../activities/naala-training/naalaTrainingInputs'

// Excel download of the Naala Training estimate.
// Sheets: Input Sheet, Basic Detail, Quantity Sheet, Abstract,
// Participant List (there is no Drawing). The Input Sheet holds what staff
// typed (yellow cells); every other number is a live formula, rounded to 2
// decimals at each step exactly like the screen and the PDF. The Grand
// Total is a whole rupee.

export async function buildNaalaTrainingExcel(
  inputs: NaalaTrainingInputs,
  data: ExportData
): Promise<Uint8Array> {
  const transport = data.tasks.find((item) => item.id === inputs.transportTaskId)
  const labour = num(inputs.labourPct)
  const soft = num(inputs.softPct)
  const hard = num(inputs.hardPct)
  const murrum = num(inputs.murrumPct)
  const rock = num(inputs.rockPct)
  const blasting = Math.max(0, 100 - (soft + hard + murrum + rock))

  // ---- Input Sheet ----
  const { sheet: inputSheet, ref } = buildInputSheet(
    [
      workDetailLines(inputs, data),
      {
        title: 'B. Hydraulic design data (information only)',
        lines: [
          { key: 'catchment', label: 'Catchment area', unit: 'ha', kind: 'number', value: typed(inputs.catchmentHa) },
          { key: 'slope', label: 'Slope of the nala bed', unit: '%', kind: 'number', value: typed(inputs.nalaSlopePct) },
          { key: 'google', label: 'Google location link', unit: '', kind: 'text', value: inputs.googleLink },
        ],
      },
      {
        title: 'C. Nala treatment / deepening / desilting',
        lines: [
          { key: 'leftLength', label: 'Length of treatment, left side', unit: 'm', kind: 'number', value: typed(inputs.leftLength) },
          { key: 'leftWidth', label: 'Width of treatment, left side', unit: 'm', kind: 'number', value: typed(inputs.leftWidth) },
          { key: 'leftDepth', label: 'Average depth of treatment, left side', unit: 'm', kind: 'number', value: typed(inputs.leftDepth) },
          { key: 'rightLength', label: 'Length of treatment, right side', unit: 'm', kind: 'number', value: typed(inputs.rightLength) },
          { key: 'rightWidth', label: 'Width of treatment, right side', unit: 'm', kind: 'number', value: typed(inputs.rightWidth) },
          { key: 'rightDepth', label: 'Average depth of treatment, right side', unit: 'm', kind: 'number', value: typed(inputs.rightDepth) },
        ],
      },
      {
        title: 'D. Excavation',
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
              `MAX(0,100-(${cell('soft')}+${cell('hard')}+${cell('murrum')}+${cell('rock')}))`,
            value: blasting,
          },
        ],
      },
      {
        title: 'E. Transportation and rates',
        lines: [
          { key: 'lead', label: 'Lead (distance of transportation of excavated material)', unit: 'km', kind: 'number', value: typed(inputs.leadKm) },
          { key: 'transportPct', label: 'Transportation of excavated material required', unit: '%', kind: 'number', value: typed(inputs.transportPct) },
          { key: 'transportTask', label: 'Transportation Task ID', unit: '', kind: 'text', value: transport?.taskNumber ?? '' },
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
  const result = calculateNaalaTraining(inputs)
  const percentOf = (key: string, value: number): QtyFormula => ({
    c: ref[key],
    cv: value,
    cStyle: pctStyle,
  })

  const { sheet: quantity, rowOf } = buildQuantitySheet(
    result.rows,
    (r) => ({
      'clearance-left': {
        cConst: 1,
        e: ref.leftLength,
        f: ref.leftWidth,
        h: `ROUND(E${r('clearance-left')}*F${r('clearance-left')},2)`,
      },
      'clearance-right': {
        cConst: 1,
        e: ref.rightLength,
        f: ref.rightWidth,
        h: `ROUND(E${r('clearance-right')}*F${r('clearance-right')},2)`,
      },
      'clearance-total': {
        h: `ROUND(H${r('clearance-left')}+H${r('clearance-right')},2)`,
      },
      'excavation-left': {
        cConst: 1,
        e: ref.leftLength,
        f: ref.leftWidth,
        g: ref.leftDepth,
        h: `ROUND(E${r('excavation-left')}*F${r('excavation-left')}*G${r('excavation-left')},2)`,
      },
      'excavation-right': {
        cConst: 1,
        e: ref.rightLength,
        f: ref.rightWidth,
        g: ref.rightDepth,
        h: `ROUND(E${r('excavation-right')}*F${r('excavation-right')}*G${r('excavation-right')},2)`,
      },
      'total-excavation': {
        h: `ROUND(H${r('excavation-left')}+H${r('excavation-right')},2)`,
      },
      labour: { ...percentOf('labour', labour), h: `ROUND(H${r('total-excavation')}*C${r('labour')}/100,2)` },
      soft: { ...percentOf('soft', soft), h: `ROUND(H${r('labour')}*C${r('soft')}/100,2)` },
      hard: { ...percentOf('hard', hard), h: `ROUND(H${r('labour')}*C${r('hard')}/100,2)` },
      murrum: { ...percentOf('murrum', murrum), h: `ROUND(H${r('labour')}*C${r('murrum')}/100,2)` },
      rock: { ...percentOf('rock', rock), h: `ROUND(H${r('labour')}*C${r('rock')}/100,2)` },
      blasting: { ...percentOf('blasting', blasting), h: `ROUND(H${r('labour')}*C${r('blasting')}/100,2)` },
      machine: { ...percentOf('machine', 100 - labour), h: `ROUND(H${r('total-excavation')}*C${r('machine')}/100,2)` },
      'machine-work': { h: `H${r('machine')}` },
      transport: {
        ...percentOf('transportPct', num(inputs.transportPct)),
        h: `ROUND(H${r('total-excavation')}*C${r('transport')}/100,2)`,
      },
      lead: {
        c: ref.lead,
        cv: num(inputs.leadKm),
        cStyle: { ...numberStyle, numFmt: 'General" km"' },
        h: `H${r('transport')}`,
      },
    }),
    data
  )

  // ---- Abstract ----
  const abstract = buildNaalaTrainingAbstract(
    result.quantities,
    data.tasks,
    inputs.transportTaskId,
    data.sorCode
  )
  const source: Record<string, string> = {
    clearance: 'clearance-total',
    soft: 'soft',
    hard: 'hard',
    murrum: 'murrum',
    rock: 'rock',
    blasting: 'blasting',
    machine: 'machine-work',
    transport: 'lead',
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
    'Cost of Naala Training',
    data
  )

  // ---- Basic Detail ----
  const link = (key: string) => `IF(${ref[key]}="","",${ref[key]})`
  const basic = buildBasicDetailSheet(
    [
      ...basicDetailStart(data, ref, { cell: grandCell, value: grand }, RUPEE),
      { label: 'Catchment area in ha', formula: link('catchment'), value: typed(inputs.catchmentHa) },
      { label: 'Slope of the nala bed in %', formula: link('slope'), value: typed(inputs.nalaSlopePct) },
      { label: 'Google Link', formula: link('google'), value: inputs.googleLink },
      { label: 'Length of Treatment, left side in (meter)', formula: link('leftLength'), value: typed(inputs.leftLength) },
      { label: 'Width of Treatment, left side in (meter)', formula: link('leftWidth'), value: typed(inputs.leftWidth) },
      { label: 'Average depth of Treatment, left side in (meter)', formula: link('leftDepth'), value: typed(inputs.leftDepth) },
      { label: 'Length of Treatment, right side in (meter)', formula: link('rightLength'), value: typed(inputs.rightLength) },
      { label: 'Width of Treatment, right side in (meter)', formula: link('rightWidth'), value: typed(inputs.rightWidth) },
      { label: 'Average depth of Treatment, right side in (meter)', formula: link('rightDepth'), value: typed(inputs.rightDepth) },
      { label: 'Distance of Transportation of excavated material in KM', formula: link('lead'), value: typed(inputs.leadKm) },
      ...basicDetailEnd(inputs, ref),
    ],
    data
  )

  return buildWorkbook([
    inputSheet,
    basic,
    quantity,
    abstractSheet,
    buildParticipantSheet(data),
  ])
}
