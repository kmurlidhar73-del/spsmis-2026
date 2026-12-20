import { basicInformationToFill } from '../../components/commonInputs'
import InputSubTabs from '../../components/InputSubTabs'
import ParticipantsEditor from '../../components/ParticipantsEditor'
import { participantsToFill } from '../../components/participants'
import type { ParticipantRow } from '../../components/participants'
import FarmPondBasicInformation from './FarmPondBasicInformation'
import FarmPondTechnical from './FarmPondTechnical'
import { technicalToFill } from './farmPondInputs'
import type { FarmPondInputs } from './farmPondInputs'

// =====================================================================
// Farm Pond Input Sheet: the only sheet the field staff fill in.
//
// It has one sub-tab for each table behind the estimate:
//   Basic Information -> FarmPondBasicInformation (common table)
//   Technical Details -> FarmPondTechnical (estimate_farm_pond)
//   Participants      -> ParticipantsEditor (estimate_participants);
//                        Farm Pond is not a Land Development structure,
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
  inputs: FarmPondInputs
  onChange: (next: FarmPondInputs) => void
  participants: ParticipantRow[]
  onParticipantsChange: (rows: ParticipantRow[]) => void
}

export default function FarmPondInputSheet({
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
            <FarmPondBasicInformation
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
          content: <FarmPondTechnical inputs={inputs} onChange={onChange} />,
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
