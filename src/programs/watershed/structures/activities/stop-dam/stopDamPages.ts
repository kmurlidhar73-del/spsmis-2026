import { calculateStopDam, HEAD_EXPONENT, WEIR_COEFFICIENT } from '../../../estimates/activities/stop-dam/stopDamCalc'
import { emptyStopDamInputs } from '../../../estimates/activities/stop-dam/stopDamInputs'
import type { StopDamInputs } from '../../../estimates/activities/stop-dam/stopDamInputs'
import { fmt, irrigationPotential, numOf, round2, str } from '../../components/pagesTypes'
import type { PagesConfig } from '../../components/pagesTypes'

// Stop Dam (105): Technical Details, three pages.
//   1 General information                      catchment, bed slope, depth of
//                                              flow, levels, submergence,
//                                              storage, irrigation potential
//                                              (Estimated storage = submergence
//                                              area x 0.4 x H x 10000, as the estimate)
//   2 Foundation, head wall and gates
//   3 Wing wall, key wall and apron            also the toe wall
// Depth of flow is calculated as the estimate does: Q = C x (A / 100)^0.75,
// q = Q / head wall length, h = (q / 1.84)^0.67. Irrigation Potential
// Created = Storage capacity x 5 / 2000 (a stop dam fills several times).

const FILLS = 5

// Depth of flow over the head wall, meter ('' while a number is missing).
export function depthOfFlow(
  catchment: string | undefined,
  coefficient: string | undefined,
  headLength: string | undefined
): string {
  const area = numOf(catchment)
  const c = numOf(coefficient)
  const length = numOf(headLength)

  if (area === null || c === null || length === null || length <= 0) return ''

  const q = round2(round2(c * Math.pow(area / 100, 0.75)) / length)

  return fmt(round2(Math.pow(q / WEIR_COEFFICIENT, HEAD_EXPONENT)))
}

// Storage capacity of the estimate = submergence area x 0.4 x H x 10000 (cum).
export function estimatedStorage(record: Record<string, unknown>): string {
  const area = numOf(str(record, 'submergenceHa'))
  const height = numOf(str(record, 'damHeight'))

  return area === null || height === null ? '' : fmt(round2(area * 0.4 * height * 10000))
}

function estimated(record: Record<string, unknown>): Record<string, string> {
  const storage = estimatedStorage(record)
  const out: Record<string, string> = {
    catchmentHa: str(record, 'catchmentHa'),
    bedSlopePct: str(record, 'nalaSlopePct'),
    depthOfFlow: depthOfFlow(
      str(record, 'catchmentHa'),
      str(record, 'dickensC'),
      str(record, 'headLength')
    ),
    topBundLevel: str(record, 'topBundLevel'),
    freeBoard: str(record, 'freeBoard'),
    maxFloodLevel: str(record, 'maxFloodLevel'),
    fullReservoirLevel: str(record, 'fullReservoirLevel'),
    submergenceHa: str(record, 'submergenceHa'),
    storageCum: storage,
    irrigation: irrigationPotential(storage, FILLS),
    wells: str(record, 'wells'),
    borewells: str(record, 'tubewells'),
    googleLink: str(record, 'googleLink'),
    // The estimate keeps no separate width of the foundation.
    foundationLength: str(record, 'headLength'),
    foundationTopWidth: '',
    foundationBottomWidth: '',
    headLength: str(record, 'headLength'),
    headHeight: str(record, 'damHeight'),
    gateOpenings: str(record, 'gateCount'),
    gateShutters: str(record, 'shutterCount'),
    gateWidth: str(record, 'gateWidth'),
    gateHeight: str(record, 'gateHeight'),
    wingTopWidth: str(record, 'wingTopWidth'),
    wingBottomWidth: str(record, 'wingBottomWidth'),
    keyLeftLength: str(record, 'keyLengthLeft'),
    keyRightLength: str(record, 'keyLengthRight'),
    keyTopWidth: str(record, 'keyTopWidth'),
    keyBottomWidth: str(record, 'keyBottomWidth'),
    keyHeight: str(record, 'keyHeight'),
    usApronWidth: str(record, 'usApronWidth'),
    toeThickness: str(record, 'baffleThickness'),
    toeHeight: str(record, 'baffleHeight'),
    toeDepth: str(record, 'baffleDepth'),
  }

  try {
    const inputs = {
      ...emptyStopDamInputs,
      ...record,
      levelRows: Array.isArray(record.levelRows) ? record.levelRows : [],
    } as unknown as StopDamInputs
    const r = calculateStopDam(inputs)

    out.foundationDepth = fmt(r.foundationDepth)
    out.headTopWidth = fmt(r.topWidth)
    out.headBottomWidth = fmt(r.bottomWidth)
    out.wingUsLength = fmt(r.wingUsLength)
    out.wingDsLength = fmt(r.wingDsLength)
    out.wingHeight = fmt(r.wingHeight)
    out.usApronLength = fmt(r.usApronLength)
    out.usApronThickness = fmt(r.usApronThickness)
    out.dsApronLength = fmt(r.dsApronLength)
    out.dsApronWidth = fmt(r.dsApronWidth)
    out.dsApronThickness = fmt(r.dsApronThickness)
    out.toeLength = fmt(r.baffleLength)
  } catch {
    // An incomplete estimate: the boxes stay empty.
  }

  return out
}

