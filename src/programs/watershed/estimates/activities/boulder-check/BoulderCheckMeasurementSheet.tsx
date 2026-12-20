import type { CSSProperties } from 'react'
import type { BoulderCheckInputs } from './boulderCheckInputs'
import { emptyReadingRow } from './boulderCheckInputs'
import { readingPoints } from './boulderCheckCalc'
import { round2 } from '../../components/rounding'
import {
  ReadOnly,
  gridStyle,
  hintStyle,
  legendStyle,
  problemListStyle,
  sectionStyle,
} from '../../components/InputFields'

// =====================================================================
// Input Sheet sub-tab: Measurement Sheet (cross section of the nala).
//
// One row for each reading taken in the field: the chainage (distance from
// the start of the cross section) and the height of the Boulder Check at
// that point. The rows are saved in the table
// estimate_boulder_check_readings. The length and the height of the
// Boulder Check are worked out from them.
// =====================================================================

type Props = {
  inputs: BoulderCheckInputs
  onChange: (next: BoulderCheckInputs) => void
}

export default function BoulderCheckMeasurementSheet({
  inputs,
  onChange,
}: Props) {
  function setReading(
    index: number,
    key: 'chainage' | 'height',
    value: string
  ) {
    onChange({
      ...inputs,
      readings: inputs.readings.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row
      ),
    })
  }

  function addReading() {
    onChange({
      ...inputs,
      readings: [...inputs.readings, { ...emptyReadingRow }],
    })
  }

  function removeReading(index: number) {
    onChange({
      ...inputs,
      readings: inputs.readings.filter((_, rowIndex) => rowIndex !== index),
    })
  }

  const readings = readingPoints(inputs)

  // Size of the Boulder Check, taken from the Measurement Sheet.
  const checkLength =
    readings.points.length >= 2
      ? round2(
          readings.points[readings.points.length - 1].chainage -
            readings.points[0].chainage
        )
      : null
  const checkHeight =
    readings.points.length >= 1
      ? Math.max(...readings.points.map((point) => point.height))
      : null

  return (
    <div>
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>
          Measurement Sheet (cross section of the nala)
        </legend>
        <p style={{ ...hintStyle, margin: '0 0 10px', color: '#64756D' }}>
          Add one row for each reading taken in the field: the chainage
          (distance from the start of the cross section) and the height of
          the Boulder Check at that point. Chainage must increase row by row.
        </p>

        <table style={readingTableStyle}>
          <thead>
            <tr>
              <th style={readingThStyle}>Sr. No.</th>
              <th style={readingThStyle}>Chainage (m)</th>
              <th style={readingThStyle}>Height (m)</th>
              <th style={readingThStyle}></th>
            </tr>
          </thead>
          <tbody>
            {inputs.readings.map((row, index) => (
              <tr key={index}>
                <td style={readingTdStyle}>{index + 1}</td>
                <td style={readingTdStyle}>
                  <input
                    aria-label={`Chainage of reading ${index + 1}`}
                    type="text"
                    inputMode="decimal"
                    value={row.chainage}
                    onChange={(event) => {
                      if (/^\d*\.?\d*$/.test(event.target.value)) {
                        setReading(index, 'chainage', event.target.value)
                      }
                    }}
                    style={inputStyle}
                  />
                </td>
                <td style={readingTdStyle}>
                  <input
                    aria-label={`Height of reading ${index + 1}`}
                    type="text"
                    inputMode="decimal"
                    value={row.height}
                    onChange={(event) => {
                      if (/^\d*\.?\d*$/.test(event.target.value)) {
                        setReading(index, 'height', event.target.value)
                      }
                    }}
                    style={inputStyle}
                  />
                </td>
                <td style={readingTdStyle}>
                  <button
                    type="button"
                    style={removeButtonStyle}
                    onClick={() => removeReading(index)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
            {inputs.readings.length === 0 && (
              <tr>
                <td style={readingTdStyle} colSpan={4}>
                  No readings yet. Press “Add row”.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <button type="button" style={addButtonStyle} onClick={addReading}>
          + Add row
        </button>

        <div style={{ ...gridStyle, marginTop: '16px' }}>
          <ReadOnly
            label="Length of Boulder Check (automatic)"
            value={checkLength === null ? '' : `${checkLength} m`}
          />
          <ReadOnly
            label="Height of Boulder Check (highest point, automatic)"
            value={checkHeight === null ? '' : `${checkHeight} m`}
          />
        </div>
      </fieldset>

      {readings.problem && (
        <ul role="alert" style={problemListStyle}>
          <li>Measurement Sheet: {readings.problem}</li>
        </ul>
      )}
    </div>
  )
}

const inputStyle: CSSProperties = {
  padding: '9px 10px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #AAB9B0',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '15px',
}

const readingTableStyle: CSSProperties = {
  width: '100%',
  maxWidth: '560px',
  borderCollapse: 'collapse',
  fontSize: '14px',
}

const readingThStyle: CSSProperties = {
  padding: '6px 8px',
  textAlign: 'left',
  background: '#E4EAE7',
  borderBottom: '1px solid #8C9A94',
  fontSize: '12px',
}

const readingTdStyle: CSSProperties = {
  padding: '4px 8px',
  borderBottom: '1px solid #E3E8E5',
}

const addButtonStyle: CSSProperties = {
  marginTop: '10px',
  padding: '8px 14px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #226C50',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '14px',
  fontWeight: 700,
  cursor: 'pointer',
}

const removeButtonStyle: CSSProperties = {
  padding: '6px 10px',
  background: '#FFFFFF',
  color: '#8A1C14',
  border: '1px solid #E5A5A0',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '13px',
  cursor: 'pointer',
}
