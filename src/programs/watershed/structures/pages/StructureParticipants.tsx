import ParticipantsEditor from '../../estimates/components/ParticipantsEditor'
import type { ParticipantRow } from '../../estimates/components/participants'
import { totalLengthOf, lengthText } from '../../estimates/components/participants'
import {
  buttonStyle,
  cardStyle,
  errTextStyle,
  noteStyle,
  okTextStyle,
  primaryButtonStyle,
} from '../components/structureStyles'
import { countOf } from '../components/structureTypes'
import type { StructureData } from '../components/structureTypes'

// Actual participants of the structure. Same boxes as the estimate's
// Participant List. The Estimated list is shown only as counts.

export default function StructureParticipants({
  data,
  rows,
  canEdit,
  dirty,
  saving,
  message,
  onChange,
  onSave,
  onReset,
}: {
  data: StructureData
  rows: ParticipantRow[]
  canEdit: boolean
  dirty: boolean
  saving: boolean
  message: { ok: boolean; text: string } | null
  onChange: (rows: ParticipantRow[]) => void
  onSave: () => void
  onReset: () => void
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <p style={noteStyle}>
        Estimated: {data.estimatedParticipants.length} participant(s) (
        {countOf(data.estimatedParticipants, 'direct')} Direct,{' '}
        {countOf(data.estimatedParticipants, 'indirect')} Indirect). Actual
        so far: {rows.length} participant(s)
        {data.hasLength && <>, total length {lengthText(totalLengthOf(rows))} m</>}.
      </p>

      <div style={canEdit ? undefined : { pointerEvents: 'none', opacity: 0.75 }}>
        <ParticipantsEditor
          locationId={data.locationId}
          rows={rows}
          onChange={onChange}
          totalLength=""
          hideLength={!data.hasLength}
        />
      </div>

      <div style={{ ...cardStyle, display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
        <button
          type="button"
          style={canEdit && dirty && !saving ? primaryButtonStyle : { ...buttonStyle, opacity: 0.5, cursor: 'not-allowed' }}
          disabled={!canEdit || !dirty || saving}
          onClick={onSave}
        >
          {saving ? 'Saving…' : 'Save Participants'}
        </button>
        {dirty && (
          <button type="button" style={buttonStyle} onClick={onReset} disabled={saving}>
            Undo changes
          </button>
        )}
        {!canEdit && (
          <span style={{ color: '#64756D' }}>
            Only the Program Officer and Data Entry can change these.
          </span>
        )}
        {message && (
          <span role={message.ok ? 'status' : 'alert'} style={message.ok ? okTextStyle : errTextStyle}>
            {message.text}
          </span>
        )}
      </div>
    </div>
  )
}
