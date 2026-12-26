import {
  cardStyle,
  greyBoxStyle,
  noteStyle,
  tableStyle,
  tdBoxStyle,
  tdLabelStyle,
  thStyle,
} from '../components/structureStyles'
import { num, rupees } from '../components/structureTypes'
import type { StructureData } from '../components/structureTypes'

// Basic Details: money numbers. ESTIMATED is read from the sanctioned
// estimate. ACTUAL is calculated from Financial Entry (Payments and
// Contributions); every box is grey because nothing is typed here.

export type BasicRow = { label: string; estimated: string; actual: string }

const NOT_YET = '—'

export function basicRows(data: StructureData): BasicRow[] {
  const total = num(data.grandTotal)
  const labour = num(data.labourCost)
  const wage = num(data.wageRate)
  const community = num(data.communityContribution) ?? 0
  const coFund = num(data.coFundAmount) ?? 0

  const material =
    total !== null && labour !== null ? Math.round((total - labour) * 100) / 100 : null
  const share = total !== null ? Math.round((total - community - coFund) * 100) / 100 : null
  const days =
    labour !== null && wage !== null && wage > 0 ? Math.round(labour / wage) : null

  return [
    {
      label: 'Project cost / Actual cost',
      estimated: rupees(total),
      actual: NOT_YET,
    },
    { label: 'Labour cost', estimated: rupees(labour), actual: NOT_YET },
    {
      // The estimate's wage rate is used on both sides.
      label: 'Labour rate (per day)',
      estimated: rupees(wage),
      actual: rupees(wage),
    },
    { label: 'Material cost', estimated: rupees(material), actual: NOT_YET },
    { label: 'Project share', estimated: rupees(share), actual: NOT_YET },
    {
      label: 'Community contribution',
      estimated: rupees(community),
      actual: NOT_YET,
    },
    {
      label: data.coProjectName
        ? `Co-fund (${data.coProjectName})`
        : 'Co-fund',
      estimated: rupees(coFund),
      actual: NOT_YET,
    },
    {
      label: 'Employment (person days)',
      estimated: days === null ? '' : days.toLocaleString('en-IN'),
      actual: NOT_YET,
    },
  ]
}

export default function StructureBasicDetails({
  data,
}: {
  data: StructureData
}) {
  const rows = basicRows(data)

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
          {rows.map((row) => (
            <tr key={row.label}>
              <td style={tdLabelStyle}>{row.label}</td>
              <td style={tdBoxStyle}>
                <div style={greyBoxStyle}>{row.estimated || '—'}</div>
              </td>
              <td style={tdBoxStyle}>
                <div style={greyBoxStyle}>{row.actual || '—'}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p style={{ ...noteStyle, marginTop: '12px' }}>
        Estimated figures come from the sanctioned estimate. Actual figures
        are worked out from Financial Entry (Labour and Vendor Payments, and
        Contributions). Financial Entry is not connected yet, so they show
        “—” for now. Nothing is typed on this tab.
      </p>
    </div>
  )
}
