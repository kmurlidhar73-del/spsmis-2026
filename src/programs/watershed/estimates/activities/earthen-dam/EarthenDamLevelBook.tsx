import type { CSSProperties } from 'react'
import type { EarthenDamInputs, LevelRow } from './earthenDamInputs'
import { emptyLevelRow } from './earthenDamInputs'
import { calculateEarthenDam } from './earthenDamCalc'
import {
  ReadOnly,
  gridStyle,
  hintStyle,
  legendStyle,
  problemListStyle,
  sectionStyle,
} from '../../components/InputFields'

// =====================================================================
// Input Sheet sub-tab: Level Book (cross section of the nala).
//
// The bench mark (its back sight and RL) is saved in estimate_earthen_dam;
// the rows of the Level Book (chainage, BS, IS, FS) are saved in
// estimate_level_rows, one row per point, in the order shown. HI, RL and
// the height of the dam are calculated on the screen.
// =====================================================================

type Props = {
  inputs: EarthenDamInputs
  onChange: (next: EarthenDamInputs) => void
}

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function EarthenDamLevelBook({ inputs, onChange }: Props) {
  function set(key: keyof EarthenDamInputs, value: string) {
    onChange({ ...inputs, [key]: value })
  }

  function setReading(index: number, key: keyof LevelRow, value: string) {
    onChange({
      ...inputs,
      levelRows: inputs.levelRows.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row
      ),
    })
  }

  function addReading() {
    onChange({
      ...inputs,
      levelRows: [...inputs.levelRows, { ...emptyLevelRow }],
    })
  }

  function removeReading(index: number) {
    onChange({
      ...inputs,
      levelRows: inputs.levelRows.filter((_, rowIndex) => rowIndex !== index),
    })
  }

  // ---- Checks shown while typing ----------------------------------------
  const problems: string[] = []

  const chainages = inputs.levelRows
    .map((row) => toNumber(row.chainage))
    .filter((value): value is number => value !== null)

  chainages.forEach((value, index) => {
    if (index > 0 && value <= chainages[index - 1]) {
      problems.push('Level book: chainage must increase row by row.')
    }
  })

  inputs.levelRows.forEach((row, index) => {
    if (row.is.trim() !== '' && row.fs.trim() !== '') {
      problems.push(
        `Level book row ${index + 1}: type either IS or FS, not both (a change point has FS and BS).`
      )
    }
  })

  const shown = problems.filter((text, index) => problems.indexOf(text) === index)

  const result = calculateEarthenDam(inputs)
  const bookOk = result.missing.every(
    (m) => !m.startsWith('Level book') && !m.startsWith('Bench mark')
  )
  const levelsReady = bookOk && inputs.freeboard.trim() !== ''
  const bookReady = result.stations.length >= 2 && bookOk
  const designed = (value: number, ready: boolean, unit: string) =>
    ready ? `${value} ${unit}` : ''

  return (
    <div>
      {/* ---------------- Level book ---------------- */}
      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Level Book (cross section of the nala)</legend>
        <p style={{ ...hintStyle, margin: '0 0 10px', color: '#64756D' }}>
          First row is the bench mark (BM): type its back sight (BS) and its
          RL. The BM is only used for the calculation. Then the first point
          is the TBL point (top of the dam, height 0) at chainage 0, followed
          by A, B, C ... Type an IS for a normal point. The last point of a
          station has an FS. A change point (where the instrument is moved)
          has an FS and a BS in the same row. HI = RL + BS and stays the same
          until the next BS. RL = HI - IS (or FS). Height of dam = TBL - RL.
          Chainage must increase row by row.
        </p>

        <table style={readingTableStyle}>
          <colgroup>
            <col style={{ width: '70px' }} />
            <col style={{ width: '64px' }} />
            <col style={{ width: '100px' }} />
            <col style={{ width: '90px' }} />
            <col style={{ width: '90px' }} />
            <col style={{ width: '90px' }} />
            <col style={{ width: '90px' }} />
            <col style={{ width: '100px' }} />
            <col style={{ width: '130px' }} />
            <col style={{ width: '96px' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={readingThStyle}>Station</th>
              <th style={readingThStyle}>Point</th>
              <th style={readingThStyle}>Chainage (m)</th>
              <th style={readingThStyle}>BS</th>
              <th style={readingThStyle}>IS</th>
              <th style={readingThStyle}>FS</th>
              <th style={readingThStyle}>HI (m)</th>
              <th style={readingThStyle}>RL (m)</th>
              <th style={readingThStyle}>Height of dam (TBL - RL) (m)</th>
              <th style={readingThStyle}></th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={readingTdStyle}>1</td>
              <td style={readingTdStyle}>BM</td>
              <td style={readingTdStyle}>—</td>
              <td style={readingTdStyle}>
                <input
                  aria-label="Bench mark back sight"
                  type="text"
                  inputMode="decimal"
                  value={inputs.bmBs}
                  onChange={(event) => {
                    if (/^\d*\.?\d*$/.test(event.target.value)) {
                      set('bmBs', event.target.value)
                    }
                  }}
                  style={tableInputStyle}
                />
              </td>
              <td style={readingTdStyle}></td>
              <td style={readingTdStyle}></td>
              <td style={readingTdStyle}>
                {inputs.bmBs.trim() !== '' && inputs.bmRl.trim() !== ''
                  ? Number((Number(inputs.bmRl) + Number(inputs.bmBs)).toFixed(2))
                  : ''}
              </td>
              <td style={readingTdStyle}>
                <input
                  aria-label="Bench mark RL"
                  type="text"
                  inputMode="decimal"
                  value={inputs.bmRl}
                  onChange={(event) => {
                    if (/^\d*\.?\d*$/.test(event.target.value)) {
                      set('bmRl', event.target.value)
                    }
                  }}
                  style={tableInputStyle}
                />
              </td>
              <td style={readingTdStyle}></td>
              <td style={readingTdStyle}></td>
            </tr>
            {inputs.levelRows.map((row, index) => {
              const info = result.book[index]
              const station = result.stations.find(
                (item) => item.point === info?.point
              )
              const cell = (key: keyof LevelRow, label: string) => (
                <td style={readingTdStyle}>
                  <input
                    aria-label={`${label} of point ${info?.point}`}
                    type="text"
                    inputMode="decimal"
                    value={row[key]}
                    onChange={(event) => {
                      if (/^\d*\.?\d*$/.test(event.target.value)) {
                        setReading(index, key, event.target.value)
                      }
                    }}
                    style={tableInputStyle}
                  />
                </td>
              )

              return (
                <tr key={index}>
                  <td style={readingTdStyle}>{info?.station ?? ''}</td>
                  <td style={readingTdStyle}>{info?.point ?? ''}</td>
                  {cell('chainage', 'Chainage')}
                  {cell('bs', 'BS')}
                  {cell('is', 'IS')}
                  {cell('fs', 'FS')}
                  <td style={readingTdStyle}>{station ? station.hi : ''}</td>
                  <td style={readingTdStyle}>{info?.rl ?? ''}</td>
                  <td style={readingTdStyle}>{station && bookOk ? station.height : ''}</td>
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
              )
            })}
          </tbody>
        </table>

        <button type="button" style={addButtonStyle} onClick={addReading}>
          + Add row
        </button>

        <div style={{ ...gridStyle, marginTop: '16px' }}>
          <ReadOnly
            label="Length of dam (automatic)"
            value={designed(result.design.damLength, bookReady, 'm')}
          />
          <ReadOnly
            label="Height of dam, maximum (automatic)"
            value={designed(result.design.maxHeight, bookReady && levelsReady, 'm')}
          />
        </div>
      </fieldset>


      {shown.length > 0 && (
        <ul role="alert" style={problemListStyle}>
          {shown.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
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
  minWidth: '830px',
  maxWidth: '1100px',
  tableLayout: 'fixed',
  borderCollapse: 'collapse',
  fontSize: '14px',
}

const tableInputStyle: CSSProperties = {
  ...inputStyle,
  width: '100%',
  boxSizing: 'border-box',
  padding: '7px 8px',
}

const readingThStyle: CSSProperties = {
  padding: '6px 8px',
  textAlign: 'left',
  background: '#E4EAE7',
  borderBottom: '1px solid #8C9A94',
  fontSize: '13px',
  fontWeight: 700,
  lineHeight: 1.25,
  verticalAlign: 'bottom',
  whiteSpace: 'normal',
  wordBreak: 'normal',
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
