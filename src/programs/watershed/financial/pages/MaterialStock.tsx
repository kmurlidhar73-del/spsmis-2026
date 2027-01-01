import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import PageHeader from '../../common/PageHeader'
import FindStructure from '../../common/FindStructure'
import type { FoundStructure } from '../../common/FindStructure'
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

// Material Stock (Financial Entry, Location level): Issue, Transfer and
// Write-off of material, per structure. Three tabs on ONE screen, each with
// the same four frames as Purchase Entry:
//   1. Details   2. Materials   3. Stock of the structure   4. Saved list
//
//   Stock = Purchased + Received by transfer - Issued - Transferred out
//           - Written off            (never below 0; the server checks it)

type Kind = 'ISSUE' | 'TRANSFER' | 'WRITEOFF'

type Material = { id: string; name: string; unit: string }
type Info = {
  spsCode: string
  label: string
  panchayatName: string
  villageName: string
  sanctionNumber: string
  asDate: string
}
type StockRow = {
  materialId: string
  materialName: string
  unit: string
  purchased: string
  received: string
  issued: string
  transferredOut: string
  writtenOff: string
  balance: string
}
type Item = {
  materialId: string
  materialName: string
  unit: string
  quantity: string
  value: string
}
type ListRow = {
  entryId: string
  entryNo: number
  entryDate: string
  spsCode: string
  toSpsCode: string | null
  materialName: string
  quantity: string
  unit: string
  value: string | null
}

const REASONS = ['Damaged', 'Too small to move', 'Lost or stolen', 'Other']

const TITLES: Record<Kind, string> = {
  ISSUE: 'Issue',
  TRANSFER: 'Transfer',
  WRITEOFF: 'Write-off',
}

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

function shown(value: string) {
  const number = Number(value)

  return Number.isFinite(number)
    ? number.toLocaleString('en-IN', { maximumFractionDigits: 3 })
    : value
}

