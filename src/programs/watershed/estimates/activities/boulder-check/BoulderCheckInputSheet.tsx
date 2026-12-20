import { basicInformationToFill } from '../../components/commonInputs'
import InputSubTabs from '../../components/InputSubTabs'
import ParticipantsEditor from '../../components/ParticipantsEditor'
import { participantsToFill } from '../../components/participants'
import type { ParticipantRow } from '../../components/participants'
import BoulderCheckBasicInformation from './BoulderCheckBasicInformation'
import BoulderCheckMeasurementSheet from './BoulderCheckMeasurementSheet'
import BoulderCheckTechnical from './BoulderCheckTechnical'
import { measurementToFill, technicalToFill } from './boulderCheckInputs'
import type { BoulderCheckInputs } from './boulderCheckInputs'

// =====================================================================
// Boulder Check Input Sheet: the only sheet the field staff fill in.
//
// It has one sub-tab for each table behind the estimate:
//   Basic Information -> BoulderCheckBasicInformation (common table)
//   Technical Details -> BoulderCheckTechnical (estimate_boulder_check)
//   Measurement Sheet -> BoulderCheckMeasurementSheet
//                        (estimate_boulder_check_readings)
//   Participants      -> ParticipantsEditor (estimate_participants);
//                        Boulder Check is not a Land Development structure,
//                        so the participants' Length is hidden.
//
// The sub-tabs share one draft and are saved together by the Save button of
// the estimate page. Basic Detail, Quantity Sheet, Abstract and Drawing are
// generated from what is filled in here.
// =====================================================================

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: BoulderCheckInputs
  onChange: (next: BoulderCheckInputs) => void
  participants: ParticipantRow[]
  onParticipantsChange: (rows: ParticipantRow[]) => void
}

export default function BoulderCheckInputSheet({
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
          toFill: basicInformationToFill(inputs),
          content: (
            <BoulderCheckBasicInformation
              locationId={locationId}
              locationName={locationName}
              locationSpsCode={locationSpsCode}
              inputs={inputs}
              onChange={onChange}
            />
          ),
        },
        {
          key: 'technical',
          label: 'Technical Details',
          toFill: technicalToFill(inputs),
          content: <BoulderCheckTechnical inputs={inputs} onChange={onChange} />,
        },
        {
          key: 'measurement',
          label: 'Measurement Sheet',
          toFill: measurementToFill(inputs),
          content: (
            <BoulderCheckMeasurementSheet inputs={inputs} onChange={onChange} />
          ),
        },
        {
          key: 'participants',
          label: 'Participants',
          toFill: participantsToFill(participants, true),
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
