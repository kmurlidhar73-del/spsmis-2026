import { basicInformationToFill } from '../../components/commonInputs'
import BasicInformation from '../../components/BasicInformation'
import InputSubTabs from '../../components/InputSubTabs'
import ParticipantsEditor from '../../components/ParticipantsEditor'
import {
  NumberField,
  sectionStyle,
  legendStyle,
  gridStyle,
} from '../../components/InputFields'
import { participantsToFill } from '../../components/participants'
import type { ParticipantRow } from '../../components/participants'
import { estimatedAmountToFill } from './plantationInputs'
import type { PlantationInputs } from './plantationInputs'

// =====================================================================
// Plantation Input Sheet (simple structure).
//
// Sub-tabs:
//   Basic Information -> the common Basic Information boxes (Project,
//                        Village, Funder ...) and the compulsory
//                        Estimated Amount, typed by hand.
//   Participants      -> ParticipantsEditor (estimate_participants)
//
// No calculation sheets: Basic Detail, Quantity Sheet, Abstract and
// Drawing are not used for this structure. The Estimated Amount is saved
// as the Grand Total.
// =====================================================================

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: PlantationInputs
  onChange: (next: PlantationInputs) => void
  participants: ParticipantRow[]
  onParticipantsChange: (rows: ParticipantRow[]) => void
}

export default function PlantationInputSheet({
  locationId,
  locationName,
  locationSpsCode,
  inputs,
  onChange,
  participants,
  onParticipantsChange,
}: Props) {
  return (
    <InputSubTabs
      tabs={[
        {
          key: 'basic',
          label: 'Basic Information',
          toFill: basicInformationToFill(inputs) + estimatedAmountToFill(inputs),
          content: (
            <div>
              <BasicInformation
                idPrefix="plant"
                locationId={locationId}
                locationName={locationName}
                locationSpsCode={locationSpsCode}
                inputs={inputs}
                onChange={onChange}
              />

              <fieldset style={sectionStyle}>
                <legend style={legendStyle}>Estimated Amount</legend>
                <div style={gridStyle}>
                  <NumberField
                    id="plant-estimated-amount"
                    label="Estimated Amount (Rs)"
                    unit="Rs"
                    value={inputs.estimatedAmount}
                    onChange={(value) =>
                      onChange({ ...inputs, estimatedAmount: value })
                    }
                  />
                </div>
              </fieldset>
            </div>
          ),
        },
        {
          key: 'participants',
          label: 'Participants',
          toFill: participantsToFill(participants, false),
          content: (
            <ParticipantsEditor
              locationId={locationId}
              rows={participants}
              totalLength=""
              hideLength
              onChange={onParticipantsChange}
            />
          ),
        },
      ]}
    />
  )
}
