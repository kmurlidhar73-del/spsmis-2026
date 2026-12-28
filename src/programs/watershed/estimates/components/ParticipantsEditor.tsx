import { useState } from 'react'
import type { CSSProperties } from 'react'
import {
  LandRecordPickerWindow,
  MemberPickerWindow,
} from './MasterPickerWindow'
import {
  MAX_PARTICIPANT_ROWS,
  areaText,
  emptyParticipantRow,
  lengthText,
  ownershipText,
  participantTypeOptions,
  toNumber,
  totalLengthOf,
  useParticipantMasters,
} from './participants'
import type { ParticipantRow, ParticipantType } from './participants'

// Participants box at the end of the Input Sheet. One compact row per
// participant. Staff choose the Land Record and the Participant in a window
// that shows the master list; Type (Direct / Indirect) is chosen from a
// drop-down right after the Participant; Length is typed; Latitude and
// Longitude are optional. All other details show on the Participant List
// tab.

type Props = {
  locationId: string
  rows: ParticipantRow[]
  onChange: (rows: ParticipantRow[]) => void
  // Total length typed in the Input Sheet (to compare with the list).
  totalLength: string
  // Some structures (Boulder Check) do not use a length per participant:
  // the field is hidden and the table keeps 0.
  hideLength?: boolean
}

type Picker = { index: number; kind: 'land' | 'member' } | null

