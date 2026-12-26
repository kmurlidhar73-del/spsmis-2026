import {
  buildWorkbook,
  newSheet,
  setCell,
  mergeCells,
} from '../../estimates/export/xlsxWriter'
import {
  downloadBytes,
  safeFileName,
} from '../../estimates/export/excelCommon'

// Printouts of one saved Payment:
//   Labour Demand Sheet  (PDF)  one row per labour (S-Labour on the same
//                               sheet, marked in the Category column)
//   Vendor Demand Sheet  (PDF)  one row per vendor bill
//   Bank Payment List    (PDF + Excel) one row per ACCOUNT NUMBER: rows of
//                               the demand sheets with the same account
//                               number are added together.
// PDFs are made like the other printouts of this software: a print window
// opens and the person chooses "Save as PDF".

export type PrintLine = {
  kind: 'LABOUR' | 'SKILLED' | 'VENDOR'
  payeeCode: string | null
  payeeName: string
  accountHolder: string | null
  bankName: string | null
  branchName: string | null
  ifscCode: string | null
  accountNumber: string | null
  workDays: number | null
  amount: string
  deduction: string
  contribAmount: string
  maintFund: string
  receiptNumbers: string | null
  payable: string
  billNumber?: string | null
}

export type PrintPayment = {
  entryNo: number
  fromDate: string
  toDate: string
  measureDate: string
  musterNumber: string | null
  lines: PrintLine[]
}

export type PrintHead = {
  projectName: string
  locationName: string
  structureName: string
  asNo: string
}

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function paise(value: string | number | null | undefined): number {
  const number = Number(value)

  return Number.isFinite(number) ? Math.round(number * 100 + 1e-7) : 0
}

function rupees(paiseValue: number): string {
  return (paiseValue / 100).toFixed(2)
}

function dateText(value: string): string {
  if (!value) return ''

  const [year, month, day] = value.split('-')

  return `${day}-${month}-${year}`
}

const PAGE_CSS = `
  @page { size: A4 landscape; margin: 10mm 15mm 10mm 20mm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 10px; color: #000; }
  h2 { margin: 0 0 10px; text-align: center; font-size: 16px; }
  .head { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  .head { table-layout: fixed; }
  .head td { padding: 3px 0; font-size: 11px; vertical-align: top; width: 33.33%; }
  .head td.l { text-align: left; }
  .head td.m { text-align: center; }
  .head td.r { text-align: right; }
  table.grid { width: 100%; border-collapse: collapse; }
  table.grid th, table.grid td { border: 1px solid #000; padding: 3px 4px; }
  table.grid th { background: #E8F2EB; text-align: center; }
  table.grid thead { display: table-header-group; }
  table.grid tr { page-break-inside: avoid; }
  td.n { text-align: right; white-space: nowrap; }
  td.c { text-align: center; }
  tr.total td { font-weight: bold; background: #F3F3F3; }
  .sign { margin-top: 38px; display: flex; justify-content: space-between; font-size: 10.5px; }
`

