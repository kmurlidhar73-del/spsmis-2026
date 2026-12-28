import { useState } from 'react'
import type { CSSProperties } from 'react'
import {
  GREEN,
  GREY_LINE,
  buttonStyle,
  cardStyle,
  errTextStyle,
  greyBoxStyle,
  inputBoxStyle,
  noteStyle,
  okTextStyle,
  primaryButtonStyle,
  tabActiveStyle,
  tabStyle,
  tableStyle,
  tdBoxStyle,
  tdLabelStyle,
  thStyle,
} from '../../components/structureStyles'
import {
  emptyNaalaRow,
  naalaActualValue,
  naalaEstimatedValue,
  naalaRows as naalaDefs,
  naalaSide,
} from '../../components/structureTypes'
import type {
  NaalaNumbers,
  NaalaRow,
  StructureData,
} from '../../components/structureTypes'

// Naala Training: Technical Details (Actual), two pages.
//   1 Measurements        Estimated (grey, from the estimate) beside Actual:
//                         typed (white) or calculated (grey).
//   2 Treatment rows      one row for each stretch of treatment: Side (Left
//                         or Right), Length, Width, Depth, Lat, Long. The
//                         length of each side is the sum of its rows; the
//                         width and depth are the average of its rows.
// Each page has its own Save.

type Message = { ok: boolean; text: string } | null

const MAX_ROWS = 500

const smallButton: CSSProperties = { ...buttonStyle, padding: '6px 14px', fontSize: '13px' }
const smallPrimary: CSSProperties = { ...primaryButtonStyle, padding: '6px 14px', fontSize: '13px' }
const pill: CSSProperties = { ...tabStyle, padding: '6px 14px', fontSize: '13px' }
const pillActive: CSSProperties = { ...tabActiveStyle, padding: '6px 14px', fontSize: '13px' }

const gridHead: CSSProperties = {
  border: `1px solid ${GREY_LINE}`,
  padding: '8px 8px',
  background: GREEN,
  color: '#FFFFFF',
  textAlign: 'left',
  fontSize: '13px',
  fontWeight: 600,
  whiteSpace: 'nowrap',
}

const gridCell: CSSProperties = {
  padding: '4px 6px',
  border: `1px solid ${GREY_LINE}`,
  verticalAlign: 'middle',
}

const cellInput: CSSProperties = {
  ...inputBoxStyle,
  padding: '6px 8px',
  fontSize: '14px',
}