export default function ParticipantsEditor({
  locationId,
  rows,
  onChange: onRowsChange,
  totalLength,
  hideLength,
}: Props) {
  const { landRecords, members, loading, error } =
    useParticipantMasters(locationId)
  const [picker, setPicker] = useState<Picker>(null)

  // With the length hidden, every row keeps an empty length.
  function onChange(next: ParticipantRow[]) {
    onRowsChange(
      hideLength ? next.map((row) => ({ ...row, length: '' })) : next
    )
  }

  const gridStyle: CSSProperties = hideLength
    ? { ...rowGridStyle, gridTemplateColumns: noLengthColumns }
    : rowGridStyle

  // ===== Section: changing rows ========================================

  function change(index: number, next: Partial<ParticipantRow>) {
    onChange(
      rows.map((row, position) =>
        position === index ? { ...row, ...next } : row
      )
    )
  }

  function addRow() {
    if (rows.length >= MAX_PARTICIPANT_ROWS) return

    onChange([...rows, { ...emptyParticipantRow }])
  }

  function removeRow(index: number) {
    onChange(rows.filter((_, position) => position !== index))
  }

  const usedLand = new Set(
    rows.map((row) => row.landRecordId).filter((id) => id !== '')
  )

  const total = totalLengthOf(rows)
  const inputTotal = toNumber(totalLength)
  const differs =
    rows.length > 0 &&
    inputTotal !== null &&
    Math.abs(total - inputTotal) > 0.0005

  return (
    <fieldset style={sectionStyle}>
      <legend style={legendStyle}>Participants</legend>

      <p style={hintTextStyle}>
        For each piece of land choose the Land Record and the Participant
        from the master list. Up to {MAX_PARTICIPANT_ROWS} rows. A Land
        Record can be used once; a Participant can have many rows. Village,
        Khasra, Area and other details show on the Participant List tab.
      </p>

      {error && (
        <p role="alert" style={errorStyle}>
          {error}
        </p>
      )}

      {loading && <p role="status">Loading Land Records and Participants…</p>}

      <div style={scrollStyle}>
        <style>{GRID_CSS}</style>
        <div style={tableMinStyle}>
          {rows.length > 0 && (
            <div className="pe-grid pe-head" style={{ ...gridStyle, ...headRowStyle }}>
              <span>No.</span>
              <span>Land Record</span>
              <span>Participant</span>
              <span>Type</span>
              {!hideLength && <span>Length (m)</span>}
              <span>Latitude</span>
              <span>Longitude</span>
              <span />
            </div>
          )}

          {rows.map((row, index) => {
            const land = landRecords.find((item) => item.id === row.landRecordId)
            const member = members.find((item) => item.id === row.memberId)

            const missing: string[] = []

            if (row.landRecordId === '') missing.push('Land Record')
            if (row.memberId === '') missing.push('Participant')
            if ((row.type ?? '') === '') missing.push('Type')
            if (!hideLength && toNumber(row.length) === null) {
              missing.push('Length')
            }

            const lat = toNumber(row.latitude)
            const lng = toNumber(row.longitude)
            const badCoordinate =
              (lat !== null && (lat < -90 || lat > 90)) ||
              (lng !== null && (lng < -180 || lng > 180))

            return (
              <div key={index} style={rowBoxStyle}>
                <div className="pe-grid" style={gridStyle}>
                  <strong>{index + 1}</strong>

                  <button
                    type="button"
                    style={land ? pickedButtonStyle : pickButtonStyle}
                    onClick={() => setPicker({ index, kind: 'land' })}
                  >
                    {land
                      ? `${land.khasraNo ?? '—'} — ${land.landOwner} · ${land.villageName} · ${areaText(land.areaHa)} ha · ${ownershipText(land.landType)}`
                      : 'Select Land Record'}
                  </button>

                  <button
                    type="button"
                    style={member ? pickedButtonStyle : pickButtonStyle}
                    onClick={() => setPicker({ index, kind: 'member' })}
                  >
                    {member
                      ? `${member.name} · ${member.villageName}`
                      : 'Select Participant'}
                  </button>

                  <select
                    aria-label="Participant type"
                    value={row.type ?? ''}
                    onChange={(event) =>
                      change(index, {
                        type: event.target.value as ParticipantType,
                      })
                    }
                    style={selectStyle}
                  >
                    <option value="">Select</option>
                    {participantTypeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>

                  {!hideLength && (
                    <NumberField
                      label="Length (m)"
                      value={row.length}
                      onChange={(value) => change(index, { length: value })}
                    />
                  )}
                  <NumberField
                    label="Latitude (optional)"
                    value={row.latitude}
                    allowNegative
                    onChange={(value) => change(index, { latitude: value })}
                  />
                  <NumberField
                    label="Longitude (optional)"
                    value={row.longitude}
                    allowNegative
                    onChange={(value) => change(index, { longitude: value })}
                  />

                  <button
                    type="button"
                    style={removeButtonStyle}
                    onClick={() => removeRow(index)}
                  >
                    Remove
                  </button>
                </div>

                {missing.length > 0 && (
                  <p style={warnStyle}>Still to fill: {missing.join(', ')}.</p>
                )}

                {badCoordinate && (
                  <p style={warnStyle}>
                    Latitude must be between -90 and 90, Longitude between
                    -180 and 180.
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div style={footerStyle}>
        <button
          type="button"
          style={
            rows.length >= MAX_PARTICIPANT_ROWS
              ? addDisabledStyle
              : addButtonStyle
          }
          disabled={rows.length >= MAX_PARTICIPANT_ROWS}
          onClick={addRow}
        >
          + Add participant
        </button>

        {!hideLength && (
          <span style={totalStyle}>
            Total length of participants: {lengthText(total)} m
          </span>
        )}
      </div>

      {!hideLength && differs && inputTotal !== null && (
        <p role="status" style={noticeStyle}>
          The participants' lengths add up to {lengthText(total)} m, but the
          Total length above is {lengthText(inputTotal)} m. You can still
          save.
        </p>
      )}

      {picker?.kind === 'land' && (
        <LandRecordPickerWindow
          records={landRecords}
          usedIds={usedLand}
          currentId={rows[picker.index]?.landRecordId ?? ''}
          onClose={() => setPicker(null)}
          onPick={(id) => {
            change(picker.index, { landRecordId: id })
            setPicker(null)
          }}
        />
      )}

      {picker?.kind === 'member' && (
        <MemberPickerWindow
          members={members}
          onClose={() => setPicker(null)}
          onPick={(id) => {
            change(picker.index, { memberId: id })
            setPicker(null)
          }}
        />
      )}
    </fieldset>
  )
}

// ---- small components ----------------------------------------------------

function NumberField({
  label,
  value,
  onChange,
  allowNegative,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  allowNegative?: boolean
}) {
  const pattern = allowNegative ? /^-?\d*\.?\d*$/ : /^\d*\.?\d*$/

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={label}
      value={value}
      onChange={(event) => {
        if (pattern.test(event.target.value)) onChange(event.target.value)
      }}
      style={inputStyle}
    />
  )
}

const sectionStyle: CSSProperties = {
  margin: '0 0 20px',
  padding: '16px 18px 18px',
  background: '#FFFFFF',
  border: '1px solid #B8C4BE',
  borderRadius: '8px',
}

const legendStyle: CSSProperties = {
  padding: '0 8px',
  fontWeight: 700,
}

const hintTextStyle: CSSProperties = {
  margin: '0 0 12px',
  fontSize: '13px',
  color: '#64756D',
}

const rowBoxStyle: CSSProperties = {
  margin: 0,
  padding: 0,
  background: '#FFFFFF',
}

// Clear lines around every cell, so the list reads as one grid.
const GRID_CSS = `
.pe-grid{gap:0 !important;align-items:stretch !important;padding:0 !important;
  border-left:1px solid #9DB5A8;border-top:1px solid #9DB5A8}
.pe-grid>*{border-right:1px solid #9DB5A8;border-bottom:1px solid #9DB5A8;
  padding:6px 8px;box-sizing:border-box;min-width:0;display:flex;align-items:center}
.pe-grid>input,.pe-grid>select,.pe-grid>button{display:block;width:100%;height:100%;
  border-radius:0;border-top:0;border-left:0}
.pe-head{background:#1F6B4E;color:#FFFFFF}`



const inputStyle: CSSProperties = {
  padding: '9px 10px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #AAB9B0',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '15px',
}






const selectStyle: CSSProperties = {
  ...inputStyle,
  fontSize: '14px',
}

const removeButtonStyle: CSSProperties = {
  padding: '5px 12px',
  background: '#F6C9C9',
  color: '#10242B',
  border: '1px solid #B24545',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '13px',
  fontWeight: 600,
  cursor: 'pointer',
}

const footerStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '12px 20px',
}

const addButtonStyle: CSSProperties = {
  padding: '10px 18px',
  background: '#226C50',
  color: '#FFFFFF',
  border: '1px solid #226C50',
  borderRadius: '8px',
  fontFamily: 'inherit',
  fontSize: '14px',
  fontWeight: 600,
  cursor: 'pointer',
}

const addDisabledStyle: CSSProperties = {
  ...addButtonStyle,
  background: '#9DB8AB',
  borderColor: '#9DB8AB',
  cursor: 'not-allowed',
}

const totalStyle: CSSProperties = {
  fontWeight: 700,
}

const warnStyle: CSSProperties = {
  margin: '10px 0 0',
  fontSize: '13px',
  color: '#8A5A00',
}

const noticeStyle: CSSProperties = {
  margin: '12px 0 0',
  padding: '10px 14px',
  background: '#FFF8E1',
  border: '1px solid #E8D48A',
  borderRadius: '8px',
  fontSize: '14px',
}

const errorStyle: CSSProperties = {
  padding: '12px 14px',
  background: '#FDECEA',
  border: '1px solid #E5A5A0',
  borderRadius: '8px',
  color: '#8A1C14',
}

const scrollStyle: CSSProperties = {
  overflowX: 'auto',
  marginBottom: '12px',
}

const tableMinStyle: CSSProperties = {
  minWidth: '1070px',
}

const rowGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns:
    '34px minmax(220px, 1.6fr) minmax(180px, 1.2fr) 110px 100px 120px 120px 80px',
  gap: '8px',
  alignItems: 'center',
}

const noLengthColumns =
  '34px minmax(220px, 1.6fr) minmax(180px, 1.2fr) 110px 120px 120px 80px'

const headRowStyle: CSSProperties = {
  padding: 0,
  fontSize: '13px',
  fontWeight: 700,
}

const pickButtonStyle: CSSProperties = {
  padding: '9px 10px',
  background: '#FFFFFF',
  color: '#64756D',
  border: '1px dashed #226C50',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '14px',
  textAlign: 'left',
  cursor: 'pointer',
}

const pickedButtonStyle: CSSProperties = {
  ...pickButtonStyle,
  background: '#E8F2EB',
  color: '#173A32',
  border: '1px solid #B8D3C2',
  fontSize: '13px',
}
