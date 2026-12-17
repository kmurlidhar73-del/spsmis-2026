import type { CSSProperties } from 'react'
import { calculateEarthenDam } from './earthenDamCalc'
import type { StationTable } from './earthenDamCalc'
import type { EarthenDamInputs } from './earthenDamInputs'
import EstimateHeading from '../../components/EstimateHeading'

// Quantity Sheet: generated from the Input Sheet. Nothing is typed here.

type Props = {
  inputs: EarthenDamInputs
  locationName: string
  estimateNumber: string
  villageName: string
  districtName: string
}

function show(value: number | undefined): string {
  if (value === undefined) return ''

  return value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export default function EarthenDamQuantitySheet({
  inputs,
  estimateNumber,
  villageName,
  districtName,
}: Props) {
  const result = calculateEarthenDam(inputs)

  return (
    <div>
      {result.missing.length > 0 && (
        <p role="status" style={noticeStyle}>
          Fill these in the Input Sheet to complete the quantities:{' '}
          {result.missing.join(', ')}.
        </p>
      )}

      <EstimateHeading
        projectName={inputs.projectName}
        tabTitle="Quantity Sheet"
        workName={inputs.workName}
        estimateNumber={estimateNumber}
        villageName={villageName}
        districtName={districtName}
      />

      <div style={tableWrapStyle}>
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={thStyle}>Sr. No.</th>
              <th style={thStyle}>Item</th>
              <th style={thStyleRight}>Nos / %</th>
              <th style={{ ...thStyle, minWidth: '130px' }}>Unit</th>
              <th style={thStyleRight}>Length in meter</th>
              <th style={thStyleRight}>Average width in meter</th>
              <th style={thStyleRight}>Height / Depth in meter</th>
              <th style={thStyleRight}>Total Quantity</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => {
              const rowStyle: CSSProperties =
                row.kind === 'heading'
                  ? { background: '#E4EAE7', fontWeight: 700 }
                  : row.kind === 'total'
                    ? { background: '#E8F2EB', fontWeight: 700 }
                    : {}

              return (
                <tr key={row.key} style={rowStyle}>
                  <td style={tdStyle}>{row.sr}</td>
                  <td style={{ ...tdStyle, whiteSpace: 'pre-line' }}>
                    {row.item}
                  </td>
                  <td style={tdStyleRight}>{row.nos ?? ''}</td>
                  <td style={{ ...tdStyle, whiteSpace: 'nowrap', minWidth: '130px' }}>
                    {row.unit ?? ''}
                  </td>
                  <td style={tdStyleRight}>{show(row.length)}</td>
                  <td style={tdStyleRight}>{show(row.width)}</td>
                  <td style={tdStyleRight}>{show(row.height)}</td>
                  <td style={tdStyleRight}>{show(row.quantity)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {result.tables.map((table) => (
        <StationTableView key={table.key} table={table} />
      ))}
    </div>
  )
}

function StationTableView({ table }: { table: StationTable }) {
  return (
    <div style={{ marginTop: '22px', breakInside: 'avoid' }}>
      <h3 style={tableTitleStyle}>{table.title}</h3>
      <p style={tableNoteStyle}>{table.note}</p>
      <div style={tableWrapStyle}>
        <table style={tableStyle}>
          <thead>
            <tr>
              {table.columns.map((column, index) => (
                <th key={column} style={index < 2 ? thStyle : thStyleRight}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((cells, rowIndex) => (
              <tr key={rowIndex}>
                {cells.map((cell, index) => (
                  <td key={index} style={tdStyleRight}>
                    {cell === null ? '' : show(cell)}
                  </td>
                ))}
              </tr>
            ))}
            <tr style={{ background: '#E8F2EB', fontWeight: 700 }}>
              <td
                style={tdStyle}
                colSpan={table.columns.length - 1}
              >
                {table.totalLabel} ({table.unit})
              </td>
              <td style={tdStyleRight}>{show(table.total)}</td>
            </tr>
            {table.extra.map((line) => (
              <tr key={line.label} style={{ background: '#E8F2EB', fontWeight: 700 }}>
                <td style={tdStyle} colSpan={table.columns.length - 1}>
                  {line.label} ({line.unit})
                </td>
                <td style={tdStyleRight}>{show(line.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const tableTitleStyle: CSSProperties = {
  margin: '0 0 4px',
  fontSize: '15px',
}

const tableNoteStyle: CSSProperties = {
  margin: '0 0 6px',
  fontSize: '12px',
  color: '#4A5A53',
}

const noticeStyle: CSSProperties = {
  margin: '0 0 12px',
  padding: '10px 14px',
  background: '#FFF8E1',
  border: '1px solid #E8D48A',
  borderRadius: '8px',
  fontSize: '14px',
}

const tableWrapStyle: CSSProperties = {
  overflowX: 'auto',
  background: '#FFFFFF',
  border: '1px solid #B8C4BE',
}

const tableStyle: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '14px',
}

const thStyle: CSSProperties = {
  padding: '8px 10px',
  textAlign: 'left',
  background: '#E4EAE7',
  borderBottom: '1px solid #8C9A94',
  borderRight: '1px solid #C3CCC7',
  fontSize: '12px',
}

const thStyleRight: CSSProperties = {
  ...thStyle,
  textAlign: 'right',
}

const tdStyle: CSSProperties = {
  padding: '8px 10px',
  borderBottom: '1px solid #E3E8E5',
  borderRight: '1px solid #E3E8E5',
  verticalAlign: 'top',
}

const tdStyleRight: CSSProperties = {
  ...tdStyle,
  textAlign: 'right',
  whiteSpace: 'nowrap',
}