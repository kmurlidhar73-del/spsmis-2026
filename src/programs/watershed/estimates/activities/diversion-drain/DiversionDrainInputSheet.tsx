import { basicInformationToFill } from '../../components/commonInputs'
import InputSubTabs from '../../components/InputSubTabs'
import ParticipantsEditor from '../../components/ParticipantsEditor'
import { participantsToFill } from '../../components/participants'
import type { ParticipantRow } from '../../components/participants'
import DiversionDrainBasicInformation from './DiversionDrainBasicInformation'
import DiversionDrainTechnical from './DiversionDrainTechnical'
import { technicalToFill } from './diversionDrainInputs'
import type { DiversionDrainInputs } from './diversionDrainInputs'

// =====================================================================
// Diversion Drain Input Sheet: the only sheet the field staff fill in.
//
// It has one sub-tab for each table behind the estimate:
//   Basic Information -> DiversionDrainBasicInformation (common table)
//   Technical Details -> DiversionDrainTechnical (own table)
//   Participants      -> ParticipantsEditor (estimate_participants)
// There is no Level Book sub-tab: this structure does not use one.
//
// The three sub-tabs share one draft and are saved together by the Save
// button of the estimate page. Basic Detail, Quantity Sheet, Abstract and
// Drawing are generated from what is filled in here.
// =====================================================================

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: DiversionDrainInputs
  onChange: (next: DiversionDrainInputs) => void
  participants: ParticipantRow[]
  onParticipantsChange: (rows: ParticipantRow[]) => void
}

export default function DiversionDrainInputSheet({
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
            <DiversionDrainBasicInformation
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
          content: (
            <DiversionDrainTechnical inputs={inputs} onChange={onChange} />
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
              totalLength={inputs.totalLength}
              onChange={onParticipantsChange}
            />
          ),
        },
      ]}
    />
  )
}
