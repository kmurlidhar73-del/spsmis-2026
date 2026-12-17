import type { CSSProperties } from 'react'
import EstimateHeading from '../../components/EstimateHeading'
import { calculateStopDam } from './stopDamCalc'
import type { StopDamInputs } from './stopDamInputs'
import {
  PAGE_W,
  crossSection,
  frontView,
  geometry,
  nalaSection,
  topView,
} from './stopDamPages'
import type { Page } from './stopDamPages'

// Drawing of the Stop Dam: four pages drawn from the Input Sheet. Nothing is
// typed here.
//   Page 1: top view        Page 2: front view
//   Page 3: cross section along the flow, through a gate opening
//   Page 4: nala cross section (line diagram from the Level Book)
// In the print view, each page is printed on its own A4 page (page prop).

type Props = {
  inputs: StopDamInputs
  locationName: string
  estimateNumber: string
  villageName: string
  districtName: string
  // 1 to 4: draw only that page (the print view). Empty: all four pages.
  page?: 1 | 2 | 3 | 4
}

const titles = [
  'Top view',
  'Front view',
  'Cross section along the flow',
  'Nala cross section',
]

export function stopDamPages(inputs: StopDamInputs): (Page | null)[] {
  const result = calculateStopDam(inputs)
  const p = geometry(inputs, result)
  const ready = result.missing.length === 0 || inputs.headLength.trim() !== ''

  return [
    ready ? topView(p) : null,
    ready ? frontView(p) : null,
    ready ? crossSection(p) : null,
    nalaSection(inputs),
  ]
}

export default function StopDamDrawing({
  inputs,
  estimateNumber,
  villageName,
  districtName,
  page,
}: Props) {
  const result = calculateStopDam(inputs)
  const ready = inputs.headLength.trim() !== '' && inputs.gateCount.trim() !== ''
  const pages = ready ? stopDamPages(inputs) : [null, null, null, null]
  const shown = [0, 1, 2, 3].filter((index) => page === undefined || index === page - 1)

  return (
    <div>
      {!ready && (
        <p role="status" style={noticeStyle}>
          Fill the Input Sheet (length of head wall, gates, walls and the
          Level Book) to see the drawing.
        </p>
      )}

      {ready && result.missing.length > 0 && page === undefined && (
        <p role="status" style={noticeStyle}>
          Some values are still empty, so parts of the drawing may be wrong:{' '}
          {result.missing.join(', ')}.
        </p>
      )}

      {shown.map((index) => (
        <div key={index} style={{ marginBottom: '16px' }}>
          <EstimateHeading
            projectName={inputs.projectName}
            tabTitle={`Drawing, page ${index + 1}: ${titles[index]}`}
            workName={inputs.workName}
            estimateNumber={estimateNumber}
            villageName={villageName}
            districtName={districtName}
          />

          <div style={sheetStyle}>
            {pages[index] ? (
              <svg
                viewBox={`0 0 ${PAGE_W} ${pages[index]!.height}`}
                role="img"
                aria-label={`${titles[index]} of the Stop Dam`}
                fontFamily="Arial"
                style={{ width: '100%', maxWidth: '900px', display: 'block' }}
                dangerouslySetInnerHTML={{ __html: pages[index]!.svg }}
              />
            ) : (
              <p role="status" style={{ margin: 0 }}>
                {index === 3
                  ? 'Fill the Level Book in the Input Sheet to see this page.'
                  : 'Nothing to draw yet.'}
              </p>
            )}
          </div>
        </div>
      ))}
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
