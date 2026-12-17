import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import StopDamAbstractSheet from './StopDamAbstractSheet'
import StopDamBasicDetail from './StopDamBasicDetail'
import StopDamDesign from './StopDamDesign'
import StopDamDrawing from './StopDamDrawing'
import StopDamQuantitySheet from './StopDamQuantitySheet'
import type { StopDamInputs } from './stopDamInputs'
import ParticipantListSheet from '../../components/ParticipantListSheet'
import type { ParticipantRow } from '../../components/participants'

// Print / PDF of the whole estimate. It is invisible on screen. When the
// person presses Print, the browser prints ONLY this: Basic Detail, Design, Quantity
// Sheet, Abstract, the four Drawing pages and Participant List, each sheet starting on its own A4 portrait page.
// "Save as PDF" in the print window makes the PDF.

type Props = {
  inputs: StopDamInputs
  locationId: string
  locationName: string
  estimateNumber: string
  villageName: string
  districtName: string
  participants: ParticipantRow[]
}

const printCss = `
#estimate-print-root { display: none; }

@media print {
  @page { size: A4 portrait; margin: 10mm; }

  #root { display: none !important; }

  #estimate-print-root {
    display: block;
    font-family: Arial, sans-serif;
    font-size: 12px;
    color: #000;
    background: #fff;
  }

  #estimate-print-root * {
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  #estimate-print-root .print-sheet {
    break-after: page;
  }

  /* Tighter tables so each sheet fits an A4 portrait page. */
  #estimate-print-root .print-sheet td,
  #estimate-print-root .print-sheet th {
    padding: 3px 5px !important;
    font-size: 10.5px !important;
  }

  #estimate-print-root .print-sheet:last-child {
    break-after: auto;
  }

  /* Participant List has 13 columns: smaller text so it fits A4 portrait. */
  #estimate-print-root .participant-print td,
  #estimate-print-root .participant-print th {
    padding: 2px 3px !important;
    font-size: 8.5px !important;
    overflow-wrap: anywhere;
  }

  /* Dark, clear gridlines on every table in the printout. */
  #estimate-print-root table { border-collapse: collapse !important; }
  #estimate-print-root .print-sheet td,
  #estimate-print-root .print-sheet th {
    border: 1px solid #333 !important;
  }

  #estimate-print-root table { width: 100%; }
  #estimate-print-root tr { break-inside: avoid; }
  #estimate-print-root thead { display: table-header-group; }
}
`

export default function StopDamPrintView({
  inputs,
  locationId,
  locationName,
  estimateNumber,
  villageName,
  districtName,
  participants,
}: Props) {
  const [container] = useState(() => {
    const element = document.createElement('div')
    element.id = 'estimate-print-root'

    return element
  })

  useEffect(() => {
    document.body.appendChild(container)

    return () => {
      container.remove()
    }
  }, [container])

  return createPortal(
    <>
      <style>{printCss}</style>

      <div className="print-sheet">
        <StopDamBasicDetail
          inputs={inputs}
          locationId={locationId}
          locationName={locationName}
          estimateNumber={estimateNumber}
          villageName={villageName}
          districtName={districtName}
        />
      </div>

      <div className="print-sheet">
        <StopDamDesign
          inputs={inputs}
          estimateNumber={estimateNumber}
          villageName={villageName}
          districtName={districtName}
        />
      </div>

      <div className="print-sheet">
        <StopDamQuantitySheet
          inputs={inputs}
          locationName={locationName}
          estimateNumber={estimateNumber}
          villageName={villageName}
          districtName={districtName}
        />
      </div>

      <div className="print-sheet">
        <StopDamAbstractSheet
          inputs={inputs}
          locationName={locationName}
          estimateNumber={estimateNumber}
          villageName={villageName}
          districtName={districtName}
        />
      </div>

      <div className="print-sheet">
        <StopDamDrawing
          page={1}
          inputs={inputs}
          locationName={locationName}
          estimateNumber={estimateNumber}
          villageName={villageName}
          districtName={districtName}
        />
      </div>

      <div className="print-sheet">
        <StopDamDrawing
          page={2}
          inputs={inputs}
          locationName={locationName}
          estimateNumber={estimateNumber}
          villageName={villageName}
          districtName={districtName}
        />
      </div>

      <div className="print-sheet">
        <StopDamDrawing
          page={3}
          inputs={inputs}
          locationName={locationName}
          estimateNumber={estimateNumber}
          villageName={villageName}
          districtName={districtName}
        />
      </div>

      <div className="print-sheet">
        <StopDamDrawing
          page={4}
          inputs={inputs}
          locationName={locationName}
          estimateNumber={estimateNumber}
          villageName={villageName}
          districtName={districtName}
        />
      </div>

      {participants.length > 0 && (
        <div className="print-sheet participant-print">
          <ParticipantListSheet
            locationId={locationId}
            participants={participants}
            projectName={inputs.projectName}
            workName={inputs.workName}
            estimateNumber={estimateNumber}
            villageName={villageName}
            districtName={districtName}
          />
        </div>
      )}
    </>,
    container
  )
}
