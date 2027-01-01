import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import PageHeader from '../../common/PageHeader'
import FindStructure from '../../common/FindStructure'
import {
  GREEN,
  GREEN_DARK,
  GREEN_SOFT,
  GREY_FILL,
  GREY_LINE,
  MUTED,
  buttonStyle,
  disabledButtonStyle,
  errorBoxStyle,
  noteStyle,
  primaryButtonStyle,
} from '../../structures/components/structureStyles'

// Purchase Entry (Financial Entry, Location level).
//
// ONE screen: Bill details -> Materials of the bill -> Totals -> Save.
// Nothing is stored until Save; the whole bill is saved at once. The list
// on the right shows one row for every Material of every saved bill.
//
// The figures typed here are only a preview. The server works them out
// again when the bill is saved, and the saved figures are shown after Save.

type Vendor = { id: string; vendorName: string; gstRegistrationNo: string | null }
type Material = { id: string; name: string; unit: string }
type StructureOption = {
  id: string
  spsCode: string
  workName: string
  villageName: string
  structureName: string
  sanctionNumber: string | null
}
type Item = {
  materialId: string
  materialName: string
  unit: string
  quantity: string
  rate: string
  gstPercent: string
}
type SavedBill = {
  id: string
  purchaseCode: string
  billNumber: string
  billDate: string
  vendorId: string
  estimateId: string
  remark: string
  locked: boolean
  items: Item[]
}
type ListRow = {
  purchaseId: string
  purchaseCode: string
  billNumber: string
  billDate: string
  vendorName: string
  materialName: string
  amount: string
}
type Duplicate = {
  exists: boolean
  id?: string | null
  purchaseCode?: string
  sameLocation?: boolean
}

const emptyItem = { materialId: '', quantity: '', rate: '', gstPercent: '0' }

const labelStyle: CSSProperties = {
  display: 'block',
  fontSize: '12px',
  fontWeight: 700,
  color: MUTED,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
}

const boxStyle: CSSProperties = {
  width: '100%',
  height: '34px',
  boxSizing: 'border-box',
  padding: '0 9px',
  marginTop: '4px',
  background: '#FFFFFF',
  color: GREEN_DARK,
  border: '1px solid #AAB9B0',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '13px',
}

const greyBox: CSSProperties = {
  ...boxStyle,
  background: GREY_FILL,
  border: `1px solid ${GREY_LINE}`,
  display: 'flex',
  alignItems: 'center',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
}

const cardStyle: CSSProperties = {
  padding: '14px 16px',
  background: '#FFFFFF',
  border: '1px solid #B8C4BE',
  borderRadius: '12px',
}

const thStyle: CSSProperties = {
  padding: '6px 6px',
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

// Every cell has a full border (row and column lines); long text is cut
// with "..." instead of wrapping into a second line.
const tdStyle: CSSProperties = {
  padding: '0 6px',
  height: '32px',
  fontSize: '12.5px',
  border: `1px solid ${GREY_LINE}`,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
}

const tableBase: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  tableLayout: 'fixed',
}

const num: CSSProperties = { textAlign: 'right', whiteSpace: 'nowrap' }

// ---- money helpers (whole paise, so 2-decimal sums never drift) ----------

function paise(value: number) {
  return Math.round(value * 100 + 1e-7)
}

function lineFigures(item: Pick<Item, 'quantity' | 'rate' | 'gstPercent'>) {
  const quantity = Number(item.quantity)
  const rate = Number(item.rate)
  const gst = Number(item.gstPercent || '0')

  if (!(quantity > 0) || !(rate > 0) || !(gst >= 0)) {
    return { amount: 0, gstAmount: 0, total: 0, ok: false }
  }

  const amount = paise(quantity * rate)
  const gstAmount = Math.round((amount * gst) / 100 + 1e-7)

  return { amount, gstAmount, total: amount + gstAmount, ok: true }
}

