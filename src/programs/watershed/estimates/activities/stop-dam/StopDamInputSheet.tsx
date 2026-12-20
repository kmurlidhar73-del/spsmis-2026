import { basicInformationToFill } from '../../components/commonInputs'
import InputSubTabs from '../../components/InputSubTabs'
import ParticipantsEditor from '../../components/ParticipantsEditor'
import { participantsToFill } from '../../components/participants'
import type { ParticipantRow } from '../../components/participants'
import StopDamBasicInformation from './StopDamBasicInformation'
import StopDamTechnical from './StopDamTechnical'
import StopDamLevelBook from './StopDamLevelBook'
import { levelBookToFill, technicalToFill } from './stopDamInputs'
import type { StopDamInputs } from './stopDamInputs'

// =====================================================================
// Stop Dam Input Sheet: the only sheet the field staff fill in.
//
// It has one sub-tab for each table behind the estimate:
//   Basic Information -> StopDamBasicInformation (common table)
//   Technical Details -> StopDamTechnical (estimate_stop_dam)
//   Level Book        -> StopDamLevelBook (estimate_level_rows, and the
//                        bench mark in estimate_stop_dam)
//   Participants      -> ParticipantsEditor (estimate_participants);
//                        Stop Dam is not a Land Development structure,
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
  inputs: StopDamInputs
  onChange: (next: StopDamInputs) => void
  participants: ParticipantRow[]
  onParticipantsChange: (rows: ParticipantRow[]) => void
}

export default function StopDamInputSheet({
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
            <StopDamBasicInformation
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
          content: <StopDamTechnical inputs={inputs} onChange={onChange} />,
        },
        {
          key: 'levelbook',
          label: 'Level Book',
          toFill: levelBookToFill(inputs),
          content: <StopDamLevelBook inputs={inputs} onChange={onChange} />,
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
