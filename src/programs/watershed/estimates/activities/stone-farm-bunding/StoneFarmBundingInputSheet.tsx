import { basicInformationToFill } from '../../components/commonInputs'
import InputSubTabs from '../../components/InputSubTabs'
import ParticipantsEditor from '../../components/ParticipantsEditor'
import { participantsToFill } from '../../components/participants'
import type { ParticipantRow } from '../../components/participants'
import StoneFarmBundingBasicInformation from './StoneFarmBundingBasicInformation'
import StoneFarmBundingTechnical from './StoneFarmBundingTechnical'
import { technicalToFill } from './stoneFarmBundingInputs'
import type { StoneFarmBundingInputs } from './stoneFarmBundingInputs'

// =====================================================================
// Stone Farm Bunding Input Sheet: the only sheet the field staff fill in.
//
// It has one sub-tab for each table behind the estimate:
//   Basic Information -> StoneFarmBundingBasicInformation (common table)
//   Technical Details -> StoneFarmBundingTechnical (own table)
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
  inputs: StoneFarmBundingInputs
  onChange: (next: StoneFarmBundingInputs) => void
  participants: ParticipantRow[]
  onParticipantsChange: (rows: ParticipantRow[]) => void
}

export default function StoneFarmBundingInputSheet({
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
            <StoneFarmBundingBasicInformation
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
            <StoneFarmBundingTechnical inputs={inputs} onChange={onChange} />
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
