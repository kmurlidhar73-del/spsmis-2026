import { calculateEarthenDam } from '../../../estimates/activities/earthen-dam/earthenDamCalc'
import { emptyEarthenDamInputs } from '../../../estimates/activities/earthen-dam/earthenDamInputs'
import type { EarthenDamInputs } from '../../../estimates/activities/earthen-dam/earthenDamInputs'
import {
  baseWidthOf,
  difference,
  fmt,
  irrigationPotential,
  round2,
  str,
} from '../../components/pagesTypes'
import type { PagesConfig } from '../../components/pagesTypes'

// Earthen Dam (101): Technical Details, two pages.
//   1 General information   catchment, levels, submergence, storage,
//                           irrigation potential, wells, Google Earth link
//   2 Dam and exit          the dam body, core wall, cut-off trench and exit
// Estimated: the estimate's own calculation (levels from the Level book,
// design of the dam). Actual: typed, or calculated from the typed numbers.

function estimated(record: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {
    catchmentHa: str(record, 'catchmentHa'),
    freeBoard: str(record, 'freeboard'),
    submergenceHa: str(record, 'submergenceHa'),
    storageCum: str(record, 'storageCum'),
    irrigation: irrigationPotential(str(record, 'storageCum')),
    wells: str(record, 'wells'),
    borewells: str(record, 'borewells'),
    googleLink: '',
    usSlope: str(record, 'usSlope'),
    dsSlope: str(record, 'dsSlope'),
    coreWallWidth: str(record, 'coreYes') === '0' ? '' : str(record, 'coreTopWidth'),
    exitLength: str(record, 'exitLength'),
  }

  try {
    const levelRows = Array.isArray(record.levelRows) ? record.levelRows : []
    const inputs = {
      ...emptyEarthenDamInputs,
      ...record,
      levelRows,
    } as unknown as EarthenDamInputs

    if (levelRows.length > 0) {
      const r = calculateEarthenDam(inputs)

      out.topBundLevel = fmt(r.levels.tbl)
      out.maxFloodLevel = fmt(r.levels.mfl)
      out.fullReservoirLevel = fmt(r.levels.frl)
      out.streamBedLevel = fmt(round2(r.levels.tbl - r.design.maxHeight))
      out.damLength = fmt(r.design.damLength)
      out.topWidth = fmt(r.design.topWidth)
      out.height = fmt(r.design.maxHeight)
      out.baseWidth = fmt(r.design.maxBaseWidth)
      out.cutoffDepth = fmt(
        round2((r.design.maxHeight * r.design.trenchDepthPct) / 100)
      )
      out.exitWidth = fmt(r.hydraulic.weirWidth)
    }
  } catch {
    // An incomplete estimate: the boxes stay empty.
  }

  return out
}

function calculated(actual: Record<string, string>): Record<string, string> {
  const height = difference(actual.topBundLevel, actual.streamBedLevel)

  return {
    maxFloodLevel: fmt(difference(actual.topBundLevel, actual.freeBoard)),
    irrigation: irrigationPotential(actual.storageCum),
    height: fmt(height),
    baseWidth: baseWidthOf(actual.topWidth, actual.usSlope, actual.dsSlope, height),
  }
}

export const earthenDamPages: PagesConfig = {
  estimated,
  calculated,
  pages: [
    {
      title: '1 General information',
      rows: [
        { key: 'catchmentHa', label: 'Catchment area', unit: 'ha', input: 'number' },
        { key: 'topBundLevel', label: 'Top bund level', unit: 'm', input: 'number' },
        { key: 'freeBoard', label: 'Free board', unit: 'm', input: 'number' },
        { key: 'maxFloodLevel', label: 'Maximum flood level', unit: 'm', input: 'none' },
        { key: 'fullReservoirLevel', label: 'Full reservoir level', unit: 'm', input: 'number' },
        { key: 'streamBedLevel', label: 'Stream bed level', unit: 'm', input: 'number' },
        { key: 'submergenceHa', label: 'Submergence area', unit: 'ha', input: 'number' },
        { key: 'storageCum', label: 'Storage capacity', unit: 'cum', input: 'number' },
        { key: 'irrigation', label: 'Irrigation Potential Created', unit: 'ha', input: 'none' },
        { key: 'wells', label: 'Number of wells', unit: 'nos', input: 'whole' },
        { key: 'borewells', label: 'Number of borewells', unit: 'nos', input: 'whole' },
        { key: 'googleLink', label: 'Google Earth link', input: 'text' },
      ],
    },
    {
      title: '2 Dam and exit',
      rows: [
        { key: 'damLength', label: 'Length of earthen dam', unit: 'm', input: 'number' },
        { key: 'topWidth', label: 'Top width', unit: 'm', input: 'number' },
        { key: 'height', label: 'Height', unit: 'm', input: 'none' },
        { key: 'usSlope', label: 'Upstream (US) side slope, 1 :', input: 'number' },
        { key: 'dsSlope', label: 'Downstream (DS) side slope, 1 :', input: 'number' },
        { key: 'baseWidth', label: 'Base width', unit: 'm', input: 'none' },
        { key: 'coreWallWidth', label: 'Core wall width', unit: 'm', input: 'number' },
        { key: 'cutoffDepth', label: 'Depth of cut-off trench', unit: 'm', input: 'number' },
        { key: 'exitWidth', label: 'Exit width', unit: 'm', input: 'number' },
        { key: 'exitLength', label: 'Exit length', unit: 'm', input: 'number' },
      ],
    },
  ],
}