function rupees(paiseValue: number) {
  return (paiseValue / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function whole(paiseValue: number) {
  return Math.round(paiseValue / 100).toLocaleString('en-IN')
}

function shown(value: string) {
  const number = Number(value)

  return Number.isFinite(number)
    ? number.toLocaleString('en-IN', { maximumFractionDigits: 2 })
    : value
}

function dayText(value: string) {
  const [year, month, day] = value.split('-')

  return year && month && day ? `${day}-${month}-${year}` : value
}

function today() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${now.getFullYear()}-${month}-${day}`
}

async function readJson(response: Response) {
  return response.json().catch(() => null)
}

export default function PurchaseEntry({
  locationId,
  locationName,
  onClose,
}: {
  locationId: string
  locationName: string
  onClose: () => void
}) {
  const [roleCode, setRoleCode] = useState('')
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [materials, setMaterials] = useState<Material[]>([])
  const [structures, setStructures] = useState<StructureOption[]>([])
  const [listRows, setListRows] = useState<ListRow[]>([])
  const [loadError, setLoadError] = useState('')

  // The bill on the screen.
  const [billId, setBillId] = useState('')
  const [purchaseCode, setPurchaseCode] = useState('')
  const [billNumber, setBillNumber] = useState('')
  const [billDate, setBillDate] = useState('')
  const [vendorId, setVendorId] = useState('')
  const [estimateId, setEstimateId] = useState('')
  const [remark, setRemark] = useState('')
  const [items, setItems] = useState<Item[]>([])
  const [locked, setLocked] = useState(false)
  // The structure of a SAVED bill (its original estimate), shown even when
  // the list now holds a later revision of that estimate.
  const [billStructure, setBillStructure] = useState<{
    spsCode: string
    sanctionNumber: string
    label: string
  } | null>(null)
  const [dirty, setDirty] = useState(false)
  const [savedTotals, setSavedTotals] = useState<{
    amount: string
    gst: string
    grand: string
  } | null>(null)

  // The item box.
  const [box, setBox] = useState(emptyItem)
  const [editingIndex, setEditingIndex] = useState(-1)
  const [selectedIndex, setSelectedIndex] = useState(-1)

  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const [info, setInfo] = useState('')
  const [duplicate, setDuplicate] = useState<Duplicate>({ exists: false })
  const [search, setSearch] = useState('')
  const [picking, setPicking] = useState(false)

  const isAdmin = roleCode === 'SUPER_ADMIN' || roleCode === 'PROGRAM_ADMIN'
  const canEdit =
    (roleCode === 'PROGRAM_OFFICER' || roleCode === 'DATA_ENTRY') && !locked

  const base = '/api/watershed/purchases'
  const query = `locationId=${encodeURIComponent(locationId)}`

  const loadList = useCallback(async () => {
    const response = await fetch(`${base}?${query}`)
    const body = await readJson(response)

    if (response.ok && Array.isArray(body)) setListRows(body)
  }, [query])

  useEffect(() => {
    let cancelled = false

    async function start() {
      try {
        const [me, vendorRes, materialRes, structureRes] = await Promise.all([
          fetch('/api/auth/me').then((r) => (r.ok ? r.json() : null)),
          fetch('/api/vendors').then(readJson),
          fetch('/api/materials').then(readJson),
          fetch(`/api/watershed/structure-entry?${query}`).then(readJson),
        ])

        if (cancelled) return
        setRoleCode(me?.roleCode ?? '')
        setVendors(Array.isArray(vendorRes) ? vendorRes : [])
        setMaterials(Array.isArray(materialRes) ? materialRes : [])
        setStructures(Array.isArray(structureRes) ? structureRes : [])
        await loadList()
      } catch {
        if (!cancelled) setLoadError('Unable to load. Check the backend.')
      }
    }

    start()

    return () => {
      cancelled = true
    }
  }, [query, loadList])

  // Warn before the browser tab is closed with an unsaved bill.
  useEffect(() => {
    if (!dirty) return

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }

    window.addEventListener('beforeunload', warn)

    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const vendor = vendors.find((item) => item.id === vendorId)
  const structure = structures.find((item) => item.id === estimateId)
  const material = materials.find((item) => item.id === box.materialId)

  // A structure is found by any of its estimate revisions; keep the id the
  // list gives (the latest sanctioned revision).
  const figures = useMemo(() => {
    let amount = 0
    let gst = 0
    let total = 0

    for (const item of items) {
      const line = lineFigures(item)
      amount += line.amount
      gst += line.gstAmount
      total += line.total
    }

    return { amount, gst, total }
  }, [items])

  const boxFigures = lineFigures(box)

  // Early check: Vendor + Bill number + Bill date already saved?
  useEffect(() => {
    if (!vendorId || !billNumber.trim() || !billDate) {
      setDuplicate({ exists: false })
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(
        `${base}/check?${query}&vendorId=${encodeURIComponent(vendorId)}` +
          `&billNumber=${encodeURIComponent(billNumber.trim())}` +
          `&billDate=${encodeURIComponent(billDate)}` +
          `&exceptId=${encodeURIComponent(billId)}`,
        { signal: controller.signal }
      )
        .then(readJson)
        .then((body) => setDuplicate(body ?? { exists: false }))
        .catch(() => {})
    }, 400)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [vendorId, billNumber, billDate, billId, query])

  function touch() {
    setDirty(true)
    setProblem('')
    setInfo('')
  }

  function clearScreen() {
    setBillId('')
    setPurchaseCode('')
    setBillNumber('')
    setBillDate('')
    setVendorId('')
    setEstimateId('')
    setRemark('')
    setItems([])
    setLocked(false)
    setBillStructure(null)
    setDirty(false)
    setSavedTotals(null)
    setBox(emptyItem)
    setEditingIndex(-1)
    setSelectedIndex(-1)
    setProblem('')
    setInfo('')
    setDuplicate({ exists: false })
  }

  function confirmLeave() {
    return (
      !dirty ||
      window.confirm('This bill is not saved. Leave without saving?')
    )
  }

  function newBill() {
    if (!confirmLeave()) return
    clearScreen()
  }

  function show(bill: SavedBill & Record<string, unknown>) {
    setBillId(bill.id)
    setPurchaseCode(bill.purchaseCode)
    setBillNumber(bill.billNumber)
    setBillDate(bill.billDate)
    setVendorId(bill.vendorId)
    setEstimateId(bill.estimateId)
    setRemark(bill.remark)
    setLocked(Boolean(bill.locked))
    setBillStructure({
      spsCode: String(bill.spsCode ?? ''),
      sanctionNumber: String(bill.sanctionNumber ?? ''),
      label: `${bill.spsCode ?? ''} - ${bill.workName ?? ''} (${bill.villageName ?? ''})`,
    })
    setItems(
      (bill.items as Item[]).map((item) => ({
        materialId: item.materialId,
        materialName: item.materialName,
        unit: item.unit,
        quantity: item.quantity,
        rate: item.rate,
        gstPercent: item.gstPercent,
      }))
    )
    setSavedTotals({
      amount: String(bill.purchaseAmount ?? ''),
      gst: String(bill.totalGst ?? ''),
      grand: String(bill.grandTotal ?? ''),
    })
    setDirty(false)
    setBox(emptyItem)
    setEditingIndex(-1)
    setSelectedIndex(-1)
    setProblem('')
    setInfo('')
  }

  async function openBill(id: string) {
    if (!confirmLeave()) return

    const response = await fetch(`${base}/${id}?${query}`)
    const body = await readJson(response)

    if (!response.ok || !body) {
      setProblem(body?.message ?? 'Unable to open this bill.')
      return
    }

    show(body)
  }

  // ---- item box -----------------------------------------------------------

  function addOrUpdateItem() {
    setProblem('')

    if (!material) return setProblem('Select the Material.')
    if (!(Number(box.quantity) > 0)) return setProblem('Enter the Quantity.')
    if (!(Number(box.rate) > 0)) return setProblem('Enter the Rate.')

    const gst = Number(box.gstPercent || '0')

    if (!(gst >= 0 && gst <= 100)) {
      return setProblem('GST % must be from 0 to 100.')
    }

    const used = items.findIndex(
      (item, index) =>
        item.materialId === box.materialId && index !== editingIndex
    )

    if (used !== -1) {
      return setProblem(
        `${material.name} is already in this bill. A Material can be used only once - edit that row instead.`
      )
    }

    const next: Item = {
      materialId: material.id,
      materialName: material.name,
      unit: material.unit,
      quantity: box.quantity,
      rate: box.rate,
      gstPercent: box.gstPercent === '' ? '0' : box.gstPercent,
    }

    setItems(
      editingIndex === -1
        ? [...items, next]
        : items.map((item, index) => (index === editingIndex ? next : item))
    )
    setBox(emptyItem)
    setEditingIndex(-1)
    setSelectedIndex(-1)
    touch()
  }

  function editSelected() {
    if (selectedIndex < 0) return setProblem('Click a row to edit it.')

    const item = items[selectedIndex]

    setBox({
      materialId: item.materialId,
      quantity: item.quantity,
      rate: item.rate,
      gstPercent: item.gstPercent,
    })
    setEditingIndex(selectedIndex)
    setProblem('')
  }

  function deleteSelected() {
    if (selectedIndex < 0) return setProblem('Click a row to delete it.')

    setItems(items.filter((_, index) => index !== selectedIndex))
    setSelectedIndex(-1)
    setEditingIndex(-1)
    setBox(emptyItem)
    touch()
  }

  // ---- saving -------------------------------------------------------------

  function checkBeforeSave(): string {
    if (!billNumber.trim()) return 'Enter the Bill number.'
    if (!billDate) return 'Enter the Bill date.'
    if (billDate > today()) return 'The Bill date cannot be in the future.'
    if (!vendorId) return 'Select the Vendor.'
    if (!estimateId) return 'Select the Structure.'
    if (items.length === 0) return 'Add at least one Material to the bill.'

    const hasGst = items.some((item) => Number(item.gstPercent) > 0)

    if (hasGst && !(vendor?.gstRegistrationNo ?? '').trim()) {
      return `${vendor?.vendorName ?? 'This Vendor'} has no GST Registration No. in Vendor Master. Add it there, or enter GST as 0.`
    }

    if (duplicate.exists) {
      return 'This Vendor, Bill number and Bill date are already saved in another bill.'
    }

    return ''
  }

  async function save() {
    const message = checkBeforeSave()

    if (message) return setProblem(message)

    setSaving(true)
    setProblem('')
    setInfo('')

    try {
      const response = await fetch(billId ? `${base}/${billId}` : base, {
        method: billId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId,
          vendorId,
          estimateId,
          billNumber: billNumber.trim(),
          billDate,
          remark,
          items: items.map((item) => ({
            materialId: item.materialId,
            quantity: item.quantity,
            rate: item.rate,
            gstPercent: item.gstPercent,
          })),
        }),
      })
      const body = await readJson(response)

      if (!response.ok || !body) {
        setProblem(body?.message ?? 'Unable to save the bill.')
        return
      }

      show(body)
      setInfo(`Saved as ${body.purchaseCode}.`)
      await loadList()
    } catch {
      setProblem('Unable to save the bill. Check the backend.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteBill() {
    if (!billId) return

    if (
      !window.confirm(
        `Delete bill ${purchaseCode} (${billNumber})? This cannot be undone.`
      )
    ) {
      return
    }

    const response = await fetch(`${base}/${billId}?${query}`, {
      method: 'DELETE',
    })
    const body = await readJson(response)

    if (!response.ok) {
      setProblem(body?.message ?? 'Unable to delete the bill.')
      return
    }

    clearScreen()
    setInfo('The bill was deleted.')
    await loadList()
  }

  // ---- list ---------------------------------------------------------------

  const visibleRows = useMemo(() => {
    const words = search.trim().toLowerCase()

    if (!words) return listRows

    return listRows.filter((row) =>
      [row.billNumber, row.vendorName, row.materialName, row.purchaseCode]
        .join(' ')
        .toLowerCase()
        .includes(words)
    )
  }, [listRows, search])

  const structureLabel = (item: StructureOption) =>
    `${item.spsCode} - ${item.workName} (${item.villageName})`

  // The Structure of a saved bill may be an older revision id; show it by
  // root. The server stores the root, the list gives the latest revision, so
  // fall back to matching by the sanction text when the id is not found.
  const hasSelectedStructure = structures.some((item) => item.id === estimateId)

  const readOnly = !canEdit

  if (picking) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <PageHeader
          trail={['Watershed', 'Financial Entry', 'Purchase Entry']}
          title="Purchase Entry - select structure"
          locationName={locationName}
          onBack={() => setPicking(false)}
        />
        <FindStructure
          showWorkStatus
          locationId={locationId}
          locationName={locationName}
          title="Select a structure"
          listUrl={`/api/watershed/structure-entry?${query}`}
          onOpen={(row) => {
            setEstimateId(row.id)
            setPicking(false)
            touch()
          }}
        />
      </div>
    )
  }

  if (loadError) {
    return (
      <div style={errorBoxStyle} role="alert">
        {loadError}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <PageHeader
        trail={['Watershed', 'Financial Entry', 'Purchase Entry']}
        title="Purchase Entry - bills of materials"
        locationName={locationName}
        onBack={() => {
          if (confirmLeave()) onClose()
        }}
        right={
          canEdit ? (
            <button type="button" style={headerBtn} onClick={newBill}>
              New bill
            </button>
          ) : undefined
        }
      />

      {!roleCode ? null : isAdmin ? (
        <p style={noteStyle}>
          Bills are entered by the Program Officer and Data Entry. You can
          open a bill to see it{' '}
          {billId ? 'and delete it' : '(only an admin can delete a bill)'}.
        </p>
      ) : null}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.75fr) minmax(300px, 1fr)',
          gap: '14px',
          alignItems: 'start',
        }}
      >
        {/* ===== The bill ===== */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <section style={cardStyle} aria-label="Bill details">
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: '8px 12px',
              }}
            >
              <label>
                <span style={labelStyle}>Bill No. *</span>
                <input
                  type="text"
                  maxLength={40}
                  value={billNumber}
                  disabled={readOnly}
                  style={readOnly ? greyBox : boxStyle}
                  onChange={(event) => {
                    setBillNumber(event.target.value)
                    touch()
                  }}
                />
              </label>
              <label>
                <span style={labelStyle}>Bill date *</span>
                <input
                  type="date"
                  max={today()}
                  value={billDate}
                  disabled={readOnly}
                  style={readOnly ? greyBox : boxStyle}
                  onChange={(event) => {
                    setBillDate(event.target.value)
                    touch()
                  }}
                />
              </label>
              <label style={{ gridColumn: 'span 2' }}>
                <span style={labelStyle}>Vendor *</span>
                <select
                  value={vendorId}
                  disabled={readOnly}
                  style={readOnly ? greyBox : boxStyle}
                  onChange={(event) => {
                    setVendorId(event.target.value)
                    touch()
                  }}
                >
                  <option value="">Select the Vendor</option>
                  {vendors
                    .slice()
                    .sort((a, b) => a.vendorName.localeCompare(b.vendorName))
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.vendorName}
                      </option>
                    ))}
                </select>
              </label>

              <div style={{ gridColumn: 'span 2' }}>
                <span style={labelStyle}>Structure *</span>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <div
                    style={{ ...greyBox, flex: 1 }}
                    title={
                      structure
                        ? structureLabel(structure)
                        : billStructure?.label ?? ''
                    }
                  >
                    {structure
                      ? structureLabel(structure)
                      : estimateId
                        ? billStructure?.label ?? '(structure of this bill)'
                        : 'Select the Structure'}
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      style={{
                        ...buttonStyle,
                        height: '34px',
                        marginTop: '4px',
                        padding: '0 12px',
                        whiteSpace: 'nowrap',
                      }}
                      onClick={() => setPicking(true)}
                    >
                      Choose structure
                    </button>
                  )}
                </div>
              </div>
              <div>
                <span style={labelStyle}>Structure ID</span>
                <div style={greyBox}>
                  {structure?.spsCode ??
                    (hasSelectedStructure ? '' : billStructure?.spsCode ?? '')}
                </div>
              </div>
              <div>
                <span style={labelStyle}>Purchase ID</span>
                <div style={greyBox}>{purchaseCode || 'Given on Save'}</div>
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <span style={labelStyle}>Administrative Sanction No.</span>
                <div style={greyBox}>
                  {structure?.sanctionNumber ??
                    (hasSelectedStructure
                      ? ''
                      : billStructure?.sanctionNumber ?? '')}
                </div>
              </div>
              <div>
                <span style={labelStyle}>Vendor GST No.</span>
                <div style={greyBox}>
                  {vendorId
                    ? vendor?.gstRegistrationNo || 'Not in Vendor Master'
                    : ''}
                </div>
              </div>
              <label>
                <span style={labelStyle}>Remarks</span>
                <input
                  type="text"
                  maxLength={300}
                  value={remark}
                  disabled={readOnly}
                  style={readOnly ? greyBox : boxStyle}
                  onChange={(event) => {
                    setRemark(event.target.value)
                    touch()
                  }}
                />
              </label>
            </div>

            {duplicate.exists && (
              <p
                role="alert"
                style={{ ...errorBoxStyle, margin: '10px 0 0', padding: '8px 12px' }}
              >
                This Vendor, Bill number and Bill date are already saved
                {duplicate.purchaseCode ? ` (${duplicate.purchaseCode})` : ''}.{' '}
                {duplicate.id && (
                  <button
                    type="button"
                    style={{ ...buttonStyle, padding: '3px 10px' }}
                    onClick={() => openBill(duplicate.id as string)}
                  >
                    Open that bill
                  </button>
                )}
              </p>
            )}
            {locked && (
              <p style={{ ...noteStyle, marginTop: '10px' }}>
                This bill is mapped in Payment Entry, so it cannot be changed.
              </p>
            )}
          </section>

          <section style={cardStyle} aria-label="Materials of the bill">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '8px',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              <strong style={{ color: GREEN_DARK }}>Materials of this bill</strong>
              {canEdit && (
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" style={buttonStyle} onClick={editSelected}>
                    Edit
                  </button>
                  <button type="button" style={buttonStyle} onClick={deleteSelected}>
                    Delete
                  </button>
                </div>
              )}
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={tableBase}>
                <colgroup>
                  <col style={{ width: '4%' }} />
                  <col style={{ width: '22%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '13%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th style={thStyle}>#</th>
                    <th style={thStyle}>Material</th>
                    <th style={thStyle}>Unit</th>
                    <th style={{ ...thStyle, ...num }}>Quantity</th>
                    <th style={{ ...thStyle, ...num }}>Rate</th>
                    <th style={{ ...thStyle, ...num }}>Amount</th>
                    <th style={{ ...thStyle, ...num }}>GST %</th>
                    <th style={{ ...thStyle, ...num }}>GST amount</th>
                    <th style={{ ...thStyle, ...num }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: Math.max(items.length, 6) }).map(
                    (_, index) => {
                      const item = items[index]
                      const line = item ? lineFigures(item) : null
                      const picked = index === selectedIndex

                      return (
                        <tr
                          key={index}
                          onClick={() => item && setSelectedIndex(index)}
                          style={{
                            background: picked ? GREEN_SOFT : undefined,
                            cursor: item ? 'pointer' : 'default',
                          }}
                        >
                          <td style={tdStyle}>{item ? index + 1 : ''}</td>
                          <td style={tdStyle} title={item?.materialName}>
                            {item?.materialName ?? ''}
                          </td>
                          <td style={tdStyle}>{item?.unit ?? ''}</td>
                          <td style={{ ...tdStyle, ...num }}>
                            {item ? shown(item.quantity) : ''}
                          </td>
                          <td style={{ ...tdStyle, ...num }}>
                            {item ? shown(item.rate) : ''}
                          </td>
                          <td style={{ ...tdStyle, ...num }}>
                            {line ? rupees(line.amount) : ''}
                          </td>
                          <td style={{ ...tdStyle, ...num }}>
                            {item ? shown(item.gstPercent) : ''}
                          </td>
                          <td style={{ ...tdStyle, ...num }}>
                            {line ? rupees(line.gstAmount) : ''}
                          </td>
                          <td style={{ ...tdStyle, ...num }}>
                            {line ? rupees(line.total) : ''}
                          </td>
                        </tr>
                      )
                    }
                  )}
                </tbody>
              </table>
            </div>

            {canEdit && (
              <div
                style={{
                  marginTop: '10px',
                  padding: '10px',
                  background: GREEN_SOFT,
                  border: `1px solid ${GREEN}`,
                  borderRadius: '10px',
                }}
              >
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns:
                      'minmax(0, 2fr) minmax(0, 0.8fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 0.8fr) minmax(0, 1.2fr) auto',
                    gap: '6px',
                    alignItems: 'end',
                  }}
                >
                  <label>
                    <span style={labelStyle}>Material</span>
                    <select
                      value={box.materialId}
                      style={boxStyle}
                      onChange={(event) =>
                        setBox({ ...box, materialId: event.target.value })
                      }
                    >
                      <option value="">Select</option>
                      {materials.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div>
                    <span style={labelStyle}>Unit</span>
                    <div style={greyBox}>{material?.unit ?? ''}</div>
                  </div>
                  <label>
                    <span style={labelStyle}>Qty</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={box.quantity}
                      style={{ ...boxStyle, textAlign: 'right' }}
                      onChange={(event) =>
                        setBox({ ...box, quantity: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    <span style={labelStyle}>Rate</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={box.rate}
                      style={{ ...boxStyle, textAlign: 'right' }}
                      onChange={(event) =>
                        setBox({ ...box, rate: event.target.value })
                      }
                    />
                  </label>
                  <div>
                    <span style={labelStyle}>Amount</span>
                    <div style={{ ...greyBox, justifyContent: 'flex-end' }}>
                      {boxFigures.ok ? rupees(boxFigures.amount) : ''}
                    </div>
                  </div>
                  <label>
                    <span style={labelStyle}>GST %</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={box.gstPercent}
                      style={{ ...boxStyle, textAlign: 'right', padding: '0 6px' }}
                      onChange={(event) =>
                        setBox({ ...box, gstPercent: event.target.value })
                      }
                    />
                  </label>
                  <div>
                    <span style={labelStyle}>Total</span>
                    <div style={{ ...greyBox, justifyContent: 'flex-end' }}>
                      {boxFigures.ok ? rupees(boxFigures.total) : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      style={{
                        ...primaryButtonStyle,
                        height: '34px',
                        padding: '0 12px',
                        whiteSpace: 'nowrap',
                      }}
                      onClick={addOrUpdateItem}
                    >
                      {editingIndex === -1 ? 'Add' : 'Update'}
                    </button>
                    {editingIndex !== -1 && (
                      <button
                        type="button"
                        style={{ ...buttonStyle, height: '34px', padding: '0 10px' }}
                        onClick={() => {
                          setEditingIndex(-1)
                          setBox(emptyItem)
                        }}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
                <div style={{ marginTop: '6px', color: MUTED, fontSize: '12px' }}>
                  GST amount is worked out for you. GST % can be 0.
                </div>
              </div>
            )}
          </section>

          <section
            style={{
              ...cardStyle,
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '8px 12px',
            }}
            aria-label="Totals"
          >
            <div>
              <span style={labelStyle}>Purchase Amount</span>
              <div style={{ ...greyBox, ...num }}>{rupees(figures.amount)}</div>
            </div>
            <div>
              <span style={labelStyle}>Total GST</span>
              <div style={{ ...greyBox, ...num }}>{rupees(figures.gst)}</div>
            </div>
            <div>
              <span style={labelStyle}>Grand Total</span>
              <div
                style={{ ...greyBox, ...num, fontWeight: 700, fontSize: '16px' }}
              >
                {whole(figures.total)}
              </div>
            </div>
            {savedTotals && !dirty && (
              <div style={{ gridColumn: '1 / -1', color: MUTED, fontSize: '12px' }}>
                Saved figures: Purchase Amount {shown(savedTotals.amount)}, GST{' '}
                {shown(savedTotals.gst)}, Grand Total {shown(savedTotals.grand)}.
              </div>
            )}
          </section>

          {problem && (
            <div style={errorBoxStyle} role="alert">
              {problem}
            </div>
          )}
          {info && !problem && (
            <div style={{ color: GREEN, fontWeight: 600 }} role="status">
              {info}
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {canEdit && (
              <button
                type="button"
                style={saving || !dirty ? disabledButtonStyle : primaryButtonStyle}
                disabled={saving || !dirty}
                onClick={save}
              >
                {saving ? 'Saving...' : billId ? 'Save changes' : 'Save bill'}
              </button>
            )}
            {isAdmin && billId && !locked && (
              <button
                type="button"
                style={{ ...buttonStyle, borderColor: '#8A1C14', color: '#8A1C14' }}
                onClick={deleteBill}
              >
                Delete bill
              </button>
            )}
          </div>
        </div>

        {/* ===== Saved bills ===== */}
        <section style={cardStyle} aria-label="Saved bills">
          <strong style={{ color: GREEN_DARK }}>Saved bills</strong>
          <input
            type="search"
            placeholder="Search Bill no., Vendor, Material"
            value={search}
            style={boxStyle}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div style={{ overflow: 'auto', maxHeight: '620px', marginTop: '8px' }}>
            <table style={tableBase}>
              <colgroup>
                <col style={{ width: '12%' }} />
                <col style={{ width: '22%' }} />
                <col style={{ width: '22%' }} />
                <col style={{ width: '22%' }} />
                <col style={{ width: '22%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th style={thStyle}>Bill No.</th>
                  <th style={thStyle}>Date</th>
                  <th style={thStyle}>Vendor</th>
                  <th style={thStyle}>Material</th>
                  <th style={{ ...thStyle, ...num }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row, index) => (
                  <tr
                    key={`${row.purchaseId}-${index}`}
                    onClick={() => openBill(row.purchaseId)}
                    style={{
                      cursor: 'pointer',
                      background:
                        row.purchaseId === billId ? GREEN_SOFT : undefined,
                    }}
                    title={`Open ${row.purchaseCode}`}
                  >
                    <td style={tdStyle} title={row.billNumber}>
                      {row.billNumber}
                    </td>
                    <td style={tdStyle}>{dayText(row.billDate)}</td>
                    <td style={tdStyle} title={row.vendorName}>
                      {row.vendorName}
                    </td>
                    <td style={tdStyle} title={row.materialName}>
                      {row.materialName}
                    </td>
                    <td style={{ ...tdStyle, ...num }}>{shown(row.amount)}</td>
                  </tr>
                ))}
                {Array.from({ length: Math.max(0, 10 - visibleRows.length) }).map(
                  (_, index) => (
                    <tr key={`blank-${index}`}>
                      <td style={tdStyle}>
                        {index === 0 && visibleRows.length === 0
                          ? 'None'
                          : ''}
                      </td>
                      <td style={tdStyle} />
                      <td style={tdStyle} />
                      <td style={tdStyle} />
                      <td style={tdStyle} />
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}

const headerBtn: CSSProperties = {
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
