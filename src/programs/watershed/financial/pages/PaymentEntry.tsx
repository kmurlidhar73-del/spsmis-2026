import { useCallback, useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import FindStructure from '../../common/FindStructure'
import PageHeader from '../../common/PageHeader'
import { statusLabels } from '../../common/FindStructure'
import type { StructureData } from '../../structures/components/structureTypes'
import {
  GREEN,
  GREEN_DARK,
  GREEN_SOFT,
  GREY_FILL,
  GREY_LINE,
  MUTED,
  buttonStyle,
  chipStyle,
  errorBoxStyle,
  greyBoxStyle,
  noteStyle,
  okTextStyle,
  primaryButtonStyle,
  smallLabelStyle,
} from '../../structures/components/structureStyles'
import {
  downloadBankExcel,
  printLabourDemand,
  printVendorDemand,
} from './paymentPrint'
import type { PrintHead, PrintLine, PrintPayment } from './paymentPrint'

// Payment Entry (Financial Entry, Location level; structure level).
//
// Choose a structure. The list shows the payments of that structure with
// their totals. Add / Edit opens ONE window:
//   - Entry ID = a Measurement Book entry (one entry = one payment).
//   - Add Labour / Add S-Labour / Add Vendor: tick the people or vendors;
//     rows are added in the ORDER OF THE TICKS (first tick = first row).
//   - A receipt (contribution) or a purchase bill can be mapped in ONE
//     payment only; once mapped it is hidden from the other payments.
//   - Paid = N : can be saved and changed again. Paid = Y : locked. Only the
//     Program Admin can correct an ACCOUNT NUMBER (never an amount).
//   - After saving: Labour Demand, Vendor Demand and Bank Payment List.
//
// FUTURE (not built): Data Entry submits -> Program Officer approves ->
// then print. The database already has status / submitted_* / approved_*.

type Kind = 'LABOUR' | 'SKILLED' | 'VENDOR'

type PaymentRow = {
  id: string
  entryNo: number
  mbEntryId: string
  createdOn: string
  fromDate: string
  toDate: string
  measureDate: string
  measureAmount: string
  tAmount: string
  miscDed: string
  contribAmount: string
  maintFund: string
  netAmount: string
  paid: boolean
  paidDate: string | null
  requisitionNo: string | null
}

type Totals = {
  tAmount: string
  miscDed: string
  contribAmount: string
  maintFund: string
  netAmount: string
}

type MbEntry = {
  id: string
  entryNo: number
  fromDate: string
  toDate: string
  measureDate: string
  amount: string
}

type Person = {
  memberId: string
  name: string
  fatherHusbandName: string
  sssmId: string | null
  accountNumber: string | null
  accountHolder: string | null
  bankName: string | null
}

type Receipt = {
  id: string
  memberId: string | null
  vendorId: string | null
  labourCategory: string
  mode: string
  receiptNo: string
  receiptDate: string
  amount: string
  maintFund: string
}

type Bill = {
  purchaseId: string
  purchaseCode: string
  vendorId: string
  vendorName: string
  billNumber: string
  billDate: string
  amount: string
}

type Vendor = { id: string; vendorCode?: string; vendorName: string }
type Approver = { id: string; name: string; designation?: string | null }
type CoProject = { id: string; name: string; spsCode?: string }

type Line = {
  key: string
  id: string
  kind: Kind
  memberId: string
  vendorId: string
  purchaseId: string
  name: string
  code: string
  bill: string
  accountNumber: string
  workDays: string
  // Wage rate per day (labour). Amount = days x rate.
  rate: string
  amount: string
  deduction: string
  receiptIds: string[]
}

type Form = {
  id: string
  mbEntryId: string
  paid: boolean
  paidDate: string
  requisitionNo: string
  approvedByStaffId: string
  coFunded: 'NIL' | 'FULL' | 'PARTIAL'
  coProjectId: string
  coFundAmount: string
  inclLabour: boolean
  musterNumber: string
  createdOn: string
}

const MIN_ROWS = 10

const th: CSSProperties = {
  padding: '6px 5px',
  textAlign: 'left',
  fontSize: '12px',
  fontWeight: 700,
  color: '#FFFFFF',
  background: GREEN,
  border: `1px solid ${GREEN_DARK}`,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
}

const td: CSSProperties = {
  padding: '0 4px',
  height: '32px',
  fontSize: '12.5px',
  border: `1px solid ${GREY_LINE}`,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
}

const grey: CSSProperties = { ...td, background: GREY_FILL }
const num: CSSProperties = { textAlign: 'right' }

const cellInput: CSSProperties = {
  width: '100%',
  height: '28px',
  boxSizing: 'border-box',
  padding: '0 5px',
  border: '1px solid #AAB9B0',
  borderRadius: '5px',
  fontFamily: 'inherit',
  fontSize: '12.5px',
  background: '#FFFFFF',
  color: GREEN_DARK,
}

const greyInput: CSSProperties = { ...cellInput, background: GREY_FILL }

const panel: CSSProperties = {
  padding: '12px',
  background: GREEN_SOFT,
  border: `1px solid ${GREEN}`,
  borderRadius: '10px',
}

function today() {
  const now = new Date()

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function dateText(value: string | null | undefined) {
  if (!value) return ''

  const [year, month, day] = value.split('-')

  return day ? `${day}-${month}-${year}` : value
}

function paise(value: string | number | null | undefined) {
  const number = Number(value)

  return Number.isFinite(number) ? Math.round(number * 100 + 1e-7) : 0
}

function money(paiseValue: number) {
  return (paiseValue / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function moneyWholePaise(paiseValue: number) {
  return Math.round(paiseValue / 100).toLocaleString('en-IN')
}

function moneyWhole(value: string | null | undefined) {
  return Math.round(paise(value) / 100).toLocaleString('en-IN')
}

function moneyText(value: string | null | undefined) {
  return money(paise(value))
}

function wages(days: string, rate: string): string {
  const total = Number(days) * Number(rate)

  return Number.isFinite(total) && total > 0 ? (Math.round(total * 100) / 100).toFixed(2) : ''
}

async function readJson(response: Response) {
  return response.json().catch(() => null)
}

let counter = 0
function nextKey() {
  counter += 1

  return `p${counter}`
}

function StripItem({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
      <span style={smallLabelStyle}>{label}</span>
      <span style={{ fontSize: bold ? '14px' : '13px', fontWeight: bold ? 700 : 400, color: '#173A32' }}>
        {value || '—'}
      </span>
    </div>
  )
}

function Field({
  label,
  children,
  width,
}: {
  label: string
  children: React.ReactNode
  width?: string
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width }}>
      <span style={smallLabelStyle}>{label}</span>
      {children}
    </div>
  )
}

const fieldInput: CSSProperties = { ...cellInput, height: '34px', fontSize: '13.5px' }
const fieldGrey: CSSProperties = { ...fieldInput, background: GREY_FILL }

// ---- one structure ---------------------------------------------------------

function PaymentView({
  estimateId,
  locationId,
  locationName,
  onChangeStructure,
  onExit,
}: {
  estimateId: string
  locationId: string
  locationName: string
  onChangeStructure: () => void
  onExit: () => void
}) {
  const [data, setData] = useState<StructureData | null>(null)
  const [error, setError] = useState('')
  const [roleCode, setRoleCode] = useState('')
  const [payments, setPayments] = useState<PaymentRow[]>([])
  const [totals, setTotals] = useState<Totals | null>(null)
  const [estimateAmount, setEstimateAmount] = useState('0')
  const [selectedId, setSelectedId] = useState('')
  const [message, setMessage] = useState('')

  // ---- the Add / Edit window ----
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<Form | null>(null)
  const [lines, setLines] = useState<Line[]>([])
  const [mbEntries, setMbEntries] = useState<MbEntry[]>([])
  const [approvers, setApprovers] = useState<Approver[]>([])
  const [coProjects, setCoProjects] = useState<CoProject[]>([])
  const [people, setPeople] = useState<Record<'LABOUR' | 'SKILLED', Person[]>>({
    LABOUR: [],
    SKILLED: [],
  })
  const [pool, setPool] = useState<Receipt[]>([])
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)
  const [ticked, setTicked] = useState<string[]>([])
  const [receiptFor, setReceiptFor] = useState('')

  // pickers
  const [picker, setPicker] = useState<'' | 'LABOUR' | 'SKILLED' | 'VENDOR'>('')
  // The one section (Labour / S-Labour / Vendor) shown under the buttons.
  const [section, setSection] = useState<'' | Kind>('')
  // Add / Edit window: page 1 = Entry details, page 2 = Payment summary.
  const [step, setStep] = useState<1 | 2>(1)
  const [order, setOrder] = useState<string[]>([])
  const [find, setFind] = useState('')
  const [billStep, setBillStep] = useState(false)
  const [bills, setBills] = useState<Bill[]>([])
  const [billOrder, setBillOrder] = useState<string[]>([])

  const query = `estimateId=${encodeURIComponent(estimateId)}&locationId=${encodeURIComponent(locationId)}`
  const canEdit = roleCode === 'PROGRAM_OFFICER' || roleCode === 'DATA_ENTRY'
  const isAdmin = roleCode === 'SUPER_ADMIN' || roleCode === 'PROGRAM_ADMIN'

  useEffect(() => {
    fetch('/api/auth/me')
      .then((response) => (response.ok ? response.json() : null))
      .then((me) => setRoleCode(me?.roleCode ?? ''))
      .catch(() => setRoleCode(''))
  }, [])

  const loadList = useCallback(async () => {
    const [structure, list] = await Promise.all([
      fetch(
        `/api/watershed/structure-entry/${encodeURIComponent(estimateId)}`
      ).then(async (r) => ({ ok: r.ok, body: await readJson(r) })),
      fetch(`/api/watershed/payments?${query}`).then(async (r) => ({
        ok: r.ok,
        body: await readJson(r),
      })),
    ])

    if (!structure.ok) {
      throw new Error(structure.body?.message ?? 'Unable to open the structure.')
    }

    if (!list.ok) {
      throw new Error(list.body?.message ?? 'Unable to load the payments.')
    }

    setData(structure.body)
    setPayments(list.body.payments ?? [])
    setTotals(list.body.totals ?? null)
    setEstimateAmount(list.body.estimateAmount ?? '0')
  }, [estimateId, query])

  useEffect(() => {
    loadList().catch((failure: Error) => setError(failure.message))
  }, [loadList])

  // ---- calculations of the open window ----
  const receiptById = new Map(pool.map((item) => [item.id, item]))

  function lineContrib(line: Line) {
    let contrib = 0
    let maint = 0

    for (const id of line.receiptIds) {
      const receipt = receiptById.get(id)

      if (receipt) {
        contrib += paise(receipt.amount)
        maint += paise(receipt.maintFund)
      }
    }

    return { contrib, maint }
  }

  function linePayable(line: Line) {
    const { contrib, maint } = lineContrib(line)

    return Math.max(0, paise(line.amount) - paise(line.deduction) - contrib - maint)
  }

  const selectedEntry = mbEntries.find((item) => item.id === form?.mbEntryId)
  const locked = Boolean(form?.paid && form.id)
  const editable = canEdit && !locked

  const sums = lines.reduce(
    (sum, line) => {
      const { contrib, maint } = lineContrib(line)

      return {
        amount: sum.amount + paise(line.amount),
        deduction: sum.deduction + paise(line.deduction),
        contrib: sum.contrib + contrib,
        maint: sum.maint + maint,
        payable: sum.payable + linePayable(line),
      }
    },
    { amount: 0, deduction: 0, contrib: 0, maint: 0, payable: 0 }
  )

  // ---- opening the window ----
  function toLine(item: Record<string, unknown>): Line {
    const kind = item.kind as Kind

    return {
      key: nextKey(),
      id: String(item.id ?? ''),
      kind,
      memberId: String(item.memberId ?? ''),
      vendorId: String(item.vendorId ?? ''),
      purchaseId: String(item.purchaseId ?? ''),
      name: String(item.payeeName ?? ''),
      code: String(item.payeeCode ?? ''),
      bill: item.billNumber ? String(item.billNumber) : '',
      accountNumber: String(item.accountNumber ?? ''),
      workDays: item.workDays === null || item.workDays === undefined ? '' : String(item.workDays),
      // The rate is not stored: it is the saved amount divided by the days.
      rate:
        Number(item.workDays) > 0
          ? String(Math.round((Number(item.amount) / Number(item.workDays)) * 100) / 100)
          : '',
      amount: String(item.amount ?? ''),
      deduction: String(item.deduction ?? '0'),
      receiptIds: Array.isArray(item.contributionIds)
        ? (item.contributionIds as string[]).map(String)
        : [],
    }
  }

  async function openWindow(paymentId: string) {
    setProblem('')
    setMessage('')

    const own = paymentId ? `&paymentId=${encodeURIComponent(paymentId)}` : ''
    const get = (path: string) =>
      fetch(path).then(async (r) => ({ ok: r.ok, body: await readJson(r) }))

    try {
      const [entries, officers, projects, labour, skilled, vendorList, saved] =
        await Promise.all([
          get(`/api/watershed/payments/mb-entries?${query}${own}`),
          get(`/api/watershed/payments/approvers?locationId=${encodeURIComponent(locationId)}`),
          get('/api/watershed/payments/co-projects'),
          get(`/api/watershed/payments/people?${query}&kind=LABOUR${own}`),
          get(`/api/watershed/payments/people?${query}&kind=SKILLED${own}`),
          get('/api/vendors'),
          paymentId
            ? get(`/api/watershed/payments/${encodeURIComponent(paymentId)}?locationId=${encodeURIComponent(locationId)}`)
            : Promise.resolve({ ok: true, body: null }),
        ])

      for (const part of [entries, officers, projects, labour, skilled, saved]) {
        if (!part.ok) throw new Error(part.body?.message ?? 'Unable to open the payment.')
      }

      setMbEntries(entries.body)
      setApprovers(officers.body)
      setCoProjects(projects.body)
      setPeople({ LABOUR: labour.body.people, SKILLED: skilled.body.people })
      setPool([...labour.body.receipts, ...skilled.body.receipts])
      setVendors(Array.isArray(vendorList.body) ? vendorList.body : [])

      if (saved.body) {
        const p = saved.body

        setForm({
          id: String(p.id),
          mbEntryId: String(p.mbEntryId),
          paid: Boolean(p.paid),
          paidDate: p.paidDate ?? '',
          requisitionNo: p.requisitionNo ?? '',
          approvedByStaffId: p.approvedByStaffId ?? '',
          coFunded: p.coFunded,
          coProjectId: p.coProjectId ?? '',
          coFundAmount: p.coFundAmount && Number(p.coFundAmount) > 0 ? String(p.coFundAmount) : '',
          inclLabour: Boolean(p.inclLabourPayment),
          musterNumber: p.musterNumber ?? '',
          createdOn: p.createdOn ?? '',
        })
        setLines((p.lines as Array<Record<string, unknown>>).map(toLine))

        // Vendor receipts of the vendors already in the payment.
        const vendorIds = [
          ...new Set(
            (p.lines as Array<{ vendorId: string | null }>)
              .map((l) => l.vendorId)
              .filter((id): id is string => Boolean(id))
          ),
        ]

        if (vendorIds.length > 0) {
          const more = await get(
            `/api/watershed/payments/vendor-bills?${query}&vendorIds=${vendorIds.join(',')}${own}`
          )

          if (more.ok) addToPool(more.body.receipts)
        }
      } else {
        setForm({
          id: '',
          mbEntryId: '',
          paid: false,
          paidDate: '',
          requisitionNo: '',
          approvedByStaffId: '',
          coFunded: 'NIL',
          coProjectId: '',
          coFundAmount: '',
          inclLabour: true,
          musterNumber: '',
          createdOn: today(),
        })
        setLines([])
      }

      setTicked([])
      setReceiptFor('')
      setPicker('')
      setOrder([])
      setStep(1)
      const savedKinds = saved.body
        ? ((saved.body.lines as Array<{ kind: Kind }>).map((l) => l.kind))
        : []

      setSection(
        (['LABOUR', 'SKILLED', 'VENDOR'] as const).find((k) =>
          savedKinds.includes(k)
        ) ?? ''
      )
      setOpen(true)
    } catch (failure) {
      setMessage(failure instanceof Error ? failure.message : 'Unable to open the payment.')
    }
  }

  function addToPool(list: Receipt[]) {
    setPool((current) => {
      const known = new Set(current.map((item) => item.id))

      return [...current, ...list.filter((item) => !known.has(item.id))]
    })
  }

  function closeWindow() {
    setStep(1)
    setOpen(false)
    setForm(null)
    setLines([])
    setProblem('')
    setPicker('')
  }

  function update<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((current) => (current ? { ...current, [key]: value } : current))
  }

  function changeLine(key: string, patch: Partial<Line>) {
    setLines((list) => list.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  }

  // ---- pickers ----
  function usedPeople(kind: 'LABOUR' | 'SKILLED') {
    return new Set(lines.filter((line) => line.kind === kind).map((line) => line.memberId))
  }

  function addPeople(kind: 'LABOUR' | 'SKILLED') {
    const added: Line[] = []

    for (const memberId of order) {
      const person = people[kind].find((item) => item.memberId === memberId)

      if (!person) continue

      added.push({
        key: nextKey(),
        id: '',
        kind,
        memberId,
        vendorId: '',
        purchaseId: '',
        name: person.name,
        code: person.sssmId ?? '',
        bill: '',
        accountNumber: person.accountNumber ?? '',
        workDays: '',
        rate: '',
        amount: '',
        deduction: '0',
        receiptIds: [],
      })
    }

    if (added.length === 0) return setProblem('Tick at least one person.')

    setLines((list) => [...list, ...added])
    setOrder([])
    setPicker('')
    setFind('')
    setProblem('')
  }

  async function showBills() {
    if (order.length === 0) return setProblem('Tick at least one Vendor.')

    const own = form?.id ? `&paymentId=${encodeURIComponent(form.id)}` : ''
    const response = await fetch(
      `/api/watershed/payments/vendor-bills?${query}&vendorIds=${order.join(',')}${own}`
    )
    const body = await readJson(response)

    if (!response.ok) return setProblem(body?.message ?? 'Unable to load the bills.')

    addToPool(body.receipts)
    setBills(body.bills)
    setBillOrder([])
    setBillStep(true)
    setProblem('')
  }

  function addBills() {
    const added: Line[] = []

    for (const purchaseId of billOrder) {
      const bill = bills.find((item) => item.purchaseId === purchaseId)

      if (!bill) continue

      const vendor = vendors.find((item) => item.id === bill.vendorId)

      added.push({
        key: nextKey(),
        id: '',
        kind: 'VENDOR',
        memberId: '',
        vendorId: bill.vendorId,
        purchaseId,
        name: bill.vendorName,
        code: vendor?.vendorCode ?? '',
        bill: bill.billNumber,
        accountNumber: '',
        workDays: '',
        rate: '',
        amount: bill.amount,
        deduction: '0',
        receiptIds: [],
      })
    }

    if (added.length === 0) return setProblem('Tick at least one bill.')

    setLines((list) => [...list, ...added])
    closePicker()
  }

  function closePicker() {
    setPicker('')
    setOrder([])
    setFind('')
    setBillStep(false)
    setBills([])
    setBillOrder([])
    setProblem('')
  }

  function deleteTicked(kind: Kind) {
    const mine = lines.filter((line) => line.kind === kind && ticked.includes(line.key))

    if (mine.length === 0) return setProblem('Tick the rows to delete.')

    const gone = new Set(mine.map((line) => line.key))

    setLines((list) => list.filter((line) => !gone.has(line.key)))
    setTicked((list) => list.filter((key) => !gone.has(key)))
    setProblem('')
  }

  // ---- receipts ----
  function receiptsOf(line: Line) {
    const others = new Set(
      lines.filter((item) => item.key !== line.key).flatMap((item) => item.receiptIds)
    )

    return pool.filter((item) => {
      if (others.has(item.id)) return false

      return line.kind === 'VENDOR'
        ? item.vendorId === line.vendorId
        : item.memberId === line.memberId
    })
  }

  // ---- saving ----
  function bodyOf() {
    return {
      locationId,
      estimateId,
      mbEntryId: form?.mbEntryId,
      paid: form?.paid ?? false,
      paidDate: form?.paid ? form.paidDate : '',
      requisitionNo: form?.requisitionNo ?? '',
      approvedByStaffId: form?.approvedByStaffId ?? '',
      coFunded: form?.coFunded ?? 'NIL',
      coProjectId: form?.coFunded === 'NIL' ? '' : form?.coProjectId ?? '',
      coFundAmount: form?.coFunded === 'PARTIAL' ? form.coFundAmount : '',
      inclLabourPayment: form?.inclLabour ?? false,
      musterNumber: form?.inclLabour ? form.musterNumber : '',
      lines: lines.map((line) => ({
        id: line.id || undefined,
        kind: line.kind,
        memberId: line.kind === 'VENDOR' ? undefined : line.memberId,
        vendorId: line.kind === 'VENDOR' ? line.vendorId : undefined,
        purchaseId: line.kind === 'VENDOR' ? line.purchaseId : undefined,
        workDays: line.kind === 'VENDOR' ? undefined : line.workDays,
        amount: line.amount,
        deduction: line.deduction === '' ? '0' : line.deduction,
        contributionIds: line.receiptIds,
      })),
    }
  }

  function checkForm(): string {
    if (!form) return 'Nothing to save.'
    if (!form.mbEntryId) return 'Select the Entry ID.'
    if (!form.approvedByStaffId) return 'Select who approved (Approved By).'
    if (form.paid && !form.paidDate) return 'Enter the Payment Date.'
    if (form.paid && form.paidDate > today()) return 'The Payment Date cannot be in the future.'
    if (form.coFunded !== 'NIL' && !form.coProjectId) return 'Select Co-Funded By.'

    if (form.coFunded === 'PARTIAL') {
      if (!(Number(form.coFundAmount) > 0)) return 'Enter the Co-Fund amount.'
      if (paise(form.coFundAmount) > sums.amount) {
        return 'The Co-Fund amount cannot be more than T. Amount.'
      }
    }

    if (lines.length === 0) return 'Add at least one Labour, S-Labour or Vendor row.'

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index]
      const name = `${line.name}: `

      if (line.kind !== 'VENDOR' && !/^\d{1,3}$/.test(line.workDays)) {
        return `${name}enter the work days.`
      }

      if (!(Number(line.amount) > 0)) return `${name}enter the days and the rate.`

      if (paise(line.deduction) < 0) return `${name}deduction cannot be negative.`

      if (paise(line.amount) - paise(line.deduction) - lineContrib(line).contrib - lineContrib(line).maint < 0) {
        return `${name}deduction, contribution and maint. fund are more than the amount.`
      }
    }

    return ''
  }

  async function save() {
    const wrong = checkForm()

    if (wrong) return setProblem(wrong)

    if (
      form?.paid &&
      !window.confirm(
        'Paid = Y locks this payment: it can no longer be changed or deleted. Save as Paid?'
      )
    ) {
      return
    }

    setSaving(true)
    setProblem('')

    try {
      const response = await fetch(
        form?.id
          ? `/api/watershed/payments/${encodeURIComponent(form.id)}`
          : '/api/watershed/payments',
        {
          method: form?.id ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyOf()),
        }
      )
      const body = await readJson(response)

      if (!response.ok) {
        setProblem(body?.message ?? 'Unable to save.')
        return
      }

      await loadList()
      setSelectedId(String(body.id))
      setMessage(
        'Saved. Use Labour Demand, Vendor Demand or Bank Payment List to print.'
      )
      closeWindow()
    } catch {
      setProblem('Unable to reach the server.')
    } finally {
      setSaving(false)
    }
  }

  async function saveAccounts() {
    if (!form?.id) return

    setSaving(true)
    setProblem('')

    try {
      const response = await fetch(
        `/api/watershed/payments/${encodeURIComponent(form.id)}/accounts`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            locationId,
            lines: lines
              .filter((line) => line.id)
              .map((line) => ({ id: line.id, accountNumber: line.accountNumber })),
          }),
        }
      )
      const body = await readJson(response)

      if (!response.ok) {
        setProblem(body?.message ?? 'Unable to change the account numbers.')
        return
      }

      setMessage('Account numbers corrected for this payment.')
      closeWindow()
    } catch {
      setProblem('Unable to reach the server.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteSelected() {
    const row = payments.find((item) => item.id === selectedId)

    if (!row) return setMessage('Click a payment first.')

    if (row.paid) return setMessage('A Paid payment cannot be deleted.')

    if (
      !window.confirm(
        `Delete the payment of Entry ${row.entryNo}? Its receipts and bills become free again.`
      )
    ) {
      return
    }

    const response = await fetch(
      `/api/watershed/payments/${encodeURIComponent(row.id)}?locationId=${encodeURIComponent(locationId)}`,
      { method: 'DELETE' }
    )

    if (!response.ok) {
      const body = await readJson(response)

      return setMessage(body?.message ?? 'Unable to delete.')
    }

    setSelectedId('')
    setMessage('Payment deleted.')
    await loadList()
  }

  // ---- printing ----
  async function withSaved(action: (head: PrintHead, payment: PrintPayment) => void | Promise<void>) {
    if (!data) return

    const row = payments.find((item) => item.id === selectedId)

    if (!row) return setMessage('Click a saved payment in the list first.')

    const response = await fetch(
      `/api/watershed/payments/${encodeURIComponent(row.id)}?locationId=${encodeURIComponent(locationId)}`
    )
    const body = await readJson(response)

    if (!response.ok) return setMessage(body?.message ?? 'Unable to open the payment.')

    const head: PrintHead = {
      projectName: data.projectName ?? '',
      locationName,
      structureName: data.workName || data.structureName,
      asNo: data.sanctionNumber ?? '',
    }
    const payment: PrintPayment = {
      entryNo: row.entryNo,
      fromDate: body.fromDate,
      toDate: body.toDate,
      measureDate: body.measureDate,
      musterNumber: body.musterNumber,
      lines: (body.lines as PrintLine[]).map((line) => line),
    }

    await action(head, payment)
  }

  // ---- screens ----
  if (error) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <p role="alert" style={errorBoxStyle}>
          {error}
        </p>
        <div>
          <button type="button" style={buttonStyle} onClick={onChangeStructure}>
            ← Back
          </button>
        </div>
      </div>
    )
  }

  if (!data) return <p role="status">Opening the structure…</p>

  function leaveWindow() {
    if (editable && !window.confirm('Close without saving?')) return
    closeWindow()
  }

  const nextButton = (
    <button
      type="button"
      style={{ ...barButtonStyle, opacity: form?.mbEntryId ? 1 : 0.5 }}
      disabled={!form?.mbEntryId}
      title={form?.mbEntryId ? '' : 'Select the Entry ID first'}
      onClick={() => {
        setProblem('')
        setStep(2)
      }}
    >
      Next: Payment summary →
    </button>
  )

  const saveButton = locked ? (
    isAdmin ? (
      <button type="button" style={barButtonStyle} disabled={saving} onClick={() => void saveAccounts()}>
        {saving ? 'Saving…' : 'Save account numbers'}
      </button>
    ) : null
  ) : (
    <button
      type="button"
      style={{ ...barButtonStyle, opacity: !editable || saving ? 0.5 : 1 }}
      disabled={!editable || saving}
      onClick={() => void save()}
    >
      {saving ? 'Saving…' : 'Save'}
    </button>
  )

  // Back (shown by the header): page 2 -> page 1, page 1 -> Payment List.
  // Right of Back: Next / Save on page 1, Save / Exit on page 2.
  const windowButtons =
    step === 1 ? (
      <>
        {nextButton}
        {saveButton}
      </>
    ) : (
      <>
        {saveButton}
        <button type="button" style={barButtonStyle} onClick={leaveWindow}>
          Exit
        </button>
      </>
    )

  function windowBack() {
    if (step === 2) {
      closePicker()
      setReceiptFor('')
      setStep(1)
    } else {
      leaveWindow()
    }
  }

  const header = (
    <>
      <PageHeader
        trail={[
          'Watershed',
          'Financial Entry',
          'Payment Entry',
          data.structureName,
          ...(open ? [form?.id ? 'Edit Payment' : 'Add Payment'] : []),
          ...(open ? [step === 1 ? 'Entry details' : 'Payment summary'] : []),
        ]}
        title={
          open
            ? `${step === 1 ? 'Payment Entry' : 'Payment Summary'} - ${data.workName || data.structureName} (step ${step} of 2${locked ? ', Paid - locked' : ''})`
            : 'Payment List'
        }
        locationName={locationName}
        onBack={open ? windowBack : onChangeStructure}
        right={open ? windowButtons : undefined}
      />
      <div style={stripStyle}>
        <StripItem label="Structure" value={data.workName || data.structureName} bold />
        <StripItem label="Village" value={data.villageName} />
        <StripItem
          label="Administrative sanction"
          value={
            data.administrativeSanctionAt
              ? `${data.sanctionNumber ?? ''} · ${dateText(String(data.administrativeSanctionAt).slice(0, 10))}`
              : ''
          }
        />
        <StripItem label="Project" value={data.projectName ?? ''} />
        <StripItem label="Estimated amount" value={moneyWhole(estimateAmount)} bold />
        <span style={{ ...chipStyle, alignSelf: 'center' }}>{statusLabels[data.status] ?? data.status}</span>
      </div>
    </>
  )

  // ============ the Add / Edit window ============
  if (open && form) {
    const sections: Array<{ kind: Kind; title: string }> = [
      { kind: 'LABOUR', title: 'Labour' },
      { kind: 'SKILLED', title: 'S-Labour' },
      { kind: 'VENDOR', title: 'Vendor' },
    ]
    const words = find.trim().toLowerCase()
    const receiptLine = lines.find((line) => line.key === receiptFor)
    const activeSection: Kind = section || 'LABOUR'

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {header}

        {problem && (
          <p role="alert" style={errorBoxStyle}>
            {problem}
          </p>
        )}

        {step === 1 && (
        <div style={{ ...panel, background: '#FFFFFF' }}>
          {locked && <strong style={{ color: GREEN_DARK }}>Paid - locked</strong>}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
              gap: '10px',
              marginTop: '10px',
            }}
          >
            <Field label="Entry ID">
              <select
                style={fieldInput}
                value={form.mbEntryId}
                disabled={!editable}
                onChange={(event) => update('mbEntryId', event.target.value)}
              >
                <option value="">Select</option>
                {mbEntries.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.entryNo}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="From">
              <input style={fieldGrey} readOnly value={dateText(selectedEntry?.fromDate)} />
            </Field>
            <Field label="To">
              <input style={fieldGrey} readOnly value={dateText(selectedEntry?.toDate)} />
            </Field>
            <Field label="Measurement Date">
              <input style={fieldGrey} readOnly value={dateText(selectedEntry?.measureDate)} />
            </Field>
            <Field label="Measurement Amt">
              <input
                style={{ ...fieldGrey, textAlign: 'right' }}
                readOnly
                value={selectedEntry ? moneyText(selectedEntry.amount) : ''}
              />
            </Field>
            <Field label="Payment created on">
              <input style={fieldGrey} readOnly value={dateText(form.createdOn)} />
            </Field>
            <Field label="Paid">
              <select
                style={fieldInput}
                value={form.paid ? 'Y' : 'N'}
                disabled={!editable}
                onChange={(event) => update('paid', event.target.value === 'Y')}
              >
                <option value="N">N</option>
                <option value="Y">Y</option>
              </select>
            </Field>
            <Field label="Payment Date">
              <input
                type="date"
                style={form.paid && editable ? fieldInput : fieldGrey}
                disabled={!form.paid || !editable}
                max={today()}
                value={form.paidDate}
                onChange={(event) => update('paidDate', event.target.value)}
              />
            </Field>
            <Field label="Requisition No.">
              <input
                style={editable ? fieldInput : fieldGrey}
                readOnly={!editable}
                maxLength={30}
                value={form.requisitionNo}
                onChange={(event) => update('requisitionNo', event.target.value)}
              />
            </Field>
            <Field label="Approved By">
              <select
                style={fieldInput}
                value={form.approvedByStaffId}
                disabled={!editable}
                onChange={(event) => update('approvedByStaffId', event.target.value)}
              >
                <option value="">Select</option>
                {approvers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Incl. Labour Payment">
              <select
                style={fieldInput}
                value={form.inclLabour ? 'Y' : 'N'}
                disabled={!editable}
                onChange={(event) => {
                  if (
                    event.target.value === 'N' &&
                    lines.some((line) => line.kind === 'LABOUR')
                  ) {
                    return setProblem(
                      'Delete the Labour rows first, then set Incl. Labour Payment to N.'
                    )
                  }

                  setProblem('')
                  update('inclLabour', event.target.value === 'Y')
                }}
              >
                <option value="Y">Y</option>
                <option value="N">N</option>
              </select>
            </Field>
            <Field label="Muster Number">
              <input
                style={editable && form.inclLabour ? fieldInput : fieldGrey}
                readOnly={!editable || !form.inclLabour}
                maxLength={60}
                value={form.musterNumber}
                onChange={(event) => update('musterNumber', event.target.value)}
              />
            </Field>
          </div>

          <div
            style={{
              display: 'flex',
              gap: '14px',
              alignItems: 'end',
              flexWrap: 'wrap',
              marginTop: '10px',
            }}
          >
            <Field label="Co-Funded">
              <div style={{ display: 'flex', gap: '12px', height: '34px', boxSizing: 'border-box', alignItems: 'center', padding: '0 10px', border: '1px solid #AAB9B0', borderRadius: '5px', background: '#FFFFFF' }}>
                {(['NIL', 'FULL', 'PARTIAL'] as const).map((value) => (
                  <label key={value} style={{ display: 'flex', gap: '4px', fontSize: '13px' }}>
                    <input
                      type="radio"
                      name="cofunded"
                      disabled={!editable}
                      checked={form.coFunded === value}
                      onChange={() => update('coFunded', value)}
                    />
                    {value === 'NIL' ? 'Nil' : value === 'FULL' ? 'Full' : 'Partial'}
                  </label>
                ))}
              </div>
            </Field>
            <Field label="Co-Funded By" width="240px">
              <select
                style={form.coFunded === 'NIL' ? fieldGrey : fieldInput}
                disabled={!editable || form.coFunded === 'NIL'}
                value={form.coProjectId}
                onChange={(event) => update('coProjectId', event.target.value)}
              >
                <option value="">Select</option>
                {coProjects.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Partial amount (co-funder)" width="170px">
              <input
                inputMode="decimal"
                style={form.coFunded === 'PARTIAL' && editable ? fieldInput : fieldGrey}
                readOnly={form.coFunded !== 'PARTIAL' || !editable}
                value={form.coFunded === 'PARTIAL' ? form.coFundAmount : ''}
                onChange={(event) => update('coFundAmount', event.target.value)}
              />
            </Field>
            <span style={{ ...noteStyle, maxWidth: '420px' }}>
              Nil: all booked to the project donor. Full: all to the co-funder.
              Partial: the typed amount to the co-funder, the rest to the project.
            </span>
          </div>
        </div>

        )}

        {step === 2 && (
          <>
        <div style={tabRowStyle} role="tablist" aria-label="Add payment lines">
          {sections.map(({ kind, title }) => {
            const count = lines.filter((line) => line.kind === kind).length
            const active = activeSection === kind
            const canAdd =
              editable && Boolean(form.mbEntryId) && !(kind === 'LABOUR' && !form.inclLabour)

            return (
              <button
                key={kind}
                type="button"
                role="tab"
                aria-selected={active}
                style={{ ...(active ? tabActiveStyle : tabStyle), opacity: canAdd ? 1 : 0.6 }}
                title={
                  !form.mbEntryId
                    ? 'Select the Entry ID first'
                    : kind === 'LABOUR' && !form.inclLabour
                      ? 'Incl. Labour Payment is N'
                      : ''
                }
                onClick={() => {
                  if (picker === kind) return
                  closePicker()
                  setReceiptFor('')
                  setSection(kind)
                  if (canAdd) setPicker(kind)
                }}
              >
                + Add {title} ({count})
              </button>
            )
          })}
          <span style={{ flexGrow: 1 }} />
          <button
            type="button"
            style={{ ...buttonStyle, marginBottom: '4px' }}
            disabled={!editable}
            onClick={() => deleteTicked(activeSection)}
          >
            Delete ticked
          </button>
        </div>

        <div style={bandStyle}>
          <div style={{ flex: 1, minWidth: '320px' }}>
            <span style={smallLabelStyle}>Payment summary</span>
            <div style={{ display: 'flex', gap: '6px', marginTop: '3px' }}>
              {(
                [
                  ['T. Amount', sums.amount, 1.35],
                  ['Misc. Ded.', sums.deduction, 1],
                  ['Contrib. Amt', sums.contrib, 1],
                  ['Maint. Fund', sums.maint, 1],
                  ['Net Amount', sums.payable, 1.35],
                ] as Array<[string, number, number]>
              ).map(([label, value, grow]) => (
                <div key={label} style={{ flex: grow, minWidth: 0 }}>
                  <span style={smallLabelStyle}>{label}</span>
                  <div style={{ ...greyBoxStyle, marginTop: '3px', padding: '8px 10px', textAlign: 'right' }}>
                    {moneyWholePaise(Number(value))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {section !== '' && picker !== '' && picker !== 'VENDOR' && (
          <div style={panel}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <strong style={{ color: GREEN_DARK }}>
                {picker === 'LABOUR' ? 'Labour' : 'S-Labour'} of this structure - tick the people. They are added in the order you tick.
              </strong>
              <input
                type="search"
                placeholder="Search name or SSSM ID"
                value={find}
                style={{ ...cellInput, width: '220px', height: '32px' }}
                onChange={(event) => setFind(event.target.value)}
              />
            </div>
            {people[picker].length === 0 ? (
              <p style={noteStyle}>
                This structure has no {picker === 'LABOUR' ? 'Labour' : 'S-Labour'} yet. Add people in the
                {picker === 'LABOUR' ? ' Labour' : ' S-Labour'} tab of Structure Entry first.
              </p>
            ) : (
              <div style={{ maxHeight: '240px', overflow: 'auto', background: '#FFFFFF' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ ...th, width: '70px' }}>Tick</th>
                      <th style={th}>SSSM ID</th>
                      <th style={th}>Name</th>
                      <th style={th}>Father / Husband</th>
                      <th style={th}>Account number</th>
                    </tr>
                  </thead>
                  <tbody>
                    {people[picker]
                      .filter((person) => !usedPeople(picker).has(person.memberId))
                      .filter((person) =>
                        words === ''
                          ? true
                          : [person.name, person.sssmId ?? '', person.fatherHusbandName]
                              .join(' ')
                              .toLowerCase()
                              .includes(words)
                      )
                      .map((person) => {
                        const position = order.indexOf(person.memberId)

                        return (
                          <tr
                            key={person.memberId}
                            style={{ cursor: 'pointer', background: position >= 0 ? GREEN_SOFT : undefined }}
                            onClick={() =>
                              setOrder((list) =>
                                list.includes(person.memberId)
                                  ? list.filter((id) => id !== person.memberId)
                                  : [...list, person.memberId]
                              )
                            }
                          >
                            <td style={td}>
                              <input type="checkbox" checked={position >= 0} readOnly aria-label={`Tick ${person.name}`} />{' '}
                              {position >= 0 ? position + 1 : ''}
                            </td>
                            <td style={td}>{person.sssmId ?? ''}</td>
                            <td style={td}>{person.name}</td>
                            <td style={td}>{person.fatherHusbandName}</td>
                            <td style={td}>{person.accountNumber ?? ''}</td>
                          </tr>
                        )
                      })}
                  </tbody>
                </table>
              </div>
            )}
            <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
              <button type="button" style={primaryButtonStyle} onClick={() => addPeople(picker)}>
                Add ticked to payment ({order.length})
              </button>
              <button type="button" style={buttonStyle} onClick={closePicker}>
                Close
              </button>
            </div>
          </div>
        )}

        {picker === 'VENDOR' && (
          <div style={panel}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <strong style={{ color: GREEN_DARK }}>
                {billStep
                  ? 'Unpaid purchase bills - tick the bills. One row is added per bill, in the order you tick.'
                  : 'Vendor Master - tick the vendors, then press Next to see their unpaid bills.'}
              </strong>
              {!billStep && (
                <input
                  type="search"
                  placeholder="Search vendor"
                  value={find}
                  style={{ ...cellInput, width: '220px', height: '32px' }}
                  onChange={(event) => setFind(event.target.value)}
                />
              )}
            </div>
            <div style={{ maxHeight: '240px', overflow: 'auto', background: '#FFFFFF' }}>
              {!billStep ? (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ ...th, width: '70px' }}>Tick</th>
                      <th style={th}>Vendor ID</th>
                      <th style={th}>Vendor name</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vendors
                      .slice()
                      .sort((a, b) => a.vendorName.localeCompare(b.vendorName))
                      .filter((item) =>
                        words === '' ? true : `${item.vendorName} ${item.vendorCode ?? ''}`.toLowerCase().includes(words)
                      )
                      .map((item) => {
                        const position = order.indexOf(item.id)

                        return (
                          <tr
                            key={item.id}
                            style={{ cursor: 'pointer', background: position >= 0 ? GREEN_SOFT : undefined }}
                            onClick={() =>
                              setOrder((list) =>
                                list.includes(item.id) ? list.filter((id) => id !== item.id) : [...list, item.id]
                              )
                            }
                          >
                            <td style={td}>
                              <input type="checkbox" checked={position >= 0} readOnly aria-label={`Tick ${item.vendorName}`} />{' '}
                              {position >= 0 ? position + 1 : ''}
                            </td>
                            <td style={td}>{item.vendorCode ?? ''}</td>
                            <td style={td}>{item.vendorName}</td>
                          </tr>
                        )
                      })}
                  </tbody>
                </table>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ ...th, width: '70px' }}>Tick</th>
                      <th style={th}>Vendor</th>
                      <th style={th}>Bill no.</th>
                      <th style={th}>Bill date</th>
                      <th style={{ ...th, textAlign: 'right' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bills
                      .filter((bill) => !lines.some((line) => line.purchaseId === bill.purchaseId))
                      .map((bill) => {
                        const position = billOrder.indexOf(bill.purchaseId)

                        return (
                          <tr
                            key={bill.purchaseId}
                            style={{ cursor: 'pointer', background: position >= 0 ? GREEN_SOFT : undefined }}
                            onClick={() =>
                              setBillOrder((list) =>
                                list.includes(bill.purchaseId)
                                  ? list.filter((id) => id !== bill.purchaseId)
                                  : [...list, bill.purchaseId]
                              )
                            }
                          >
                            <td style={td}>
                              <input type="checkbox" checked={position >= 0} readOnly aria-label={`Tick bill ${bill.billNumber}`} />{' '}
                              {position >= 0 ? position + 1 : ''}
                            </td>
                            <td style={td}>{bill.vendorName}</td>
                            <td style={td}>{bill.billNumber}</td>
                            <td style={td}>{dateText(bill.billDate)}</td>
                            <td style={{ ...td, ...num }}>{moneyText(bill.amount)}</td>
                          </tr>
                        )
                      })}
                  </tbody>
                </table>
              )}
            </div>
            {billStep && bills.filter((bill) => !lines.some((line) => line.purchaseId === bill.purchaseId)).length === 0 && (
              <p style={noteStyle}>The chosen vendors have no unpaid bills for this structure.</p>
            )}
            <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
              {!billStep ? (
                <button type="button" style={primaryButtonStyle} onClick={() => void showBills()}>
                  Next ({order.length})
                </button>
              ) : (
                <>
                  <button type="button" style={primaryButtonStyle} onClick={addBills}>
                    Add ticked to payment ({billOrder.length})
                  </button>
                  <button type="button" style={buttonStyle} onClick={() => setBillStep(false)}>
                    Back
                  </button>
                </>
              )}
              <button type="button" style={buttonStyle} onClick={closePicker}>
                Close
              </button>
            </div>
          </div>
        )}

        {receiptLine && (
          <div style={panel}>
            <strong style={{ color: GREEN_DARK }}>
              Receipts of {receiptLine.name} - tick the receipts to deduct in this payment
            </strong>
            {receiptsOf(receiptLine).length === 0 ? (
              <p style={noteStyle}>No free receipt for this person.</p>
            ) : (
              <div style={{ maxHeight: '200px', overflow: 'auto', background: '#FFFFFF', marginTop: '6px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ ...th, width: '60px' }}>Tick</th>
                      <th style={th}>Receipt no.</th>
                      <th style={th}>Date</th>
                      <th style={{ ...th, textAlign: 'right' }}>Contrib. Amt</th>
                      <th style={{ ...th, textAlign: 'right' }}>Maint. Fund</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receiptsOf(receiptLine).map((receipt) => {
                      const on = receiptLine.receiptIds.includes(receipt.id)

                      return (
                        <tr
                          key={receipt.id}
                          style={{ cursor: editable ? 'pointer' : 'default', background: on ? GREEN_SOFT : undefined }}
                          onClick={() => {
                            if (!editable) return
                            changeLine(receiptLine.key, {
                              receiptIds: on
                                ? receiptLine.receiptIds.filter((id) => id !== receipt.id)
                                : [...receiptLine.receiptIds, receipt.id],
                            })
                          }}
                        >
                          <td style={td}>
                            <input type="checkbox" checked={on} readOnly aria-label={`Tick receipt ${receipt.receiptNo}`} />
                          </td>
                          <td style={td}>{receipt.receiptNo}</td>
                          <td style={td}>{dateText(receipt.receiptDate)}</td>
                          <td style={{ ...td, ...num }}>{moneyText(receipt.amount)}</td>
                          <td style={{ ...td, ...num }}>{moneyText(receipt.maintFund)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div style={{ marginTop: '8px' }}>
              <button type="button" style={buttonStyle} onClick={() => setReceiptFor('')}>
                Done
              </button>
            </div>
          </div>
        )}

        {picker === '' && sections.filter(({ kind }) => kind === activeSection).map(({ kind }) => {
          const mine = lines.filter((line) => line.kind === kind)
          const blanks = Math.max(0, (kind === 'VENDOR' ? 5 : MIN_ROWS) - mine.length)

          return (
            <div key={kind}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
                <strong style={{ color: GREEN_DARK }}>
                  {kind === 'LABOUR' ? 'Labour Payment' : kind === 'SKILLED' ? 'S-Labour Payment' : 'Vendor Payment'} ({mine.length})
                </strong>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                  <thead>
                    <tr>
                      <th style={{ ...th, width: '3%' }}>✓</th>
                      <th style={{ ...th, width: '3%' }}>SR</th>
                      <th style={{ ...th, width: '8%' }}>{kind === 'VENDOR' ? 'Vendor ID' : 'SSSM ID'}</th>
                      <th style={{ ...th, width: '14%' }}>{kind === 'VENDOR' ? 'Vendor name' : 'Name'}</th>
                      {kind === 'VENDOR' && <th style={{ ...th, width: '8%' }}>Bill no.</th>}
                      <th style={{ ...th, width: '12%' }}>Account number</th>
                      {kind !== 'VENDOR' && <th style={{ ...th, width: '5%' }}>Days</th>}
                      {kind !== 'VENDOR' && <th style={{ ...th, width: '7%', textAlign: 'right' }}>Rate</th>}
                      <th style={{ ...th, width: '9%', textAlign: 'right' }}>Amount</th>
                      <th style={{ ...th, width: '8%', textAlign: 'right' }}>Misc. Ded.</th>
                      <th style={{ ...th, width: '8%', textAlign: 'right' }}>Contrib.</th>
                      <th style={{ ...th, width: '7%', textAlign: 'right' }}>Maint.</th>
                      <th style={{ ...th, width: '10%' }}>Receipt No.</th>
                      <th style={{ ...th, width: '9%', textAlign: 'right' }}>Payable</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mine.map((line, index) => {
                      const { contrib, maint } = lineContrib(line)
                      const receiptText = line.receiptIds
                        .map((id) => receiptById.get(id)?.receiptNo ?? '')
                        .filter(Boolean)
                        .join(', ')
                      const accountEditable = locked && isAdmin && line.id !== ''

                      return (
                        <tr key={line.key}>
                          <td style={td}>
                            <input
                              type="checkbox"
                              disabled={!editable}
                              checked={ticked.includes(line.key)}
                              aria-label={`Tick row ${index + 1}`}
                              onChange={() =>
                                setTicked((list) =>
                                  list.includes(line.key) ? list.filter((k) => k !== line.key) : [...list, line.key]
                                )
                              }
                            />
                          </td>
                          <td style={grey}>{index + 1}</td>
                          <td style={grey}>{line.code}</td>
                          <td style={grey} title={line.name}>
                            {line.name}
                          </td>
                          {kind === 'VENDOR' && <td style={grey}>{line.bill}</td>}
                          <td style={accountEditable ? td : grey}>
                            {accountEditable ? (
                              <input
                                style={cellInput}
                                inputMode="numeric"
                                value={line.accountNumber}
                                aria-label="Account number"
                                onChange={(event) => changeLine(line.key, { accountNumber: event.target.value })}
                              />
                            ) : (
                              line.accountNumber
                            )}
                          </td>
                          {kind !== 'VENDOR' && (
                            <td style={editable ? td : grey}>
                              <input
                                style={editable ? cellInput : greyInput}
                                readOnly={!editable}
                                inputMode="numeric"
                                value={line.workDays}
                                aria-label="Work days"
                                onChange={(event) =>
                                  changeLine(line.key, {
                                    workDays: event.target.value,
                                    amount: wages(event.target.value, line.rate),
                                  })
                                }
                              />
                            </td>
                          )}
                          {kind !== 'VENDOR' && (
                            <td style={editable ? td : { ...grey, ...num }}>
                              {editable ? (
                                <input
                                  style={{ ...cellInput, textAlign: 'right' }}
                                  inputMode="decimal"
                                  value={line.rate}
                                  aria-label="Rate per day"
                                  onChange={(event) =>
                                    changeLine(line.key, {
                                      rate: event.target.value,
                                      amount: wages(line.workDays, event.target.value),
                                    })
                                  }
                                />
                              ) : (
                                moneyText(line.rate)
                              )}
                            </td>
                          )}
                          <td style={{ ...grey, ...num }}>{moneyText(line.amount)}</td>
                          <td style={editable ? td : { ...grey, ...num }}>
                            {editable ? (
                              <input
                                style={{ ...cellInput, textAlign: 'right' }}
                                inputMode="decimal"
                                value={line.deduction}
                                aria-label="Misc. deduction"
                                onChange={(event) => changeLine(line.key, { deduction: event.target.value })}
                              />
                            ) : (
                              moneyText(line.deduction)
                            )}
                          </td>
                          <td style={{ ...grey, ...num }}>{money(contrib)}</td>
                          <td style={{ ...grey, ...num }}>{money(maint)}</td>
                          <td style={td}>
                            <button
                              type="button"
                              style={{ ...buttonStyle, width: '100%', height: '28px', padding: '0 4px', fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis' }}
                              title={receiptText}
                              onClick={() => setReceiptFor(line.key)}
                            >
                              {receiptText || (editable ? 'Select' : '—')}
                            </button>
                          </td>
                          <td style={{ ...grey, ...num, fontWeight: 700 }}>{money(linePayable(line))}</td>
                        </tr>
                      )
                    })}
                    {Array.from({ length: blanks }).map((_, index) => (
                      <tr key={`blank-${index}`}>
                        {Array.from({ length: kind === 'VENDOR' ? 12 : 13 }).map((__, cell) => (
                          <td key={cell} style={grey} />
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        })}

          </>
        )}

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          {locked && !isAdmin && (
            <span style={{ color: MUTED }}>
              This payment is Paid. Only the Program Admin can correct an account number.
            </span>
          )}
          {!canEdit && !locked && (
            <span style={{ color: MUTED }}>Only the Program Officer and Data Entry can add or change payments.</span>
          )}
        </div>
      </div>
    )
  }

  // ============ the list ============
  const selected = payments.find((item) => item.id === selectedId)
  const blankRows = Math.max(0, MIN_ROWS - payments.length)
  const columns = [
    'Entry ID',
    'Created on',
    'From',
    'To',
    'Measure date',
    'Measure amt',
    'T. Amount',
    'Misc. Ded.',
    'Contrib.',
    'Maint. Fund',
    'Net paid',
    'Paid',
    'Paid dt',
    'Requisition',
  ]
  const numeric = new Set([5, 6, 7, 8, 9, 10])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {header}

      <div style={bandStyle}>
        <div style={{ flex: 1, minWidth: '320px' }}>
          <span style={smallLabelStyle}>Payment summary</span>
          <div style={{ display: 'flex', gap: '6px', marginTop: '3px' }}>
            {(
              [
                ['T. Amount', totals?.tAmount, 1.35],
                ['Misc. Ded.', totals?.miscDed, 1],
                ['Contrib. Amt', totals?.contribAmount, 1],
                ['Maint. Fund', totals?.maintFund, 1],
                ['Net Amount', totals?.netAmount, 1.35],
              ] as Array<[string, string | undefined, number]>
            ).map(([label, value, grow]) => (
              <div key={label} style={{ flex: grow, minWidth: 0 }}>
                <span style={smallLabelStyle}>{label}</span>
                <div style={{ ...greyBoxStyle, marginTop: '3px', padding: '8px 10px', textAlign: 'right' }}>
                  {moneyWhole(value)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={buttonGridStyle}>
          <button type="button" style={listButton(!selected)} disabled={!selected} onClick={() => void withSaved(printLabourDemand)}>
            Labour Demand
          </button>
          <button type="button" style={listButton(!selected)} disabled={!selected} onClick={() => void withSaved(printVendorDemand)}>
            Vendor Demand
          </button>
          <button type="button" style={listButton(!selected)} disabled={!selected} onClick={() => void withSaved(downloadBankExcel)}>
            Bank Payment List
          </button>
          <button type="button" style={listButton(!canEdit, true)} disabled={!canEdit} onClick={() => void openWindow('')}>
            Add
          </button>
          <button
            type="button"
            style={listButton(!selected, true)}
            disabled={!selected}
            onClick={() => selected && void openWindow(selected.id)}
          >
            {canEdit && selected && !selected.paid ? 'Edit' : 'View'}
          </button>
          <button type="button" style={listButton(false)} onClick={onExit}>
            Exit
          </button>
          {isAdmin && (
            <button
              type="button"
              style={listButton(!selected || Boolean(selected?.paid))}
              disabled={!selected || selected.paid}
              onClick={() => void deleteSelected()}
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {message && (
        <p role="status" style={okTextStyle}>
          {message}
        </p>
      )}

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {columns.map((name, index) => (
                <th key={name} style={{ ...th, textAlign: numeric.has(index) ? 'right' : 'left' }}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {payments.map((row) => (
              <tr
                key={row.id}
                style={{ cursor: 'pointer', background: row.id === selectedId ? GREEN_SOFT : undefined }}
                onClick={() => setSelectedId(row.id)}
                onDoubleClick={() => void openWindow(row.id)}
              >
                <td style={td}>
                  <button
                    type="button"
                    style={entryLinkStyle}
                    title={canEdit ? 'Open this payment' : 'View this payment'}
                    onClick={(event) => {
                      event.stopPropagation()
                      setSelectedId(row.id)
                      void openWindow(row.id)
                    }}
                  >
                    {row.entryNo}
                  </button>
                </td>
                <td style={td}>{dateText(row.createdOn)}</td>
                <td style={td}>{dateText(row.fromDate)}</td>
                <td style={td}>{dateText(row.toDate)}</td>
                <td style={td}>{dateText(row.measureDate)}</td>
                <td style={{ ...td, ...num }}>{moneyText(row.measureAmount)}</td>
                <td style={{ ...td, ...num }}>{moneyText(row.tAmount)}</td>
                <td style={{ ...td, ...num }}>{moneyText(row.miscDed)}</td>
                <td style={{ ...td, ...num }}>{moneyText(row.contribAmount)}</td>
                <td style={{ ...td, ...num }}>{moneyText(row.maintFund)}</td>
                <td style={{ ...td, ...num }}>{moneyText(row.netAmount)}</td>
                <td style={td}>{row.paid ? 'Y' : 'N'}</td>
                <td style={td}>{dateText(row.paidDate)}</td>
                <td style={td}>{row.requisitionNo ?? ''}</td>
              </tr>
            ))}
            {Array.from({ length: blankRows }).map((_, index) => (
              <tr key={`blank-${index}`}>
                {columns.map((name) => (
                  <td key={name} style={grey} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <span style={{ fontSize: '12px', color: MUTED }}>
        Click a payment to select it, then Edit or print. A Paid payment is locked.
        One Measurement Book entry makes one payment.
      </span>
    </div>
  )
}

// ---- choose the structure ---------------------------------------------------

export default function PaymentEntry({
  locationId,
  locationName,
  onClose,
}: {
  locationId: string
  locationName: string
  onClose: () => void
}) {
  const [estimateId, setEstimateId] = useState('')

  if (estimateId) {
    return (
      <PaymentView
        key={estimateId}
        estimateId={estimateId}
        locationId={locationId}
        locationName={locationName}
        onChangeStructure={() => setEstimateId('')}
        onExit={onClose}
      />
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <PageHeader
        trail={['Watershed', 'Financial Entry', 'Payment Entry']}
        title="Payment Entry - select structure"
        locationName={locationName}
        onBack={onClose}
      />
      <FindStructure
        locationId={locationId}
        locationName={locationName}
        title="Select a structure"
        listUrl={`/api/watershed/structure-entry?locationId=${encodeURIComponent(locationId)}`}
        onOpen={(row) => setEstimateId(row.id)}
      />
    </div>
  )
}

const tabRowStyle: CSSProperties = {
  display: 'flex',
  gap: '4px',
  borderBottom: '2px solid #226C50',
}

const tabStyle: CSSProperties = {
  padding: '8px 18px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #B8D3C2',
  borderBottom: 'none',
  borderRadius: '8px 8px 0 0',
  fontFamily: 'inherit',
  fontSize: '14px',
  fontWeight: 600,
  cursor: 'pointer',
}

const tabActiveStyle: CSSProperties = {
  ...tabStyle,
  background: '#226C50',
  color: '#FFFFFF',
  borderColor: '#226C50',
}

const barButtonStyle: CSSProperties = {
  padding: '5px 14px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #FFFFFF',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '13px',
  fontWeight: 600,
  cursor: 'pointer',
}

const stripStyle: CSSProperties = {
  display: 'flex',
  gap: '24px',
  flexWrap: 'wrap',
  alignItems: 'flex-end',
  padding: '8px 14px',
  background: '#FFFFFF',
  border: '1px solid #B8D3C2',
  borderRadius: '8px',
}

const bandStyle: CSSProperties = {
  display: 'flex',
  gap: '18px',
  alignItems: 'flex-end',
  flexWrap: 'wrap',
  padding: '8px 14px 10px',
  background: '#FFFFFF',
  border: '1px solid #B8D3C2',
  borderRadius: '8px',
}

const buttonGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, 150px)',
  gap: '6px',
}

function listButton(disabled: boolean, green = false): CSSProperties {
  return {
    padding: '8px 6px',
    textAlign: 'center',
    fontFamily: 'inherit',
    fontSize: '13px',
    fontWeight: 600,
    borderRadius: '6px',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.5 : 1,
    background: green ? '#226C50' : '#FFFFFF',
    color: green ? '#FFFFFF' : '#173A32',
    border: '1px solid #226C50',
  }
}

const entryLinkStyle: CSSProperties = {
  background: 'none',
  border: 'none',
  padding: 0,
  color: '#226C50',
  textDecoration: 'underline',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: 'inherit',
}
