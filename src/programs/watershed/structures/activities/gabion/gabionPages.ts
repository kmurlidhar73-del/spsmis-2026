import { calculateGabion } from '../../../estimates/activities/gabion/gabionCalc'
import { emptyGabionInputs } from '../../../estimates/activities/gabion/gabionInputs'
import type { GabionInputs } from '../../../estimates/activities/gabion/gabionInputs'
import { fmt, numOf, round2, str } from '../../components/pagesTypes'
import type { PagesConfig } from '../../components/pagesTypes'

// Gabion (205): Technical Details, two pages.
//   1 General information        catchment, slope of the nala bed, box width
//   2 Walls, apron and material  head wall, key wall, side wall, apron and
//                                foundation, GI wire mesh and boulder lead
// The estimate builds the head wall as a staircase of boxes, so its height is
// (number of steps x height of a box). The side wall is a staircase too: its
// Estimated height is left empty and the Actual is the highest point. The
// Estimated GI wire mesh is the estimate's quantity.

function estimated(record: Record<string, unknown>): Record<string, string> {
  const steps = numOf(str(record, 'headSteps'))
  const box = numOf(str(record, 'boxHeight'))

  const out: Record<string, string> = {
    catchmentHa: str(record, 'catchmentHa'),
    nalaSlopePct: str(record, 'nalaSlopePct'),
    boxWidth: str(record, 'boxWidth'),
    googleLink: '',
    headLength: str(record, 'headLength'),
    headHeight: steps !== null && box !== null ? fmt(round2(steps * box)) : '',
    keyLeftLength: str(record, 'keyLengthLeft'),
    keyRightLength: str(record, 'keyLengthRight'),
    // The key wall is one row of boxes high.
    keyHeight: str(record, 'boxHeight'),
    sideLength: str(record, 'sideLength'),
    sideHeight: '',
    apronLength: str(record, 'apronLength'),
    apronWidth: str(record, 'apronWidth'),
    // The apron is as thick as the foundation is deep.
    apronThickness: str(record, 'foundationDepth'),
    foundationDepth: str(record, 'foundationDepth'),
    giWire: '',
    leadKm: str(record, 'leadKm'),
  }

  try {
    const r = calculateGabion({
      ...emptyGabionInputs,
      ...record,
    } as unknown as GabionInputs)

    out.giWire = fmt(r.quantities.wireMesh)
  } catch {
    // An incomplete estimate: the box stays empty.
  }

  return out
}

function calculated(): Record<string, string> {
  return {}
}

export const gabionPages: PagesConfig = {
  estimated,
  calculated,
  pages: [
    {
      title: '1 General information',
      rows: [
        { key: 'catchmentHa', label: 'Catchment area', unit: 'ha', input: 'number' },
        { key: 'nalaSlopePct', label: 'Slope of the nala bed', unit: '%', input: 'number' },
        { key: 'boxWidth', label: 'Box width', unit: 'm', input: 'number' },
        { key: 'googleLink', label: 'Google Earth link', input: 'text' },
      ],
    },
    {
      title: '2 Walls, apron and material',
      rows: [
        { heading: 'Head wall' },
        { key: 'headLength', label: 'Length of head wall', unit: 'm', input: 'number' },
        { key: 'headHeight', label: 'Height of head wall', unit: 'm', input: 'number' },
        { heading: 'Key wall' },
        { key: 'keyLeftLength', label: 'Length of left key wall', unit: 'm', input: 'number' },
        { key: 'keyRightLength', label: 'Length of right key wall', unit: 'm', input: 'number' },
        { key: 'keyHeight', label: 'Height of key wall', unit: 'm', input: 'number' },
        { heading: 'Side wall' },
        { key: 'sideLength', label: 'Length of side wall', unit: 'm', input: 'number' },
        { key: 'sideHeight', label: 'Height of side wall, at highest point', unit: 'm', input: 'number' },
        { heading: 'Apron and foundation' },
        { key: 'apronLength', label: 'Length of apron', unit: 'm', input: 'number' },
        { key: 'apronWidth', label: 'Width of apron', unit: 'm', input: 'number' },
        { key: 'apronThickness', label: 'Thickness of apron', unit: 'm', input: 'number' },
        { key: 'foundationDepth', label: 'Depth of foundation', unit: 'm', input: 'number' },
        { heading: 'Material' },
        { key: 'giWire', label: 'Quantity of GI wire mesh', unit: 'sq m', input: 'number' },
        { key: 'leadKm', label: 'Lead of boulder transport', unit: 'km', input: 'number' },
      ],
    },
  ],
}
