import { basicInformationToFill } from '../../components/commonInputs'
import InputSubTabs from '../../components/InputSubTabs'
import ParticipantsEditor from '../../components/ParticipantsEditor'
import { participantsToFill } from '../../components/participants'
import type { ParticipantRow } from '../../components/participants'
import ContourBundBasicInformation from './ContourBundBasicInformation'
import ContourBundTechnical from './ContourBundTechnical'
import { technicalToFill } from './contourBundInputs'
import type { ContourBundInputs } from './contourBundInputs'

// =====================================================================
// Contour Bund Input Sheet: the only sheet the field staff fill in.
//
// It has one sub-tab for each table behind the estimate:
//   Basic Information -> ContourBundBasicInformation (common table)
//   Technical Details -> ContourBundTechnical (own table)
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
  inputs: ContourBundInputs
  onChange: (next: ContourBundInputs) => void
  participants: ParticipantRow[]
  onParticipantsChange: (rows: ParticipantRow[]) => void
}

export default function ContourBundInputSheet({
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
            <ContourBundBasicInformation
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
          content: <ContourBundTechnical inputs={inputs} onChange={onChange} />,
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
