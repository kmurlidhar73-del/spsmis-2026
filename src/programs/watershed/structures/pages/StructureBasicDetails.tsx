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

export type BasicRow = {
  label: string
  estimated: string
  actual: string
  // A thin line is drawn above the first row of each group.
  groupStart?: boolean
}

// Actual days = the work days typed in the payments, added up.
function whole(value: string | undefined): string {
  const number = num(value)

  return number === null ? '' : number.toLocaleString('en-IN')
}

function days(amount: number | null, rate: number | null): string {
  if (amount === null || rate === null || rate <= 0) return ''

  return Math.round(amount / rate).toLocaleString('en-IN')
}

export function basicRows(data: StructureData): BasicRow[] {
  const total = num(data.grandTotal)
  const labour = num(data.labourCost)
  const skilled = num(data.skilledLabourCost)
  const wage = num(data.wageRate)
  const skilledWage = num(data.skilledWageRate)
  const community = num(data.communityContribution) ?? 0
  const coFund = num(data.coFundAmount) ?? 0

  const material =
    total !== null && labour !== null
      ? Math.round((total - labour - (skilled ?? 0)) * 100) / 100
      : null
  const share = total !== null ? Math.round((total - community - coFund) * 100) / 100 : null

  // ACTUAL: from the payments (Labour, Skilled labour, Vendor bills) and
  // the contribution entries. Days = the work days entered in the payments.
  // The rates are the estimate's own rates on both sides.
  const paid = data.paid
  const aLabour = num(paid?.labour)
  const aSkilled = num(paid?.skilled)
  const aMaterial = num(paid?.material)
  const aCoFund = num(paid?.coFund) ?? 0
  const aCommunity = num(paid?.community) ?? 0
  const aTotal =
    aLabour !== null && aSkilled !== null && aMaterial !== null
      ? Math.round((aLabour + aSkilled + aMaterial) * 100) / 100
      : null
  const aShare =
    aTotal !== null ? Math.round((aTotal - aCommunity - aCoFund) * 100) / 100 : null

  return [
    { label: 'Structure cost', estimated: rupees(total), actual: rupees(aTotal) },
    // Group 1: Structure cost = Co-fund + Community contribution + Project share
    {
      label: data.coProjectName ? `Co-fund (${data.coProjectName})` : 'Co-fund',
      estimated: rupees(coFund),
      actual: rupees(aCoFund),
      groupStart: true,
    },
    {
      label: 'Community contribution',
      estimated: rupees(community),
      actual: rupees(aCommunity),
    },
    { label: 'Project share', estimated: rupees(share), actual: rupees(aShare) },
    // Group 2: Structure cost = Labour + Skilled labour + Material
    {
      label: 'Labour cost',
      estimated: rupees(labour),
      actual: rupees(aLabour),
      groupStart: true,
    },
    // The estimate's rates are used on both sides.
    { label: 'Labour rate (per day)', estimated: rupees(wage), actual: rupees(wage) },
    {
      label: 'Person days',
      estimated: days(labour, wage),
      actual: whole(paid?.labourDays),
    },
    {
      label: 'Skilled labour cost',
      estimated: rupees(skilled ?? 0),
      actual: rupees(aSkilled),
    },
    {
      label: 'Skilled labour rate (per day)',
      estimated: rupees(skilledWage),
      actual: rupees(skilledWage),
    },
    {
      label: 'Skilled labour days',
      estimated: days(skilled, skilledWage),
      actual: whole(paid?.skilledDays),
    },
    { label: 'Material cost', estimated: rupees(material), actual: rupees(aMaterial) },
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
            <tr
              key={row.label}
              style={row.groupStart ? { borderTop: '2px solid #D5E3DA' } : undefined}
            >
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
        are worked out from Financial Entry (Labour, Skilled labour and
        Vendor payments, and Community contributions) and change by
        themselves. Nothing is typed on this tab.
      </p>
    </div>
  )
}