function calculated(
  actual: Record<string, string>,
  _estimated: Record<string, string>,
  record: Record<string, unknown>
): Record<string, string> {
  return {
    // The Dicken's coefficient (C) is the estimate's: it is not typed here.
    depthOfFlow: depthOfFlow(actual.catchmentHa, str(record, 'dickensC'), actual.headLength),
    irrigation: irrigationPotential(actual.storageCum, FILLS),
  }
}

type Row = { key: string; label: string; unit?: string; input: 'number' | 'whole' | 'text' | 'none' }

const m = (key: string, label: string): Row => ({ key, label, unit: 'm', input: 'number' })

export const stopDamPages: PagesConfig = {
  estimated,
  calculated,
  pages: [
    {
      title: '1 General information',
      rows: [
        { key: 'catchmentHa', label: 'Catchment area', unit: 'ha', input: 'number' },
        { key: 'bedSlopePct', label: 'Bed slope of nala', unit: '%', input: 'number' },
        { key: 'depthOfFlow', label: 'Depth of flow', unit: 'm', input: 'none' },
        m('topBundLevel', 'Top bund level'),
        m('freeBoard', 'Free board'),
        m('maxFloodLevel', 'Maximum flood level'),
        m('fullReservoirLevel', 'Full reservoir level'),
        { key: 'submergenceHa', label: 'Submergence area', unit: 'ha', input: 'number' },
        { key: 'storageCum', label: 'Storage capacity', unit: 'cum', input: 'number' },
        { key: 'irrigation', label: 'Irrigation Potential Created', unit: 'ha', input: 'none' },
        { key: 'wells', label: 'Number of wells', unit: 'nos', input: 'whole' },
        { key: 'borewells', label: 'Number of borewells', unit: 'nos', input: 'whole' },
        { key: 'googleLink', label: 'Google Earth link', input: 'text' },
      ],
    },
    {
      title: '2 Foundation, head wall and gates',
      rows: [
        { heading: 'Foundation' },
        m('foundationLength', 'Length of foundation'),
        m('foundationTopWidth', 'Top width of foundation'),
        m('foundationBottomWidth', 'Bottom width of foundation'),
        m('foundationDepth', 'Depth of foundation'),
        { heading: 'Head wall' },
        m('headLength', 'Length of head wall'),
        m('headTopWidth', 'Top width of head wall'),
        m('headBottomWidth', 'Bottom width of head wall'),
        m('headHeight', 'Height of head wall'),
        { heading: 'Gates' },
        { key: 'gateOpenings', label: 'Number of gate openings', unit: 'nos', input: 'whole' },
        { key: 'gateShutters', label: 'Number of gate shutters', unit: 'nos', input: 'whole' },
        m('gateWidth', 'Width of gate opening'),
        m('gateHeight', 'Height of gate opening'),
      ],
    },
    {
      title: '3 Wing wall, key wall and apron',
      rows: [
        { heading: 'Wing wall' },
        m('wingUsLength', 'Length of wing wall, U/S'),
        m('wingDsLength', 'Length of wing wall, D/S'),
        m('wingTopWidth', 'Top width of wing wall'),
        m('wingBottomWidth', 'Bottom width of wing wall'),
        m('wingHeight', 'Height of wing wall'),
        { heading: 'Key wall' },
        m('keyLeftLength', 'Length of left key wall'),
        m('keyRightLength', 'Length of right key wall'),
        m('keyTopWidth', 'Top width of key wall'),
        m('keyBottomWidth', 'Bottom width of key wall'),
        m('keyHeight', 'Height of key wall'),
        { heading: 'Apron' },
        m('usApronLength', 'Length of U/S apron'),
        m('usApronWidth', 'Width of U/S apron'),
        m('usApronThickness', 'Thickness of U/S apron'),
        m('dsApronLength', 'Length of D/S apron'),
        m('dsApronWidth', 'Width of D/S apron'),
        m('dsApronThickness', 'Thickness of D/S apron'),
        { heading: 'Toe wall' },
        m('toeLength', 'Length of toe wall'),
        m('toeThickness', 'Thickness of toe wall'),
        m('toeHeight', 'Height of toe wall'),
        m('toeDepth', 'Depth of foundation of toe wall'),
      ],
    },
  ],
}