function rupees(value: string | null) {
  if (value === null || value === '') return ''

  return Number(value).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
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

function asDateText(value: string | null) {
  if (!value) return ''

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-GB').replace(/\//g, '-')
}

async function readJson(response: Response) {
  return response.json().catch(() => null)
}

const emptyBox = { materialId: '', quantity: '' }

export default function MaterialStock({
  locationId,
  locationName,
  onClose,
}: {
  locationId: string
  locationName: string
  onClose: () => void
}) {
  const [kind, setKind] = useState<Kind>('ISSUE')
  const [roleCode, setRoleCode] = useState('')
  const [materials, setMaterials] = useState<Material[]>([])
  const [picking, setPicking] = useState<'' | 'from' | 'to'>('')
  const [listRows, setListRows] = useState<ListRow[]>([])
  const [summary, setSummary] = useState<{ entries: number; value: string } | null>(
    null
  )
  const [loadError, setLoadError] = useState('')

  // The entry on the screen.
  const [entryId, setEntryId] = useState('')
  const [entryNo, setEntryNo] = useState(0)
  const [entryDate, setEntryDate] = useState(today())
  const [estimateId, setEstimateId] = useState('')
  const [toEstimateId, setToEstimateId] = useState('')
  const [fromInfo, setFromInfo] = useState<Info | null>(null)
  const [toInfo, setToInfo] = useState<Info | null>(null)
  const [reason, setReason] = useState('')
  const [remark, setRemark] = useState('')
  const [items, setItems] = useState<Item[]>([])
  const [dirty, setDirty] = useState(false)
  const [stock, setStock] = useState<StockRow[]>([])

  const [box, setBox] = useState(emptyBox)
  const [editingIndex, setEditingIndex] = useState(-1)
  const [selectedIndex, setSelectedIndex] = useState(-1)

  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const [info, setInfo] = useState('')
  const [search, setSearch] = useState('')

  const isAdmin = roleCode === 'SUPER_ADMIN' || roleCode === 'PROGRAM_ADMIN'
  const canEdit = roleCode === 'PROGRAM_OFFICER' || roleCode === 'DATA_ENTRY'

  const base = '/api/watershed/material-stock'
  const query = `locationId=${encodeURIComponent(locationId)}`

  const loadList = useCallback(
    async (which: Kind) => {
      const response = await fetch(`${base}?${query}&kind=${which}`)
      const body = await readJson(response)

      if (response.ok && Array.isArray(body)) setListRows(body)

      if (which === 'WRITEOFF') {
        const sum = await fetch(`${base}/writeoff-summary?${query}`)
        const sumBody = await readJson(sum)

        setSummary(sum.ok && sumBody ? sumBody : null)
      } else {
        setSummary(null)
      }
    },
    [query]
  )

  useEffect(() => {
    let cancelled = false

    async function start() {
      try {
        const [me, materialRes] = await Promise.all([
          fetch('/api/auth/me').then((r) => (r.ok ? r.json() : null)),
          fetch('/api/materials').then(readJson),
        ])

        if (cancelled) return
        setRoleCode(me?.roleCode ?? '')
        setMaterials(Array.isArray(materialRes) ? materialRes : [])
        await loadList('ISSUE')
      } catch {
        if (!cancelled) setLoadError('Unable to load. Check the backend.')
      }
    }

    start()

    return () => {
      cancelled = true
    }
  }, [query, loadList])

  useEffect(() => {
    if (!dirty) return

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }

    window.addEventListener('beforeunload', warn)

    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // Stock of the From / only structure (an entry being edited is left out,
  // so its own quantities are available again).
  const loadStock = useCallback(
    async (id: string, except: string) => {
      if (!id) {
        setStock([])
        return
      }

      const response = await fetch(
        `${base}/stock?${query}&estimateId=${encodeURIComponent(id)}` +
          (except ? `&exceptId=${encodeURIComponent(except)}` : '')
      )
      const body = await readJson(response)

      setStock(response.ok && Array.isArray(body) ? body : [])
    },
    [query]
  )

  function infoOf(option: FoundStructure): Info {
    return {
      spsCode: option.spsCode,
      label: `${option.spsCode} - ${option.workName} (${option.villageName})`,
      panchayatName: option.panchayatName,
      villageName: option.villageName,
      sanctionNumber: option.sanctionNumber ?? '',
      asDate: asDateText(option.administrativeSanctionAt),
    }
  }

  function touch() {
    setDirty(true)
    setProblem('')
    setInfo('')
  }

  function clearScreen(nextKind: Kind = kind) {
    setEntryId('')
    setEntryNo(0)
    setEntryDate(today())
    setEstimateId('')
    setToEstimateId('')
    setFromInfo(null)
    setToInfo(null)
    setReason('')
    setRemark('')
    setItems([])
    setStock([])
    setDirty(false)
    setBox(emptyBox)
    setEditingIndex(-1)
    setSelectedIndex(-1)
    setProblem('')
    setInfo('')
    setSearch('')
    void nextKind
  }

  function confirmLeave() {
    return (
      !dirty ||
      window.confirm('This entry is not saved. Leave without saving?')
    )
  }

  function newEntry() {
    if (!confirmLeave()) return
    clearScreen()
  }

  async function switchTab(next: Kind) {
    if (next === kind) return
    if (!confirmLeave()) return

    clearScreen(next)
    setKind(next)
    setListRows([])
    await loadList(next)
  }

  function infoFromServer(value: Record<string, string | null> | null): Info | null {
    if (!value) return null

    return {
      spsCode: String(value.spsCode ?? ''),
      label: `${value.spsCode ?? ''} - ${value.workName ?? ''} (${value.villageName ?? ''})`,
      panchayatName: String(value.panchayatName ?? ''),
      villageName: String(value.villageName ?? ''),
      sanctionNumber: String(value.sanctionNumber ?? ''),
      asDate: value.asDate ? dayText(String(value.asDate)) : '',
    }
  }

  async function show(entry: Record<string, unknown>) {
    const saved = entry as {
      id: string
      entryNo: number
      entryDate: string
      estimateId: string
      toEstimateId: string | null
      reason: string | null
      remark: string
      structure: Record<string, string | null> | null
      toStructure: Record<string, string | null> | null
      items: Item[]
    }

    setEntryId(saved.id)
    setEntryNo(saved.entryNo)
    setEntryDate(saved.entryDate)
    setEstimateId(saved.estimateId)
    setToEstimateId(saved.toEstimateId ?? '')
    setFromInfo(infoFromServer(saved.structure))
    setToInfo(infoFromServer(saved.toStructure))
    setReason(saved.reason ?? '')
    setRemark(saved.remark)
    setItems(
      saved.items.map((item) => ({
        materialId: item.materialId,
        materialName: item.materialName,
        unit: item.unit,
        quantity: item.quantity,
        value: item.value ?? '',
      }))
    )
    setDirty(false)
    setBox(emptyBox)
    setEditingIndex(-1)
    setSelectedIndex(-1)
    setProblem('')
    await loadStock(saved.estimateId, saved.id)
  }

  async function openEntry(id: string) {
    if (!confirmLeave()) return

    const response = await fetch(`${base}/${id}?${query}`)
    const body = await readJson(response)

    if (!response.ok || !body) {
      setProblem(body?.message ?? 'Unable to open this entry.')
      return
    }

    setInfo('')
    await show(body)
  }

  async function pickStructure(which: 'from' | 'to', option: FoundStructure) {
    const id = option.id

    if (which === 'from') {
      if (items.length > 0 && id !== estimateId) {
        if (
          !window.confirm(
            'Changing the structure clears the materials already added. Continue?'
          )
        ) {
          return
        }

        setItems([])
        setBox(emptyBox)
        setEditingIndex(-1)
        setSelectedIndex(-1)
      }

      setEstimateId(id)
      setFromInfo(infoOf(option))
      await loadStock(id, entryId)
    } else {
      if (fromInfo && fromInfo.spsCode === option.spsCode) {
        setProblem('From and To structure cannot be the same.')
        return
      }

      setToEstimateId(id)
      setToInfo(infoOf(option))
    }

    setPicking('')
    touch()
  }

  // ---- materials ------------------------------------------------------------

  const stockOf = (materialId: string) =>
    stock.find((row) => row.materialId === materialId)

  // Only materials that have stock on the structure can be chosen.
  const choosable = stock.filter((row) => Number(row.balance) > 0)
  const chosen = stockOf(box.materialId)
  const chosenMaterial = materials.find((item) => item.id === box.materialId)

  function addOrUpdateItem() {
    setProblem('')

    if (!estimateId) return setProblem('Select the structure first.')
    if (!chosen || !chosenMaterial) return setProblem('Select the Material.')

    const quantity = Number(box.quantity)

    if (!(quantity > 0)) return setProblem('Enter the Quantity.')
    if (!/^\d{1,11}(\.\d{1,3})?$/.test(box.quantity)) {
      return setProblem('Quantity can have up to 3 decimals.')
    }

    if (quantity > Number(chosen.balance)) {
      return setProblem(
        `Only ${shown(chosen.balance)} ${chosen.unit} of ${chosen.materialName} is in stock.`
      )
    }

    const used = items.findIndex(
      (item, index) =>
        item.materialId === box.materialId && index !== editingIndex
    )

    if (used !== -1) {
      return setProblem(
        `${chosen.materialName} is already in this entry. A Material can be used only once - edit that row instead.`
      )
    }

    const next: Item = {
      materialId: chosenMaterial.id,
      materialName: chosenMaterial.name,
      unit: chosenMaterial.unit,
      quantity: box.quantity,
      value: '',
    }

    setItems(
      editingIndex === -1
        ? [...items, next]
        : items.map((item, index) => (index === editingIndex ? next : item))
    )
    setBox(emptyBox)
    setEditingIndex(-1)
    setSelectedIndex(-1)
    touch()
  }

  function editSelected() {
    if (selectedIndex < 0) return setProblem('Click a row to edit it.')

    const item = items[selectedIndex]

    setBox({ materialId: item.materialId, quantity: item.quantity })
    setEditingIndex(selectedIndex)
    setProblem('')
  }

  function deleteSelected() {
    if (selectedIndex < 0) return setProblem('Click a row to delete it.')

    setItems(items.filter((_, index) => index !== selectedIndex))
    setSelectedIndex(-1)
    setEditingIndex(-1)
    setBox(emptyBox)
    touch()
  }

  // ---- saving ----------------------------------------------------------------

  function checkBeforeSave(): string {
    if (!entryDate) return 'Enter the Date.'
    if (entryDate > today()) return 'The Date cannot be in the future.'
    if (!estimateId) {
      return kind === 'TRANSFER' ? 'Select the From structure.' : 'Select the Structure.'
    }

    if (kind === 'TRANSFER') {
      if (!toEstimateId) return 'Select the To structure.'
      if (toInfo && fromInfo && toInfo.spsCode === fromInfo.spsCode) {
        return 'From and To structure cannot be the same.'
      }
    }

    if (kind === 'WRITEOFF') {
      if (!reason) return 'Select the Reason.'
      if (!remark.trim()) return 'Remarks are compulsory for a Write-off.'
    }

    if (items.length === 0) return 'Add at least one Material.'

    return ''
  }

  async function save() {
    const message = checkBeforeSave()

    if (message) return setProblem(message)

    setSaving(true)
    setProblem('')
    setInfo('')

    try {
      const response = await fetch(entryId ? `${base}/${entryId}` : base, {
        method: entryId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          locationId,
          estimateId,
          toEstimateId: kind === 'TRANSFER' ? toEstimateId : '',
          entryDate,
          reason: kind === 'WRITEOFF' ? reason : '',
          remark,
          items: items.map((item) => ({
            materialId: item.materialId,
            quantity: item.quantity,
          })),
        }),
      })
      const body = await readJson(response)

      if (!response.ok || !body) {
        setProblem(body?.message ?? 'Unable to save the entry.')
        return
      }

      const savedNo = body.entryNo

      // The form comes back empty, ready for the next entry.
      clearScreen()
      setInfo(`Saved as ${TITLES[kind]} No. ${savedNo}.`)
      await loadList(kind)
    } catch {
      setProblem('Unable to save the entry. Check the backend.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteEntry() {
    if (!entryId) return

    if (
      !window.confirm(
        `Delete ${TITLES[kind]} No. ${entryNo}? The stock goes back. This cannot be undone.`
      )
    ) {
      return
    }

    const response = await fetch(`${base}/${entryId}?${query}`, {
      method: 'DELETE',
    })
    const body = await readJson(response)

    if (!response.ok) {
      setProblem(body?.message ?? 'Unable to delete the entry.')
      return
    }

    clearScreen()
    setInfo('The entry was deleted.')
    await loadList(kind)
  }

  // ---- list ----------------------------------------------------------------

  const visibleRows = useMemo(() => {
    const words = search.trim().toLowerCase()

    if (!words) return listRows

    return listRows.filter((row) =>
      [String(row.entryNo), row.spsCode, row.toSpsCode ?? '', row.materialName]
        .join(' ')
        .toLowerCase()
        .includes(words)
    )
  }, [listRows, search])

  const readOnly = !canEdit

  if (loadError) {
    return (
      <div style={errorBoxStyle} role="alert">
        {loadError}
      </div>
    )
  }

  if (picking) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <PageHeader
          trail={['Watershed', 'Financial Entry', 'Material Stock']}
          title={
            picking === 'to'
              ? 'Material Stock - select the To structure'
              : kind === 'TRANSFER'
                ? 'Material Stock - select the From structure'
                : 'Material Stock - select structure'
          }
          locationName={locationName}
          onBack={() => setPicking('')}
        />
        <FindStructure
          showWorkStatus
          locationId={locationId}
          locationName={locationName}
          title="Select a structure"
          listUrl={`/api/watershed/structure-entry?${query}`}
          onOpen={(row) => void pickStructure(picking, row)}
        />
      </div>
    )
  }

  const tabStyle = (active: boolean): CSSProperties => ({
    padding: '8px 18px',
    background: active ? GREEN : '#FFFFFF',
    color: active ? '#FFFFFF' : GREEN_DARK,
    border: `1px solid ${GREEN}`,
    borderRadius: '8px 8px 0 0',
    fontFamily: 'inherit',
    fontSize: '14px',
    fontWeight: 700,
    cursor: 'pointer',
  })

  const structureSelect = (
    which: 'from' | 'to',
    current: Info | null,
    placeholder: string
  ) => (
    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
      <div style={{ ...greyBox, flex: 1 }} title={current?.label ?? ''}>
        {current?.label ?? placeholder}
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
          onClick={() => {
            setProblem('')
            setPicking(which)
          }}
        >
          Choose structure
        </button>
      )}
    </div>
  )

  const qtyHeader =
    kind === 'ISSUE'
      ? 'Issued Qty'
      : kind === 'TRANSFER'
        ? 'Transfer Qty'
        : 'Write-off Qty'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <PageHeader
        trail={['Watershed', 'Financial Entry', 'Material Stock']}
        title="Material Stock - Issue, Transfer, Write-off"
        locationName={locationName}
        onBack={() => {
          if (confirmLeave()) onClose()
        }}
        right={
          canEdit ? (
            <button type="button" style={headerBtn} onClick={newEntry}>
              New {TITLES[kind].toLowerCase()}
            </button>
          ) : undefined
        }
      />

      <div style={{ display: 'flex', gap: '6px' }}>
        {(['ISSUE', 'TRANSFER', 'WRITEOFF'] as Kind[]).map((item) => (
          <button
            key={item}
            type="button"
            style={tabStyle(item === kind)}
            onClick={() => void switchTab(item)}
          >
            {TITLES[item]}
          </button>
        ))}
      </div>

      {isAdmin && (
        <p style={noteStyle}>
          Entries are made by the Program Officer and Data Entry. You can open
          an entry to see it{' '}
          {entryId ? 'and delete it' : '(only an admin can delete an entry)'}.
        </p>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.75fr) minmax(300px, 1fr)',
          gap: '14px',
          alignItems: 'start',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* ===== Frame 1: details ===== */}
          <section style={cardStyle} aria-label={`${TITLES[kind]} details`}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: '8px 12px',
              }}
            >
              <div>
                <span style={labelStyle}>{TITLES[kind]} No.</span>
                <div style={greyBox}>{entryNo || 'Given on Save'}</div>
              </div>
              <label>
                <span style={labelStyle}>Date *</span>
                <input
                  type="date"
                  max={today()}
                  value={entryDate}
                  disabled={readOnly}
                  style={readOnly ? greyBox : boxStyle}
                  onChange={(event) => {
                    setEntryDate(event.target.value)
                    touch()
                  }}
                />
              </label>

              {kind === 'TRANSFER' ? (
                <label style={{ gridColumn: 'span 2' }}>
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
              ) : (
                <div style={{ gridColumn: 'span 2' }}>
                  <span style={labelStyle}>Structure *</span>
                  {structureSelect('from', fromInfo, 'Select the Structure')}
                </div>
              )}

              {kind === 'TRANSFER' ? (
                <>
                  <div style={{ gridColumn: 'span 2' }}>
                    <span style={labelStyle}>From structure *</span>
                    {structureSelect('from', fromInfo, 'Select the From structure')}
                  </div>
                  <div style={{ gridColumn: 'span 2' }}>
                    <span style={labelStyle}>To structure *</span>
                    {structureSelect('to', toInfo, 'Select the To structure')}
                  </div>
                  <div>
                    <span style={labelStyle}>From - Structure ID</span>
                    <div style={greyBox}>{fromInfo?.spsCode ?? ''}</div>
                  </div>
                  <div>
                    <span style={labelStyle}>From - Village</span>
                    <div style={greyBox}>{fromInfo?.villageName ?? ''}</div>
                  </div>
                  <div>
                    <span style={labelStyle}>To - Structure ID</span>
                    <div style={greyBox}>{toInfo?.spsCode ?? ''}</div>
                  </div>
                  <div>
                    <span style={labelStyle}>To - Village</span>
                    <div style={greyBox}>{toInfo?.villageName ?? ''}</div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <span style={labelStyle}>Structure ID</span>
                    <div style={greyBox}>{fromInfo?.spsCode ?? ''}</div>
                  </div>
                  <div>
                    <span style={labelStyle}>Panchayat</span>
                    <div style={greyBox}>{fromInfo?.panchayatName ?? ''}</div>
                  </div>
                  <div>
                    <span style={labelStyle}>Village</span>
                    <div style={greyBox}>{fromInfo?.villageName ?? ''}</div>
                  </div>
                  <div>
                    <span style={labelStyle}>Sanction No.</span>
                    <div style={greyBox}>{fromInfo?.sanctionNumber ?? ''}</div>
                  </div>
                  <div>
                    <span style={labelStyle}>AS date</span>
                    <div style={greyBox}>{fromInfo?.asDate ?? ''}</div>
                  </div>

                  {kind === 'WRITEOFF' && (
                    <label style={{ gridColumn: 'span 2' }}>
                      <span style={labelStyle}>Reason *</span>
                      <select
                        value={reason}
                        disabled={readOnly}
                        style={readOnly ? greyBox : boxStyle}
                        onChange={(event) => {
                          setReason(event.target.value)
                          touch()
                        }}
                      >
                        <option value="">Select the Reason</option>
                        {REASONS.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <label
                    style={{
                      gridColumn: kind === 'WRITEOFF' ? 'span 3' : 'span 2',
                    }}
                  >
                    <span style={labelStyle}>
                      Remarks{kind === 'WRITEOFF' ? ' *' : ''}
                    </span>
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
                </>
              )}
            </div>
          </section>

          {/* ===== Frame 2: materials ===== */}
          <section style={cardStyle} aria-label="Materials">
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
              <strong style={{ color: GREEN_DARK }}>
                Materials of this {TITLES[kind].toLowerCase()}
              </strong>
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
                  <col style={{ width: '5%' }} />
                  <col style={{ width: kind === 'WRITEOFF' ? '28%' : '35%' }} />
                  <col style={{ width: '15%' }} />
                  <col style={{ width: '18%' }} />
                  <col style={{ width: '12%' }} />
                  {kind === 'WRITEOFF' && <col style={{ width: '22%' }} />}
                </colgroup>
                <thead>
                  <tr>
                    <th style={thStyle}>#</th>
                    <th style={thStyle}>Material</th>
                    <th style={{ ...thStyle, ...num }}>
                      {kind === 'TRANSFER' ? 'Stock in From' : 'Stock'}
                    </th>
                    <th style={{ ...thStyle, ...num }}>{qtyHeader}</th>
                    <th style={thStyle}>Unit</th>
                    {kind === 'WRITEOFF' && (
                      <th style={{ ...thStyle, ...num }}>Value</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: Math.max(items.length, 5) }).map(
                    (_, index) => {
                      const item = items[index]
                      const row = item ? stockOf(item.materialId) : undefined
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
                          <td style={{ ...tdStyle, ...num }}>
                            {row ? shown(row.balance) : ''}
                          </td>
                          <td style={{ ...tdStyle, ...num }}>
                            {item ? shown(item.quantity) : ''}
                          </td>
                          <td style={tdStyle}>{item?.unit ?? ''}</td>
                          {kind === 'WRITEOFF' && (
                            <td style={{ ...tdStyle, ...num }}>
                              {item ? rupees(item.value) : ''}
                            </td>
                          )}
                        </tr>
                      )
                    }
                  )}
                </tbody>
              </table>
            </div>

            {kind === 'WRITEOFF' && (
              <div style={{ marginTop: '6px', color: MUTED, fontSize: '12px' }}>
                Value = quantity x average purchase rate of the material on
                this structure. It is worked out and shown after Save.
              </div>
            )}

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
                      'minmax(0, 2.2fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 0.8fr) auto',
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
                      <option value="">
                        {estimateId
                          ? choosable.length > 0
                            ? 'Select'
                            : 'No stock on this structure'
                          : 'Select the structure first'}
                      </option>
                      {choosable.map((row) => (
                        <option key={row.materialId} value={row.materialId}>
                          {row.materialName} (stock {shown(row.balance)} {row.unit})
                        </option>
                      ))}
                    </select>
                  </label>
                  <div>
                    <span style={labelStyle}>Stock</span>
                    <div style={{ ...greyBox, justifyContent: 'flex-end' }}>
                      {chosen ? shown(chosen.balance) : ''}
                    </div>
                  </div>
                  <label>
                    <span style={labelStyle}>{qtyHeader}</span>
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
                  <div>
                    <span style={labelStyle}>Unit</span>
                    <div style={greyBox}>{chosen?.unit ?? ''}</div>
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
                      {editingIndex === -1 ? 'OK' : 'Update'}
                    </button>
                    {editingIndex !== -1 && (
                      <button
                        type="button"
                        style={{ ...buttonStyle, height: '34px', padding: '0 10px' }}
                        onClick={() => {
                          setEditingIndex(-1)
                          setBox(emptyBox)
                        }}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* ===== Frame 3: stock of this structure ===== */}
          <section style={cardStyle} aria-label="Stock of this structure">
            <strong style={{ color: GREEN_DARK }}>
              Stock of {kind === 'TRANSFER' ? 'the From structure' : 'this structure'}
            </strong>
            {!estimateId ? (
              <p style={{ ...noteStyle, margin: '8px 0 0' }}>
                Select the structure to see its stock.
              </p>
            ) : (
              <>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
                    gap: '8px',
                    marginTop: '8px',
                  }}
                >
                  {(
                    [
                      ['Purchased', chosen?.purchased],
                      ['Received by transfer', chosen?.received],
                      ['Issued', chosen?.issued],
                      ['Transferred out', chosen?.transferredOut],
                      ['Written off', chosen?.writtenOff],
                      ['Balance', chosen?.balance],
                    ] as [string, string | undefined][]
                  ).map(([label, value]) => (
                    <div key={label}>
                      <span style={{ ...labelStyle, fontSize: '11px' }}>{label}</span>
                      <div
                        style={{
                          ...greyBox,
                          justifyContent: 'flex-end',
                          fontWeight: label === 'Balance' ? 700 : 400,
                        }}
                      >
                        {value !== undefined ? shown(value) : ''}
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: '6px', color: MUTED, fontSize: '12px' }}>
                  {chosen
                    ? `Figures for ${chosen.materialName} (${chosen.unit}).`
                    : 'Choose a Material above to see its figures.'}
                </div>
                {stock.length > 0 && (
                  <div style={{ marginTop: '8px', color: MUTED, fontSize: '12.5px' }}>
                    Balance of all materials:{' '}
                    {stock
                      .map(
                        (row) =>
                          `${row.materialName} ${shown(row.balance)} ${row.unit}`
                      )
                      .join(' · ')}
                  </div>
                )}
              </>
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
                {saving
                  ? 'Saving...'
                  : entryId
                    ? 'Save changes'
                    : `Save ${TITLES[kind].toLowerCase()}`}
              </button>
            )}
            {canEdit && (
              <button type="button" style={buttonStyle} onClick={newEntry}>
                New
              </button>
            )}
            {isAdmin && entryId && (
              <button
                type="button"
                style={{ ...buttonStyle, borderColor: '#8A1C14', color: '#8A1C14' }}
                onClick={deleteEntry}
              >
                Delete {TITLES[kind].toLowerCase()}
              </button>
            )}
          </div>
        </div>

        {/* ===== Frame 4: saved list ===== */}
        <section style={cardStyle} aria-label="Saved entries">
          <strong style={{ color: GREEN_DARK }}>Saved {TITLES[kind].toLowerCase()}s</strong>
          {kind === 'WRITEOFF' && summary && (
            <div style={{ color: MUTED, fontSize: '12.5px', marginTop: '4px' }}>
              {summary.entries} write-off{summary.entries === 1 ? '' : 's'}, total
              value {rupees(summary.value)}
            </div>
          )}
          <input
            type="search"
            placeholder="Search No., Structure, Material"
            value={search}
            style={boxStyle}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div style={{ overflow: 'auto', maxHeight: '620px', marginTop: '8px' }}>
            <table style={tableBase}>
              <colgroup>
                <col style={{ width: '10%' }} />
                <col style={{ width: '20%' }} />
                <col style={{ width: kind === 'TRANSFER' ? '19%' : '26%' }} />
                {kind === 'TRANSFER' && <col style={{ width: '19%' }} />}
                <col style={{ width: kind === 'TRANSFER' ? '19%' : '26%' }} />
                <col style={{ width: kind === 'TRANSFER' ? '13%' : '18%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th style={thStyle}>No.</th>
                  <th style={thStyle}>Date</th>
                  <th style={thStyle}>{kind === 'TRANSFER' ? 'From' : 'Structure'}</th>
                  {kind === 'TRANSFER' && <th style={thStyle}>To</th>}
                  <th style={thStyle}>Material</th>
                  <th style={{ ...thStyle, ...num }}>
                    {kind === 'WRITEOFF' ? 'Value' : 'Qty'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row, index) => (
                  <tr
                    key={`${row.entryId}-${index}`}
                    onClick={() => void openEntry(row.entryId)}
                    style={{
                      cursor: 'pointer',
                      background: row.entryId === entryId ? GREEN_SOFT : undefined,
                    }}
                    title={`Open ${TITLES[kind]} No. ${row.entryNo}`}
                  >
                    <td style={tdStyle}>{row.entryNo}</td>
                    <td style={tdStyle}>{dayText(row.entryDate)}</td>
                    <td style={tdStyle} title={row.spsCode}>
                      {row.spsCode}
                    </td>
                    {kind === 'TRANSFER' && (
                      <td style={tdStyle} title={row.toSpsCode ?? ''}>
                        {row.toSpsCode}
                      </td>
                    )}
                    <td style={tdStyle} title={row.materialName}>
                      {row.materialName}
                    </td>
                    <td style={{ ...tdStyle, ...num }}>
                      {kind === 'WRITEOFF'
                        ? rupees(row.value)
                        : `${shown(row.quantity)}`}
                    </td>
                  </tr>
                ))}
                {Array.from({ length: Math.max(0, 10 - visibleRows.length) }).map(
                  (_, index) => (
                    <tr key={`blank-${index}`}>
                      <td style={tdStyle}>
                        {index === 0 && visibleRows.length === 0 ? 'None' : ''}
                      </td>
                      <td style={tdStyle} />
                      <td style={tdStyle} />
                      {kind === 'TRANSFER' && <td style={tdStyle} />}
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
