import {
  buttonStyle,
  cardStyle,
  errTextStyle,
  greyBoxStyle,
  inputBoxStyle,
  noteStyle,
  okTextStyle,
  primaryButtonStyle,
  tableStyle,
  tdBoxStyle,
  tdLabelStyle,
  thStyle,
} from '../../components/structureStyles'
import {
  actualValue,
  estimatedValue,
  technicalRows,
} from '../../components/structureTypes'
import type { StructureData, TechnicalNumbers } from '../../components/structureTypes'
import type { ParticipantRow } from '../../../estimates/components/participants'

// Technical Details: Estimated (grey, from the estimate) beside Actual.
// Actual boxes are typed (white) or calculated (grey).

export default function StructureTechnical({
  data,
  actual,
  participants,
  canEdit,
  dirty,
  saving,
  message,
  onChange,
  onSave,
  onReset,
}: {
  data: StructureData
  actual: TechnicalNumbers
  participants: ParticipantRow[]
  canEdit: boolean
  dirty: boolean
  saving: boolean
  message: { ok: boolean; text: string } | null
  onChange: (next: TechnicalNumbers) => void
  onSave: () => void
  onReset: () => void
}) {
  return (
    <div style={cardStyle}>
      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>Item</th>
            <th style={thStyle}>Estimated</th>
            <th style={thStyle}>Actual</th>
          </tr>
        </thead>
        <tbody>
          {technicalRows.map((row) => {
            const typed = row.kind === 'typed'
            const id = `st-${row.key}`

            return (
              <tr key={row.key}>
                <td style={tdLabelStyle}>
                  <label htmlFor={typed ? id : undefined}>
                    {row.label}
                    {row.unit && (
                      <span style={{ fontWeight: 400, color: '#64756D' }}>
                        {' '}
                        ({row.unit})
                      </span>
                    )}
                  </label>
                </td>
                <td style={tdBoxStyle}>
                  <div style={greyBoxStyle}>
                    {estimatedValue(data, row.key) || '—'}
                  </div>
                </td>
                <td style={tdBoxStyle}>
                  {typed ? (
                    <input
                      id={id}
                      type="text"
                      inputMode={row.whole ? 'numeric' : 'decimal'}
                      disabled={!canEdit}
                      value={actual[row.key as keyof TechnicalNumbers]}
                      onChange={(event) => {
                        const pattern = row.whole ? /^\d*$/ : /^\d*\.?\d*$/

                        if (pattern.test(event.target.value)) {
                          onChange({
                            ...actual,
                            [row.key]: event.target.value,
                          })
                        }
                      }}
                      style={inputBoxStyle}
                    />
                  ) : (
                    <div style={greyBoxStyle}>
                      {actualValue(actual, participants, row.key) || '—'}
                    </div>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <p style={{ ...noteStyle, margin: '4px 0 12px' }}>
        Total length is the sum of the lengths of the Actual participants
        (Participants tab). Base width = Top width + (US slope + DS slope) ×
        Height. Grey boxes fill by themselves; white boxes are typed.
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
        <button
          type="button"
          style={canEdit && dirty && !saving ? primaryButtonStyle : { ...buttonStyle, opacity: 0.5, cursor: 'not-allowed' }}
          disabled={!canEdit || !dirty || saving}
          onClick={onSave}
        >
          {saving ? 'Saving…' : 'Save Technical Details'}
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
