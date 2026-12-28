import { useState } from 'react'
import {
  GREEN,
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
} from './structureStyles'
import { pagesValues } from './structurePages'
import type { PagesConfig } from './pagesTypes'
import type { StructureData } from './structureTypes'

// Technical Details of Earthen Dam, Farm Pond, Stop Dam and Gabion: pages of
// numbers, the same screen for all four (see components/structurePages.ts).
// Every page has the same three columns: Item, Estimated (grey, from the
// estimate) and Actual (typed in a white box, or calculated in a grey box).
// All pages are saved together with one Save button.

type Message = { ok: boolean; text: string } | null

export default function PagesTechnical({
  data,
  config,
  actual,
  canEdit,
  dirty,
  saving,
  message,
  onChange,
  onSave,
  onReset,
}: {
  data: StructureData
  config: PagesConfig
  actual: Record<string, string>
  canEdit: boolean
  dirty: boolean
  saving: boolean
  message: Message
  onChange: (next: Record<string, string>) => void
  onSave: () => void
  onReset: () => void
}) {
  const [pageNo, setPageNo] = useState(0)
  const page = config.pages[Math.min(pageNo, config.pages.length - 1)]
  const record = data.pages?.estimate ?? {}
  const saved = data.pages?.actual ?? {}
  const { estimated, calculated } = pagesValues(config, record, actual)

  // A page is "changed" when one of its typed boxes differs from the saved one.
  function pageChanged(index: number): boolean {
    return config.pages[index].rows.some(
      (row) =>
        'key' in row && row.input !== 'none' && (actual[row.key] ?? '') !== (saved[row.key] ?? '')
    )
  }

  function change(key: string, value: string, input: 'number' | 'whole' | 'text') {
    const pattern = input === 'whole' ? /^\d*$/ : input === 'number' ? /^\d*\.?\d*$/ : null

    if (pattern && !pattern.test(value)) return

    onChange({ ...actual, [key]: value })
  }

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '14px' }}>
        {config.pages.map((item, index) => (
          <button
            key={item.title}
            type="button"
            role="tab"
            aria-selected={index === pageNo}
            style={{
              ...(index === pageNo ? tabActiveStyle : tabStyle),
              padding: '6px 14px',
              fontSize: '13px',
            }}
            onClick={() => setPageNo(index)}
          >
            {item.title}
            {pageChanged(index) ? ' •' : ''}
          </button>
        ))}
      </div>

      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>Item</th>
            <th style={thStyle}>Estimated</th>
            <th style={thStyle}>Actual</th>
          </tr>
        </thead>
        <tbody>
          {page.rows.map((row) => {
            if ('heading' in row) {
              return (
                <tr key={row.heading}>
                  <td
                    colSpan={3}
                    style={{ ...tdLabelStyle, background: '#E8F2EB', color: GREEN, fontWeight: 700 }}
                  >
                    {row.heading}
                  </td>
                </tr>
              )
            }

            const id = `pg-${row.key}`
            const typed = row.input !== 'none'
            const isText = row.input === 'text'

            return (
              <tr key={row.key}>
                <td style={tdLabelStyle}>
                  <label htmlFor={typed ? id : undefined}>
                    {row.label}
                    {row.unit && (
                      <span style={{ fontWeight: 400, color: '#64756D' }}> ({row.unit})</span>
                    )}
                  </label>
                </td>
                <td style={tdBoxStyle}>
                  <div style={{ ...greyBoxStyle, ...(isText ? { textAlign: 'left', wordBreak: 'break-all' } : {}) }}>
                    {estimated[row.key] || '—'}
                  </div>
                </td>
                <td style={tdBoxStyle}>
                  {typed ? (
                    <input
                      id={id}
                      type="text"
                      inputMode={row.input === 'text' ? 'url' : 'decimal'}
                      maxLength={isText ? 500 : undefined}
                      disabled={!canEdit}
                      value={actual[row.key] ?? ''}
                      onChange={(event) =>
                        change(row.key, event.target.value, row.input as 'number' | 'whole' | 'text')
                      }
                      style={isText ? { ...inputBoxStyle, textAlign: 'left' } : inputBoxStyle}
                    />
                  ) : (
                    <div style={greyBoxStyle}>{calculated[row.key] || '—'}</div>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <p style={{ ...noteStyle, margin: '4px 0 12px' }}>
        White boxes are typed. Grey boxes fill by themselves. A dash (—) means
        the estimate has no such number, or it cannot be worked out yet.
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
