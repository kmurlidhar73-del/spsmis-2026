import { calculateFarmPond } from '../../../estimates/activities/farm-pond/farmPondCalc'
import { emptyFarmPondInputs } from '../../../estimates/activities/farm-pond/farmPondInputs'
import type { FarmPondInputs } from '../../../estimates/activities/farm-pond/farmPondInputs'
import {
  baseWidthOf,
  fmt,
  irrigationPotential,
  numOf,
  round2,
  str,
} from '../../components/pagesTypes'
import type { PagesConfig } from '../../components/pagesTypes'

// Farm Pond (103): Technical Details, three pages.
//   1 General information   catchment, inlet and outlet, submergence,
//                           storage, irrigation potential, wells
//   2 Bund details          the bund around the pond (length, widths,
//                           slopes, levels, core wall, cut-off trench)
//   3 Dugout details        top length and width, depth and side slope; the
//                           bottom length and width are calculated
// The soil layers stay in the estimate only (they are percentages).

function filled(record: Record<string, unknown>, ...keys: string[]) {
  return keys.every((key) => str(record, key) !== '')
}

function estimated(record: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {
    catchmentHa: str(record, 'catchmentHa'),
    averageSlopePct: '',
    flowDepth: str(record, 'flowHeight'),
    inletLength: str(record, 'inletLength'),
    submergenceHa: str(record, 'submergenceHa'),
    storageCum: str(record, 'storageCum'),
    irrigation: irrigationPotential(str(record, 'storageCum')),
    wells: str(record, 'wells'),
    borewells: str(record, 'borewells'),
    googleLink: '',
    bundLength: str(record, 'bundLength'),
    bundTopWidth: str(record, 'bundTopWidth'),
    bundHeight: str(record, 'bundHeight'),
    usSlope: str(record, 'bundUsSlope'),
    dsSlope: str(record, 'bundDsSlope'),
    baseWidth: baseWidthOf(
      str(record, 'bundTopWidth'),
      str(record, 'bundUsSlope'),
      str(record, 'bundDsSlope'),
      numOf(str(record, 'bundHeight'))
    ),
    freeBoard: str(record, 'freeBoard'),
    maxFloodLevel: str(record, 'maxFloodLevel'),
    fullReservoirLevel: str(record, 'fullReservoirLevel'),
    coreWallWidth: str(record, 'coreWallWidth'),
    cutoffDepth: str(record, 'cutoffDepth'),
    topLength: str(record, 'topLength'),
    topWidth: str(record, 'topWidth'),
    totalDepth: str(record, 'depth'),
    sideSlope: str(record, 'sideSlope'),
  }

  try {
    const r = calculateFarmPond({
      ...emptyFarmPondInputs,
      ...record,
    } as unknown as FarmPondInputs)

    if (filled(record, 'catchmentHa', 'dickensC', 'flowHeight')) {
      out.outletLength = fmt(r.hydraulic.outletLength)
    }

    if (filled(record, 'topLength', 'topWidth', 'depth', 'sideSlope')) {
      out.bottomLength = fmt(r.bottomLength)
      out.bottomWidth = fmt(r.bottomWidth)
    }
  } catch {
    // An incomplete estimate: the boxes stay empty.
  }

  return out
}

function calculated(actual: Record<string, string>): Record<string, string> {
  const depth = numOf(actual.totalDepth)
  const slope = numOf(actual.sideSlope)
  const length = numOf(actual.topLength)
  const width = numOf(actual.topWidth)
  const offset = depth !== null && slope !== null ? round2(depth * slope) : null

  return {
    irrigation: irrigationPotential(actual.storageCum),
    baseWidth: baseWidthOf(
      actual.bundTopWidth,
      actual.usSlope,
      actual.dsSlope,
      numOf(actual.bundHeight)
    ),
    bottomLength:
      offset !== null && length !== null ? fmt(round2(length - 2 * offset)) : '',
    bottomWidth:
      offset !== null && width !== null ? fmt(round2(width - 2 * offset)) : '',
  }
}

export const farmPondPages: PagesConfig = {
  estimated,
  calculated,
  pages: [
    {
      title: '1 General information',
      rows: [
        { key: 'catchmentHa', label: 'Catchment area', unit: 'ha', input: 'number' },
        { key: 'averageSlopePct', label: 'Average slope of field', unit: '%', input: 'number' },
        { key: 'flowDepth', label: 'Depth of flow over weir', unit: 'm', input: 'number' },
        { key: 'inletLength', label: 'Length of inlet', unit: 'm', input: 'number' },
        { key: 'outletLength', label: 'Length of outlet', unit: 'm', input: 'number' },
        { key: 'submergenceHa', label: 'Submergence area', unit: 'ha', input: 'number' },
        { key: 'storageCum', label: 'Storage capacity', unit: 'cum', input: 'number' },
        { key: 'irrigation', label: 'Irrigation Potential Created', unit: 'ha', input: 'none' },
        { key: 'wells', label: 'Number of wells', unit: 'nos', input: 'whole' },
        { key: 'borewells', label: 'Number of borewells', unit: 'nos', input: 'whole' },
        { key: 'googleLink', label: 'Google Earth link', input: 'text' },
      ],
    },
    {
      title: '2 Bund details',
      rows: [
        { key: 'bundLength', label: 'Length of bund', unit: 'm', input: 'number' },
        { key: 'bundTopWidth', label: 'Top width of bund', unit: 'm', input: 'number' },
        { key: 'bundHeight', label: 'Height of bund', unit: 'm', input: 'number' },
        { key: 'usSlope', label: 'Upstream (US) side slope, 1 :', input: 'number' },
        { key: 'dsSlope', label: 'Downstream (DS) side slope, 1 :', input: 'number' },
        { key: 'baseWidth', label: 'Base width', unit: 'm', input: 'none' },
        { key: 'freeBoard', label: 'Free board', unit: 'm', input: 'number' },
        { key: 'maxFloodLevel', label: 'Maximum flood level', unit: 'm', input: 'number' },
        { key: 'fullReservoirLevel', label: 'Full reservoir level', unit: 'm', input: 'number' },
        { key: 'coreWallWidth', label: 'Core wall width', unit: 'm', input: 'number' },
        { key: 'cutoffDepth', label: 'Depth of cut-off trench', unit: 'm', input: 'number' },
      ],
    },
    {
      title: '3 Dugout details',
      rows: [
        { key: 'topLength', label: 'Top length of dugout', unit: 'm', input: 'number' },
        { key: 'topWidth', label: 'Top width of dugout', unit: 'm', input: 'number' },
        { key: 'totalDepth', label: 'Total depth of dugout', unit: 'm', input: 'number' },
        { key: 'sideSlope', label: 'Side slope (V:H), 1 :', input: 'number' },
        { key: 'bottomLength', label: 'Bottom length', unit: 'm', input: 'none' },
        { key: 'bottomWidth', label: 'Bottom width', unit: 'm', input: 'none' },
      ],
    },
  ],
}
