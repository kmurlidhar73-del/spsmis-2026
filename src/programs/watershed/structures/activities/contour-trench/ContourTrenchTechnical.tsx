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
  emptyTrenchRow,
  plain,
  trenchActualValue,
  trenchEstimatedValue,
  trenchTechnicalRows,
  trenchTotals,
} from '../../components/structureTypes'
import type {
  StructureData,
  TrenchNumbers,
  TrenchRow,
} from '../../components/structureTypes'

// Contour Trench: Technical Details (Actual), two pages.
//   1 Measurements  Estimated (grey) beside Actual: typed (white) or
//                   worked out from the rows of page 2 (grey).
//   2 Trench rows   one row for each row of trenches on the ground:
//                   how many trenches, their average length, Lat, Long.
// Each page has its own Save.

type Message = { ok: boolean; text: string } | null

const MAX_ROWS = 500

const smallButton: CSSProperties = { ...buttonStyle, padding: '6px 14px', fontSize: '13px' }
const smallPrimary: CSSProperties = { ...primaryButtonStyle, padding: '6px 14px', fontSize: '13px' }
const pill: CSSProperties = { ...tabStyle, padding: '6px 14px', fontSize: '13px' }
const pillActive: CSSProperties = { ...tabActiveStyle, padding: '6px 14px', fontSize: '13px' }

const gridHead: CSSProperties = {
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
  borderBottom: `1px solid ${GREY_LINE}`,
  verticalAlign: 'middle',
}

const cellInput: CSSProperties = {
  ...inputBoxStyle,
  padding: '6px 8px',
  fontSize: '14px',
}

function SaveLine({
  canEdit,
  dirty,
  saving,
  message,
  label,
  onSave,
  onReset,
}: {
  canEdit: boolean
  dirty: boolean
  saving: boolean
  message: Message
  label: string
  onSave: () => void
  onReset: () => void
}) {
  return (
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
        {saving ? 'Saving…' : label}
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
  )
}

