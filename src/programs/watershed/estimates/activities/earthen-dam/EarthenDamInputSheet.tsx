import { basicInformationToFill } from '../../components/commonInputs'
import InputSubTabs from '../../components/InputSubTabs'
import ParticipantsEditor from '../../components/ParticipantsEditor'
import { participantsToFill } from '../../components/participants'
import type { ParticipantRow } from '../../components/participants'
import EarthenDamBasicInformation from './EarthenDamBasicInformation'
import EarthenDamTechnical from './EarthenDamTechnical'
import EarthenDamLevelBook from './EarthenDamLevelBook'
import { levelBookToFill, technicalToFill } from './earthenDamInputs'
import type { EarthenDamInputs } from './earthenDamInputs'

// =====================================================================
// Earthen Dam Input Sheet: the only sheet the field staff fill in.
//
// It has one sub-tab for each table behind the estimate:
//   Basic Information -> EarthenDamBasicInformation (common table)
//   Technical Details -> EarthenDamTechnical (estimate_earthen_dam)
//   Level Book        -> EarthenDamLevelBook (estimate_level_rows, and the
//                        bench mark in estimate_earthen_dam)
//   Participants      -> ParticipantsEditor (estimate_participants);
//                        Earthen Dam is not a Land Development structure,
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
  inputs: EarthenDamInputs
  onChange: (next: EarthenDamInputs) => void
  participants: ParticipantRow[]
  onParticipantsChange: (rows: ParticipantRow[]) => void
}

export default function EarthenDamInputSheet({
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
            <EarthenDamBasicInformation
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
          content: <EarthenDamTechnical inputs={inputs} onChange={onChange} />,
        },
        {
          key: 'levelbook',
          label: 'Level Book',
          toFill: levelBookToFill(inputs),
          content: <EarthenDamLevelBook inputs={inputs} onChange={onChange} />,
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
