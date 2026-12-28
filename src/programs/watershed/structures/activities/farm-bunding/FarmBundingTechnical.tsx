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
  simpleActualValue,
  simpleEstimatedValue,
  simpleRows,
} from '../../components/structureTypes'
import type {
  SimpleNumbers,
  StructureData,
} from '../../components/structureTypes'
import type { ParticipantRow } from '../../../estimates/components/participants'

// Earthen Farm Bunding (203) and Stone Farm Bunding (211): Technical
// Details (Actual) on one page. Estimated (grey) beside Actual: typed
// (white) or calculated (grey). Total length is the sum of the lengths of
// the Participants; Base width = Top width + (US slope + DS slope) x Height.

type Message = { ok: boolean; text: string } | null

export default function FarmBundingTechnical({
  data,
  numbers,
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
  numbers: SimpleNumbers
  participants: ParticipantRow[]
  canEdit: boolean
  dirty: boolean
  saving: boolean
  message: Message
  onChange: (next: SimpleNumbers) => void
  onSave: () => void
  onReset: () => void
}) {
  const simple = data.simple

  if (!simple) return null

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
          {simpleRows(simple.fields).map((row) => {
            const typed = row.kind === 'typed'
            const id = `fb-${row.key}`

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
                    {simpleEstimatedValue(simple, row.key) || '—'}
                  </div>
                </td>
                <td style={tdBoxStyle}>
                  {typed ? (
                    <input
                      id={id}
                      type="text"
                      inputMode={row.whole ? 'numeric' : 'decimal'}
                      disabled={!canEdit}
                      value={numbers[row.key as keyof SimpleNumbers]}
                      onChange={(event) => {
                        const pattern = row.whole ? /^\d*$/ : /^\d*\.?\d*$/

                        if (pattern.test(event.target.value)) {
                          onChange({ ...numbers, [row.key]: event.target.value })
                        }
                      }}
                      style={inputBoxStyle}
                    />
                  ) : (
                    <div style={greyBoxStyle}>
                      {simpleActualValue(numbers, participants, row.key) || '—'}
                    </div>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <p style={{ ...noteStyle, margin: '4px 0 12px' }}>
        Total length is the sum of the lengths on the Participants tab. Base
        width = Top width + (US slope + DS slope) × Height. White boxes are
        typed; grey boxes fill by themselves.
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
        <button
          type="button"
          style={
            canEdit && dirty && !saving
              ? primaryButtonStyle
              : { ...buttonStyle, opacity: 0.5, cursor: 'not-allowed' }
          }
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