export default function ContourTrenchTechnical({
  data,
  numbers,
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
  numbers: TrenchNumbers
  rows: TrenchRow[]
  canEdit: boolean
  numbersDirty: boolean
  rowsDirty: boolean
  saving: '' | 'numbers' | 'rows'
  numbersMessage: Message
  rowsMessage: Message
  onNumbersChange: (next: TrenchNumbers) => void
  onRowsChange: (next: TrenchRow[]) => void
  onSaveNumbers: () => void
  onSaveRows: () => void
  onResetNumbers: () => void
  onResetRows: () => void
}) {
  const [page, setPage] = useState<1 | 2>(1)
  const [ticked, setTicked] = useState<number[]>([])
  const trench = data.trench

  if (!trench) return null

  const totals = trenchTotals(rows, numbers.areaHa)

  function setRow(index: number, patch: Partial<TrenchRow>) {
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
          2 Trench rows ({rows.length}){rowsDirty ? ' •' : ''}
        </button>
        {page === 2 && (
          <>
            <span style={{ flex: 1 }} />
            <button
              type="button"
              style={canEdit && rows.length < MAX_ROWS ? smallPrimary : { ...smallButton, opacity: 0.5, cursor: 'not-allowed' }}
              disabled={!canEdit || rows.length >= MAX_ROWS}
              onClick={() => onRowsChange([...rows, { ...emptyTrenchRow }])}
            >
              + Add row
            </button>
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
              {trenchTechnicalRows.map((row) => {
                const typed = row.kind === 'typed'
                const id = `ct-${row.key}`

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
                        {trenchEstimatedValue(trench, row.key) || '—'}
                      </div>
                    </td>
                    <td style={tdBoxStyle}>
                      {typed ? (
                        <input
                          id={id}
                          type="text"
                          inputMode="decimal"
                          disabled={!canEdit}
                          value={numbers[row.key as keyof TrenchNumbers]}
                          onChange={(event) => {
                            if (/^\d*\.?\d*$/.test(event.target.value)) {
                              onNumbersChange({
                                ...numbers,
                                [row.key]: event.target.value,
                              })
                            }
                          }}
                          style={inputBoxStyle}
                        />
                      ) : (
                        <div style={greyBoxStyle}>
                          {trenchActualValue(numbers, rows, row.key) || '—'}
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          <p style={{ ...noteStyle, margin: '4px 0 12px' }}>
            Number of trenches, Total length and Average length of one trench
            are worked out from the Trench rows (page 2). Trenches per ha =
            Number of trenches ÷ Gross area. White boxes are typed; grey boxes
            fill by themselves.
          </p>

          <SaveLine
            canEdit={canEdit}
            dirty={numbersDirty}
            saving={saving === 'numbers'}
            message={numbersMessage}
            label="Save Technical Details"
            onSave={onSaveNumbers}
            onReset={onResetNumbers}
          />
        </>
      )}

      {page === 2 && (
        <>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: '820px', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <colgroup>
                <col style={{ width: '36px' }} />
                <col style={{ width: '52px' }} />
                <col style={{ width: '140px' }} />
                <col style={{ width: '140px' }} />
                <col style={{ width: '120px' }} />
                <col style={{ width: '120px' }} />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th style={gridHead} />
                  <th style={gridHead}>Row</th>
                  <th style={{ ...gridHead, textAlign: 'right' }}>No. of trenches</th>
                  <th style={{ ...gridHead, textAlign: 'right' }}>Avg length (m)</th>
                  <th style={gridHead}>Latitude</th>
                  <th style={gridHead}>Longitude</th>
                  <th style={gridHead}>Remark</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ ...gridCell, padding: '14px 8px', color: '#64756D' }}>
                      No rows yet. Press “+ Add row” to enter the first row of
                      trenches.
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
                      <input
                        type="text"
                        inputMode="numeric"
                        aria-label={`Row ${index + 1} No. of trenches`}
                        disabled={!canEdit}
                        value={row.trenchCount}
                        onChange={(event) => {
                          if (/^\d*$/.test(event.target.value)) {
                            setRow(index, { trenchCount: event.target.value })
                          }
                        }}
                        style={cellInput}
                      />
                    </td>
                    <td style={gridCell}>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Row ${index + 1} Avg length`}
                        disabled={!canEdit}
                        value={row.avgLength}
                        onChange={(event) => {
                          if (/^\d*\.?\d*$/.test(event.target.value)) {
                            setRow(index, { avgLength: event.target.value })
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
                    <td style={gridCell}>Total</td>
                    <td style={{ ...gridCell, textAlign: 'right', paddingRight: '16px' }}>
                      {plain(totals.trenches, 0) || '—'}
                    </td>
                    <td style={{ ...gridCell, textAlign: 'right', paddingRight: '16px' }}>
                      {plain(totals.avgLength, 2) || '—'}
                    </td>
                    <td style={gridCell} colSpan={3}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '8px',
                        }}
                      >
                        <span style={{ fontWeight: 400, color: '#64756D' }}>
                          {totals.totalLength !== null &&
                            `Total length ${plain(totals.totalLength, 2)} m`}
                        </span>
                        <span style={{ display: 'flex', gap: '8px' }}>
                          <button
                            type="button"
                            style={
                              canEdit && rows.length < MAX_ROWS
                                ? smallPrimary
                                : { ...smallButton, opacity: 0.5, cursor: 'not-allowed' }
                            }
                            disabled={!canEdit || rows.length >= MAX_ROWS}
                            onClick={() => onRowsChange([...rows, { ...emptyTrenchRow }])}
                          >
                            + Add row
                          </button>
                          {saveRowsButton}
                        </span>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <p style={{ ...noteStyle, margin: '12px 0' }}>
            Latitude and Longitude in decimal degrees (for example 21.654853,
            75.826072). A row needs both No. of trenches and Avg length. Rows
            with nothing typed are left out when you save. Rows are saved
            together with “Save rows”; the measurements on page 1 have their
            own Save.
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