function openPrint(title: string, body: string): void {
  const win = window.open('', '_blank')

  if (!win) {
    window.alert('The print window was blocked. Allow pop-ups for this site and try again.')
    return
  }

  win.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>` +
      `<style>${PAGE_CSS}</style></head><body>${body}` +
      '<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script>' +
      '</body></html>'
  )
  win.document.close()
}

function headerBlock(
  title: string,
  head: PrintHead,
  payment: PrintPayment,
  withMuster: boolean
): string {
  // Two rows, three blocks: Project + Structure at the left corner,
  // Location + A.S. No. in the centre, From-To + M.B. Date at the right corner.
  const asLine =
    `<b>A.S. No.:</b> ${esc(head.asNo)}` +
    (withMuster
      ? ` &nbsp;&nbsp; <b>Muster Roll No.:</b> ${esc(payment.musterNumber ?? '')}`
      : '')

  return (
    `<h2>${esc(title)}</h2>` +
    '<table class="head"><tr>' +
    `<td class="l"><b>Project:</b> ${esc(head.projectName)}</td>` +
    `<td class="m"><b>Location:</b> ${esc(head.locationName)}</td>` +
    `<td class="r"><b>From:</b> ${esc(dateText(payment.fromDate))} &nbsp; <b>To:</b> ${esc(dateText(payment.toDate))}</td>` +
    '</tr><tr>' +
    `<td class="l"><b>Structure:</b> ${esc(head.structureName)}</td>` +
    `<td class="m">${asLine}</td>` +
    `<td class="r"><b>M.B. Date:</b> ${esc(dateText(payment.measureDate))}</td>` +
    '</tr></table>'
  )
}

// ---- Labour Demand Sheet ---------------------------------------------------

export function printLabourDemand(head: PrintHead, payment: PrintPayment): void {
  const lines = payment.lines.filter((line) => line.kind !== 'VENDOR')

  if (lines.length === 0) {
    window.alert('This payment has no Labour or S-Labour rows.')
    return
  }

  const total = { amount: 0, deduction: 0, contrib: 0, maint: 0, payable: 0 }
  const rows = lines
    .map((line, index) => {
      total.amount += paise(line.amount)
      total.deduction += paise(line.deduction)
      total.contrib += paise(line.contribAmount)
      total.maint += paise(line.maintFund)
      total.payable += paise(line.payable)

      return (
        '<tr>' +
        `<td class="c">${index + 1}</td>` +
        `<td>${esc(line.payeeCode)}</td>` +
        `<td>${esc(line.accountHolder)}</td>` +
        `<td>${esc(line.bankName)}</td>` +
        `<td>${esc(line.ifscCode)}</td>` +
        `<td>${esc(line.accountNumber)}</td>` +
        `<td>${esc(line.payeeName)}</td>` +
        `<td class="c">${line.kind === 'SKILLED' ? 'S-Labour' : 'Labour'}</td>` +
        `<td class="n">${esc(line.workDays)}</td>` +
        `<td class="n">${esc(rupees(paise(line.amount)))}</td>` +
        `<td class="n">${esc(rupees(paise(line.deduction)))}</td>` +
        `<td class="n">${esc(rupees(paise(line.contribAmount)))}</td>` +
        `<td class="n">${esc(rupees(paise(line.maintFund)))}</td>` +
        `<td>${esc(line.receiptNumbers)}</td>` +
        `<td class="n">${esc(rupees(paise(line.payable)))}</td></tr>`
      )
    })
    .join('')

  openPrint(
    `Labour Demand Sheet ${payment.entryNo}`,
    headerBlock('Labour Demand Sheet', head, payment, true) +
      '<table class="grid"><thead><tr>' +
      [
        'SR',
        'Member ID',
        'Account holder',
        'Bank',
        'IFSC',
        'Account number',
        'Name of labour',
        'Category',
        'Work days',
        'Wages',
        'Deduct.',
        'Contrib.',
        'Maint. Fund',
        'Receipt number',
        'Payable',
      ]
        .map((name) => `<th>${name}</th>`)
        .join('') +
      `</tr></thead><tbody>${rows}` +
      '<tr class="total"><td colspan="9" class="n">Total</td>' +
      `<td class="n">${rupees(total.amount)}</td>` +
      `<td class="n">${rupees(total.deduction)}</td>` +
      `<td class="n">${rupees(total.contrib)}</td>` +
      `<td class="n">${rupees(total.maint)}</td><td></td>` +
      `<td class="n">${rupees(total.payable)}</td></tr></tbody></table>` +
      '<div class="sign"><span>Prepared by</span><span>Program Officer</span><span>Accounts</span></div>'
  )
}

// ---- Vendor Demand Sheet ---------------------------------------------------

export function printVendorDemand(head: PrintHead, payment: PrintPayment): void {
  const lines = payment.lines.filter((line) => line.kind === 'VENDOR')

  if (lines.length === 0) {
    window.alert('This payment has no Vendor rows.')
    return
  }

  const total = { amount: 0, deduction: 0, contrib: 0, maint: 0, payable: 0 }
  const rows = lines
    .map((line, index) => {
      total.amount += paise(line.amount)
      total.deduction += paise(line.deduction)
      total.contrib += paise(line.contribAmount)
      total.maint += paise(line.maintFund)
      total.payable += paise(line.payable)

      return (
        '<tr>' +
        `<td class="c">${index + 1}</td>` +
        `<td>${esc(line.payeeCode)}</td>` +
        `<td>${esc(line.payeeName)}${line.billNumber ? ` (Bill ${esc(line.billNumber)})` : ''}</td>` +
        `<td>${esc(line.accountHolder)}</td>` +
        `<td>${esc(line.bankName)}</td>` +
        `<td>${esc(line.ifscCode)}</td>` +
        `<td>${esc(line.accountNumber)}</td>` +
        `<td class="n">${esc(rupees(paise(line.amount)))}</td>` +
        `<td class="n">${esc(rupees(paise(line.deduction)))}</td>` +
        `<td class="n">${esc(rupees(paise(line.contribAmount)))}</td>` +
        `<td class="n">${esc(rupees(paise(line.maintFund)))}</td>` +
        `<td>${esc(line.receiptNumbers)}</td>` +
        `<td class="n">${esc(rupees(paise(line.payable)))}</td></tr>`
      )
    })
    .join('')

  openPrint(
    `Vendor Demand Sheet ${payment.entryNo}`,
    headerBlock('Vendor Demand Sheet', head, payment, false) +
      '<table class="grid"><thead><tr>' +
      [
        'SR',
        'Vendor ID',
        'Vendor name',
        'Account holder',
        'Bank',
        'IFSC',
        'Account number',
        'Amount',
        'Misc. Dedn.',
        'Contrib.',
        'Maint.',
        'Receipt number',
        'Payable',
      ]
        .map((name) => `<th>${name}</th>`)
        .join('') +
      `</tr></thead><tbody>${rows}` +
      '<tr class="total"><td colspan="7" class="n">Total</td>' +
      `<td class="n">${rupees(total.amount)}</td>` +
      `<td class="n">${rupees(total.deduction)}</td>` +
      `<td class="n">${rupees(total.contrib)}</td>` +
      `<td class="n">${rupees(total.maint)}</td><td></td>` +
      `<td class="n">${rupees(total.payable)}</td></tr></tbody></table>` +
      '<div class="sign"><span>Prepared by</span><span>Program Officer</span><span>Accounts</span></div>'
  )
}

// ---- Bank Payment List -----------------------------------------------------

type BankRow = {
  accountHolder: string
  bankName: string
  branchName: string
  ifscCode: string
  accountNumber: string
  paise: number
}

// One row per account number: labour, S-labour and vendor rows together.
export function bankRows(payment: PrintPayment): BankRow[] {
  const byAccount = new Map<string, BankRow>()

  for (const line of payment.lines) {
    const account = (line.accountNumber ?? '').trim()
    const key = account !== '' ? account : `NOACC-${line.payeeName}-${line.kind}`
    const found = byAccount.get(key)

    if (found) {
      found.paise += paise(line.payable)
    } else {
      byAccount.set(key, {
        accountHolder: line.accountHolder || line.payeeName,
        bankName: line.bankName ?? '',
        branchName: line.branchName ?? '',
        ifscCode: line.ifscCode ?? '',
        accountNumber: account,
        paise: paise(line.payable),
      })
    }
  }

  return [...byAccount.values()]
}

export function printBankList(head: PrintHead, payment: PrintPayment): void {
  const list = bankRows(payment)
  const total = list.reduce((sum, row) => sum + row.paise, 0)
  const rows = list
    .map(
      (row, index) =>
        '<tr>' +
        `<td class="c">${index + 1}</td>` +
        `<td>${esc(row.accountHolder)}</td>` +
        `<td>${esc(row.bankName)}</td>` +
        `<td>${esc(row.branchName)}</td>` +
        `<td>${esc(row.ifscCode)}</td>` +
        `<td>${esc(row.accountNumber)}</td>` +
        `<td class="n">${rupees(row.paise)}</td></tr>`
    )
    .join('')

  openPrint(
    `Bank Payment List ${payment.entryNo}`,
    headerBlock('Bank Payment List', head, payment, false) +
      '<table class="grid"><thead><tr>' +
      [
        'SR',
        'Account holder',
        'Bank',
        'Branch',
        'IFSC',
        'Account number',
        'Net payable',
      ]
        .map((name) => `<th>${name}</th>`)
        .join('') +
      `</tr></thead><tbody>${rows}` +
      `<tr class="total"><td colspan="6" class="n">Total (${list.length} accounts)</td>` +
      `<td class="n">${rupees(total)}</td></tr></tbody></table>` +
      '<div class="sign"><span>Prepared by</span><span>Program Officer</span><span>Accounts</span></div>'
  )
}

export async function downloadBankExcel(
  head: PrintHead,
  payment: PrintPayment
): Promise<void> {
  const list = bankRows(payment)
  const sheet = newSheet('Bank Payment List', true)
  const headStyle = { bold: true, fill: 'E8F2EB', border: true, align: 'center' as const }
  const cell = { border: true }
  const money = { border: true, numFmt: '#,##0.00', align: 'right' as const }

  mergeCells(sheet, 1, 1, 7, 1, {
    value: `Bank Payment List - ${head.structureName} - Entry ${payment.entryNo}`,
    style: { bold: true, size: 13 },
  })

  const titles = [
    'SR',
    'Account holder',
    'Bank',
    'Branch',
    'IFSC',
    'Account number',
    'Net payable',
  ]

  titles.forEach((title, index) =>
    setCell(sheet, index + 1, 3, { value: title, style: headStyle })
  )

  list.forEach((row, index) => {
    const at = index + 4

    setCell(sheet, 1, at, { value: index + 1, style: cell })
    setCell(sheet, 2, at, { value: row.accountHolder, style: cell })
    setCell(sheet, 3, at, { value: row.bankName, style: cell })
    setCell(sheet, 4, at, { value: row.branchName, style: cell })
    setCell(sheet, 5, at, { value: row.ifscCode, style: cell })
    // Account number as TEXT so Excel never turns it into 1.2E+11.
    setCell(sheet, 6, at, { value: row.accountNumber, style: cell })
    setCell(sheet, 7, at, { value: row.paise / 100, style: money })
  })

  const last = list.length + 3
  const totalAt = last + 1

  mergeCells(sheet, 1, totalAt, 6, totalAt, {
    value: 'Total',
    style: { bold: true, border: true, align: 'right' },
  })
  setCell(sheet, 7, totalAt, {
    formula: `SUM(G4:G${last})`,
    value: list.reduce((sum, row) => sum + row.paise, 0) / 100,
    style: { ...money, bold: true },
  })

  ;[6, 28, 22, 22, 14, 22, 16].forEach((width, index) =>
    sheet.colWidths.set(index + 1, width)
  )

  downloadBytes(
    await buildWorkbook([sheet]),
    `${safeFileName(`Bank Payment List ${head.structureName} ${payment.entryNo}`)}.xlsx`
  )
}
