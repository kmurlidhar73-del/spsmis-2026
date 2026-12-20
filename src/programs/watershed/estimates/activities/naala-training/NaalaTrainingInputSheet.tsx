import { basicInformationToFill } from '../../components/commonInputs'
import InputSubTabs from '../../components/InputSubTabs'
import ParticipantsEditor from '../../components/ParticipantsEditor'
import { participantsToFill } from '../../components/participants'
import type { ParticipantRow } from '../../components/participants'
import NaalaTrainingBasicInformation from './NaalaTrainingBasicInformation'
import NaalaTrainingTechnical from './NaalaTrainingTechnical'
import { technicalToFill } from './naalaTrainingInputs'
import type { NaalaTrainingInputs } from './naalaTrainingInputs'

// =====================================================================
// Naala Training Input Sheet: the only sheet the field staff fill in.
//
// It has one sub-tab for each table behind the estimate:
//   Basic Information -> NaalaTrainingBasicInformation (common table)
//   Technical Details -> NaalaTrainingTechnical (own table)
//   Participants      -> ParticipantsEditor (estimate_participants);
//                        Naala Training is not a Land Development
//                        structure, so the participants' Length is hidden.
// There is no Level Book sub-tab: this structure does not use one.
//
// The three sub-tabs share one draft and are saved together by the Save
// button of the estimate page. Basic Detail, Quantity Sheet and
// Abstract are generated from what is filled in here.
// =====================================================================

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: NaalaTrainingInputs
  onChange: (next: NaalaTrainingInputs) => void
  participants: ParticipantRow[]
  onParticipantsChange: (rows: ParticipantRow[]) => void
}

export default function NaalaTrainingInputSheet({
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
            <NaalaTrainingBasicInformation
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
          content: <NaalaTrainingTechnical inputs={inputs} onChange={onChange} />,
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