export default function NaalaTrainingTechnical({
  data,
  actual,
  rows,
  canEdit,
  numbersDirty,
  rowsDirty,
  saving,
  numbersMessage,
  rowsMessage,
  onNumbersChange,
  onRowsChange,
  onSaveNumbers,
  onSaveRows,
  onResetNumbers,
  onResetRows,
}: {
  data: StructureData
  actual: NaalaNumbers
  rows: NaalaRow[]
  canEdit: boolean
  numbersDirty: boolean
  rowsDirty: boolean
  saving: '' | 'numbers' | 'rows'
  numbersMessage: Message
  rowsMessage: Message
  onNumbersChange: (next: NaalaNumbers) => void
  onRowsChange: (next: NaalaRow[]) => void
  onSaveNumbers: () => void
  onSaveRows: () => void
  onResetNumbers: () => void
  onResetRows: () => void
}) {
  const [page, setPage] = useState<1 | 2>(1)
  const [ticked, setTicked] = useState<number[]>([])
  const left = naalaSide(rows, 'L').length
  const right = naalaSide(rows, 'R').length

  function setRow(index: number, patch: Partial<NaalaRow>) {
    onRowsChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  function deleteTicked() {
    if (ticked.length === 0) return

    if (
      !window.confirm(
        `Delete ${ticked.length} ticked row(s)? They are removed for good once you press Save rows.`
      )
    ) {
      return
    }

    onRowsChange(rows.filter((_, i) => !ticked.includes(i)))
    setTicked([])
  }

  const addButton = (
    <button
      type="button"
      style={
        canEdit && rows.length < MAX_ROWS
          ? smallPrimary
          : { ...smallButton, opacity: 0.5, cursor: 'not-allowed' }
      }
      disabled={!canEdit || rows.length >= MAX_ROWS}
      onClick={() => onRowsChange([...rows, { ...emptyNaalaRow }])}
    >
      + Add row
    </button>
  )

  const saveRowsButton = (
    <button
      type="button"
      style={
        canEdit && rowsDirty && saving !== 'rows'
          ? smallPrimary
          : { ...smallButton, opacity: 0.5, cursor: 'not-allowed' }
      }
      disabled={!canEdit || !rowsDirty || saving === 'rows'}
      onClick={() => {
        setTicked([])
        onSaveRows()
      }}
    >
      {saving === 'rows' ? 'Saving…' : 'Save rows'}
    </button>
  )

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '14px' }}>
        <button
          type="button"
          role="tab"
          aria-selected={page === 1}
          style={page === 1 ? pillActive : pill}
          onClick={() => setPage(1)}
        >
          1 Measurements{numbersDirty ? ' •' : ''}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={page === 2}
          style={page === 2 ? pillActive : pill}
          onClick={() => setPage(2)}
        >
          2 Treatment rows ({rows.length}){rowsDirty ? ' •' : ''}
        </button>
        {page === 2 && (
          <>
            <span style={{ flex: 1 }} />
            {addButton}
            <button
              type="button"
              style={canEdit && ticked.length > 0 ? smallButton : { ...smallButton, opacity: 0.5, cursor: 'not-allowed' }}
              disabled={!canEdit || ticked.length === 0}
              onClick={deleteTicked}
            >
              Delete ticked{ticked.length > 0 ? ` (${ticked.length})` : ''}
            </button>
            {rowsDirty && (
              <button
                type="button"
                style={smallButton}
                disabled={saving === 'rows'}
                onClick={() => {
                  setTicked([])
                  onResetRows()
                }}
              >
                Undo changes
              </button>
            )}
            {saveRowsButton}
          </>
        )}
      </div>

      {page === 1 && (
        <>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thStyle}>Item</th>
                <th style={thStyle}>Estimated</th>
                <th style={thStyle}>Actual</th>
              </tr>
            </thead>
            <tbody>
              {naalaDefs.map((row) => {
                if (row.kind === 'heading') {
                  return (
                    <tr key={row.label}>
                      <td
                        colSpan={3}
                        style={{ ...tdLabelStyle, background: '#E8F2EB', fontWeight: 700 }}
                      >
                        {row.label}
                      </td>
                    </tr>
                  )
                }

                const key = row.key as Exclude<typeof row.key, ''>
                const typed = row.kind === 'typed'
                const id = `st-${key}`

                return (
                  <tr key={key}>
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
                        {(data.naala ? naalaEstimatedValue(data.naala, key) : '') || '—'}
                      </div>
                    </td>
                    <td style={tdBoxStyle}>
                      {typed ? (
                        <input
                          id={id}
                          type="text"
                          inputMode="decimal"
                          disabled={!canEdit}
                          value={actual[key as keyof NaalaNumbers]}
                          onChange={(event) => {
                            if (/^\d*\.?\d*$/.test(event.target.value)) {
                              onNumbersChange({ ...actual, [key]: event.target.value })
                            }
                          }}
                          style={inputBoxStyle}
                        />
                      ) : (
                        <div style={greyBoxStyle}>
                          {naalaActualValue(actual, rows, key) || '—'}
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          <p style={{ ...noteStyle, margin: '4px 0 12px' }}>
            Catchment area and Slope of the nala bed are typed (white boxes).
            The Length, Width and Depth of the Left and Right sides fill by
            themselves (grey boxes) from the Treatment rows (page 2): the
            length is the total of the rows of that side, the width and depth
            their average.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
            <button
              type="button"
              style={
                canEdit && numbersDirty && saving !== 'numbers'
                  ? primaryButtonStyle
                  : { ...buttonStyle, opacity: 0.5, cursor: 'not-allowed' }
              }
              disabled={!canEdit || !numbersDirty || saving === 'numbers'}
              onClick={onSaveNumbers}
            >
              {saving === 'numbers' ? 'Saving…' : 'Save Technical Details'}
            </button>
            {numbersDirty && (
              <button type="button" style={buttonStyle} onClick={onResetNumbers} disabled={saving === 'numbers'}>
                Undo changes
              </button>
            )}
            {!canEdit && (
              <span style={{ color: '#64756D' }}>
                Only the Program Officer and Data Entry can change these.
              </span>
            )}
            {numbersMessage && (
              <span
                role={numbersMessage.ok ? 'status' : 'alert'}
                style={numbersMessage.ok ? okTextStyle : errTextStyle}
              >
                {numbersMessage.text}
              </span>
            )}
          </div>
        </>
      )}

      {page === 2 && (
        <>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: '980px', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <colgroup>
                <col style={{ width: '36px' }} />
                <col style={{ width: '52px' }} />
                <col style={{ width: '100px' }} />
                <col style={{ width: '110px' }} />
                <col style={{ width: '100px' }} />
                <col style={{ width: '100px' }} />
                <col style={{ width: '120px' }} />
                <col style={{ width: '120px' }} />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th style={gridHead} />
                  <th style={gridHead}>Row</th>
                  <th style={gridHead}>Side</th>
                  <th style={{ ...gridHead, textAlign: 'right' }}>Length (m)</th>
                  <th style={{ ...gridHead, textAlign: 'right' }}>Width (m)</th>
                  <th style={{ ...gridHead, textAlign: 'right' }}>Depth (m)</th>
                  <th style={gridHead}>Latitude</th>
                  <th style={gridHead}>Longitude</th>
                  <th style={gridHead}>Remark</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={9} style={{ ...gridCell, padding: '14px 8px', color: '#64756D' }}>
                      No rows yet. Press “+ Add row” to enter the first treatment row.
                    </td>
                  </tr>
                )}
                {rows.map((row, index) => (
                  <tr key={index}>
                    <td style={gridCell}>
                      <input
                        type="checkbox"
                        aria-label={`Tick row ${index + 1}`}
                        disabled={!canEdit}
                        checked={ticked.includes(index)}
                        onChange={(event) =>
                          setTicked(
                            event.target.checked
                              ? [...ticked, index]
                              : ticked.filter((i) => i !== index)
                          )
                        }
                      />
                    </td>
                    <td style={{ ...gridCell, fontWeight: 600 }}>{index + 1}</td>
                    <td style={gridCell}>
                      <select
                        aria-label={`Row ${index + 1} Side`}
                        disabled={!canEdit}
                        value={row.side}
                        onChange={(event) =>
                          setRow(index, { side: event.target.value as NaalaRow['side'] })
                        }
                        style={cellInput}
                      >
                        <option value="L">Left</option>
                        <option value="R">Right</option>
                      </select>
                    </td>
                    <td style={gridCell}>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Row ${index + 1} Length`}
                        disabled={!canEdit}
                        value={row.length}
                        onChange={(event) => {
                          if (/^\d*\.?\d*$/.test(event.target.value)) {
                            setRow(index, { length: event.target.value })
                          }
                        }}
                        style={cellInput}
                      />
                    </td>
                    <td style={gridCell}>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Row ${index + 1} Width`}
                        disabled={!canEdit}
                        value={row.width}
                        onChange={(event) => {
                          if (/^\d*\.?\d*$/.test(event.target.value)) {
                            setRow(index, { width: event.target.value })
                          }
                        }}
                        style={cellInput}
                      />
                    </td>
                    <td style={gridCell}>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Row ${index + 1} Depth`}
                        disabled={!canEdit}
                        value={row.depth}
                        onChange={(event) => {
                          if (/^\d*\.?\d*$/.test(event.target.value)) {
                            setRow(index, { depth: event.target.value })
                          }
                        }}
                        style={cellInput}
                      />
                    </td>
                    <td style={gridCell}>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Row ${index + 1} Latitude`}
                        disabled={!canEdit}
                        value={row.latitude}
                        onChange={(event) => {
                          if (/^-?\d*\.?\d*$/.test(event.target.value)) {
                            setRow(index, { latitude: event.target.value })
                          }
                        }}
                        style={{ ...cellInput, textAlign: 'left' }}
                      />
                    </td>
                    <td style={gridCell}>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Row ${index + 1} Longitude`}
                        disabled={!canEdit}
                        value={row.longitude}
                        onChange={(event) => {
                          if (/^-?\d*\.?\d*$/.test(event.target.value)) {
                            setRow(index, { longitude: event.target.value })
                          }
                        }}
                        style={{ ...cellInput, textAlign: 'left' }}
                      />
                    </td>
                    <td style={gridCell}>
                      <input
                        type="text"
                        aria-label={`Row ${index + 1} Remark`}
                        disabled={!canEdit}
                        maxLength={500}
                        value={row.remark}
                        onChange={(event) => setRow(index, { remark: event.target.value })}
                        style={{ ...cellInput, textAlign: 'left' }}
                      />
                    </td>
                  </tr>
                ))}
                {rows.length > 0 && (
                  <tr style={{ background: '#E8F2EB', fontWeight: 700 }}>
                    <td style={gridCell} />
                    <td style={gridCell} colSpan={5}>
                      Left: {left === null ? '—' : left} m · Right: {right === null ? '—' : right} m
                    </td>
                    <td style={gridCell} colSpan={2} />
                    <td style={gridCell}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                        {addButton}
                        {saveRowsButton}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <p style={{ ...noteStyle, margin: '12px 0' }}>
            Latitude and Longitude in decimal degrees (for example 21.654853,
            75.826072). Each row needs its Side, Length, Width and Depth. Rows with nothing typed are
            left out when you save. Rows are saved together with “Save rows”;
            the measurements on page 1 have their own Save.
          </p>

          {rowsMessage && (
            <span
              role={rowsMessage.ok ? 'status' : 'alert'}
              style={rowsMessage.ok ? okTextStyle : errTextStyle}
            >
              {rowsMessage.text}
            </span>
          )}
          {!canEdit && (
            <span style={{ color: '#64756D' }}>
              Only the Program Officer and Data Entry can change these.
            </span>
          )}
        </>
      )}
    </div>
  )
}
