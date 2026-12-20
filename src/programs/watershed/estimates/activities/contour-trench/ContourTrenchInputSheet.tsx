import { basicInformationToFill } from '../../components/commonInputs'
import InputSubTabs from '../../components/InputSubTabs'
import ParticipantsEditor from '../../components/ParticipantsEditor'
import { participantsToFill } from '../../components/participants'
import type { ParticipantRow } from '../../components/participants'
import ContourTrenchBasicInformation from './ContourTrenchBasicInformation'
import ContourTrenchTechnical from './ContourTrenchTechnical'
import { technicalToFill } from './contourTrenchInputs'
import type { ContourTrenchInputs } from './contourTrenchInputs'

// =====================================================================
// Contour Trench Input Sheet: the only sheet the field staff fill in.
//
// It has one sub-tab for each table behind the estimate:
//   Basic Information -> ContourTrenchBasicInformation (common table)
//   Technical Details -> ContourTrenchTechnical (own table)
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
  inputs: ContourTrenchInputs
  onChange: (next: ContourTrenchInputs) => void
  participants: ParticipantRow[]
  onParticipantsChange: (rows: ParticipantRow[]) => void
}

export default function ContourTrenchInputSheet({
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
            <ContourTrenchBasicInformation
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
          content: <ContourTrenchTechnical inputs={inputs} onChange={onChange} />,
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
              onChange={onParticipantsChange}
            />
          ),
        },
      ]}
    />
  )
}
