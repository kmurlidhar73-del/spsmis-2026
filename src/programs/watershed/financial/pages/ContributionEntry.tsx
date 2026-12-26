import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import FindStructure from '../../common/FindStructure'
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
  headerGridStyle,
  headerStyle,
  headerTopStyle,
  noteStyle,
  primaryButtonStyle,
  smallLabelStyle,
} from '../../structures/components/structureStyles'

// Community Contribution entry (Financial Entry, Location level).
//
// Choose a structure from the list, then the contributions of that structure:
//   Add Labour : opens the structure's Labour list; the people ticked are
//                added to the grid in the ORDER OF THE TICKS.
//   Add Vendor : adds a row to pick a Vendor.
//   Delete     : removes the ticked rows.
//   Save / Cancel at the bottom. Nothing is stored until Save.
// A row that Payment Entry has mapped is locked.

type Material = { id: string; name: string; unit: string }
type Vendor = {
  id: string
  vendorCode?: string
  vendorName: string
  gstRegistrationNo?: string | null
}
type Labour = {
  memberId: string
  name: string
  fatherHusbandName: string
  villageName: string
  memberSssmId: string | null
  jobCardMemberId: string | null
}
type Row = {
  key: string
  id: string
  mode: 'LABOUR' | 'MATERIAL' | 'CASH'
  materialId: string
  bookNo: string
  receiptNo: string
  receiptDate: string
  amount: string
  maintFund: string
  memberId: string
  sssmId: string
  labourName: string
  // Labour list or S-Labour (skilled) list of the structure.
  labourCategory: 'LABOUR' | 'SKILLED'
  vendorId: string
  vendorName: string
  remark: string
  locked: boolean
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
  padding: '0 3px',
  height: '34px',
  fontSize: '12.5px',
  border: `1px solid ${GREY_LINE}`,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
}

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

const num: CSSProperties = { textAlign: 'right' }

function today() {
  const now = new Date()

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function dateText(value: string | null | undefined) {
  return value ? new Date(value).toLocaleDateString('en-IN') : ''
}

function paise(value: string) {
  const number = Number(value)

  return Number.isFinite(number) ? Math.round(number * 100 + 1e-7) : 0
}

function money(paiseValue: number) {
  return (paiseValue / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

async function readJson(response: Response) {
  return response.json().catch(() => null)
}

let counter = 0
function nextKey() {
  counter += 1

  return `r${counter}`
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <span style={smallLabelStyle}>{label}</span>
      <div
        title={value}
        style={{
          ...greyBoxStyle,
          textAlign: 'left',
          padding: '7px 10px',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {value || '—'}
      </div>
    </div>
  )
}

function signature(rows: Row[]) {
  return JSON.stringify(
    rows.map((r) => [
      r.id,
      r.mode,
      r.materialId,
      r.bookNo,
      r.receiptNo,
      r.receiptDate,
      r.amount,
      r.maintFund,
      r.memberId,
      r.labourCategory,
      r.vendorId,
      r.remark,
    ])
  )
}

function ContributionView({
  estimateId,
  locationId,
  onChangeStructure,
}: {
  estimateId: string
  locationId: string
  onChangeStructure: () => void
}) {
  const [data, setData] = useState<StructureData | null>(null)
  const [error, setError] = useState('')
  const [materials, setMaterials] = useState<Material[]>([])
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [rows, setRows] = useState<Row[]>([])
  const [saved, setSaved] = useState('[]')
  const [ticked, setTicked] = useState<string[]>([])
  const [picker, setPicker] = useState(false)
  // Which list the person picker shows: Labour or S-Labour.
  const [pickerKind, setPickerKind] = useState<'LABOUR' | 'SKILLED'>('LABOUR')
  const [order, setOrder] = useState<string[]>([])
  const [find, setFind] = useState('')
  const [vendorPicker, setVendorPicker] = useState(false)
  const [vendorOrder, setVendorOrder] = useState<string[]>([])
  const [vendorFind, setVendorFind] = useState('')
  const [problem, setProblem] = useState('')
  const [info, setInfo] = useState('')
  const [saving, setSaving] = useState(false)

  const query = `estimateId=${encodeURIComponent(estimateId)}&locationId=${encodeURIComponent(locationId)}`
  const dirty = signature(rows) !== saved

  const toRows = useCallback(
    (list: Array<Record<string, unknown>>): Row[] =>
      list.map((item) => ({
        key: nextKey(),
        id: String(item.id ?? ''),
        mode: item.mode as Row['mode'],
        materialId: String(item.materialId ?? ''),
        bookNo: String(item.bookNo ?? ''),
        receiptNo: String(item.receiptNo ?? ''),
        receiptDate: String(item.receiptDate ?? ''),
        amount: String(item.amount ?? ''),
        maintFund: String(item.maintFund ?? '0'),
        memberId: String(item.memberId ?? ''),
        sssmId: String(item.sssmId ?? ''),
        labourName: String(item.labourName ?? ''),
        labourCategory: item.labourCategory === 'SKILLED' ? 'SKILLED' : 'LABOUR',
        vendorId: String(item.vendorId ?? ''),
        vendorName: String(item.vendorName ?? ''),
        remark: String(item.remark ?? ''),
        locked: Boolean(item.locked),
      })),
    []
  )

  const load = useCallback(async () => {
    const [structure, list, materialRes, vendorRes] = await Promise.all([
      fetch(
        `/api/watershed/structure-entry/${encodeURIComponent(estimateId)}`
      ).then(async (r) => ({ ok: r.ok, body: await readJson(r) })),
      fetch(`/api/watershed/contributions?${query}`).then(async (r) => ({
        ok: r.ok,
        body: await readJson(r),
      })),
      fetch('/api/materials').then(readJson),
      fetch('/api/vendors').then(readJson),
    ])

    if (!structure.ok) {
      throw new Error(structure.body?.message ?? 'Unable to open the structure.')
    }

    if (!list.ok) {
      throw new Error(list.body?.message ?? 'Unable to load the contributions.')
    }

    setData(structure.body)
    setMaterials(Array.isArray(materialRes) ? materialRes : [])
    setVendors(Array.isArray(vendorRes) ? vendorRes : [])

    const loaded = toRows(list.body)

    setRows(loaded)
    setSaved(signature(loaded))
    setTicked([])
  }, [estimateId, query, toRows])

  useEffect(() => {
    load().catch((failure: Error) => setError(failure.message))
  }, [load])

  useEffect(() => {
    if (!dirty) return

    const warn = (event: BeforeUnloadEvent) => event.preventDefault()

    window.addEventListener('beforeunload', warn)

    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const totals = useMemo(() => {
    const sum = { CASH: 0, LABOUR: 0, MATERIAL: 0, maint: 0 }

    for (const row of rows) {
      sum[row.mode] += paise(row.amount)
      sum.maint += paise(row.maintFund)
    }

    return sum
  }, [rows])

  function change(key: string, patch: Partial<Row>) {
    setRows((list) =>
      list.map((row) => (row.key === key ? { ...row, ...patch } : row))
    )
    setProblem('')
    setInfo('')
  }

  function blank(): Pick<
    Row,
    | 'id' | 'bookNo' | 'receiptNo' | 'receiptDate' | 'amount' | 'maintFund'
    | 'materialId' | 'remark' | 'locked' | 'memberId' | 'sssmId'
    | 'labourName' | 'labourCategory' | 'vendorId' | 'vendorName'
  > {
    return {
      id: '',
      bookNo: '',
      receiptNo: '',
      receiptDate: '',
      amount: '',
      maintFund: '0',
      materialId: '',
      remark: '',
      locked: false,
      memberId: '',
      sssmId: '',
      labourName: '',
      labourCategory: 'LABOUR',
      vendorId: '',
      vendorName: '',
    }
  }

  function addPickedVendors() {
    const added: Row[] = []

    for (const vendorId of vendorOrder) {
      const vendor = vendors.find((item) => item.id === vendorId)

      if (!vendor) continue

      added.push({
        ...blank(),
        key: nextKey(),
        mode: 'MATERIAL',
        vendorId,
        vendorName: vendor.vendorName,
      })
    }

    if (added.length === 0) return setProblem('Tick at least one Vendor.')

    setRows((list) => [...list, ...added])
    setVendorOrder([])
    setVendorPicker(false)
    setVendorFind('')
    setProblem('')
  }

  function addPicked() {
    const labour =
      data?.labour ?? []
    const added: Row[] = []

    for (const memberId of order) {
      const person = labour.find((item: Labour) => item.memberId === memberId)

      if (!person) continue

      added.push({
        ...blank(),
        key: nextKey(),
        mode: 'LABOUR',
        memberId,
        sssmId: person.memberSssmId ?? '',
        labourName: person.name,
        labourCategory: pickerKind,
      })
    }

    if (added.length === 0) return setProblem('Tick at least one person.')

    setRows((list) => [...list, ...added])
    setOrder([])
    setPicker(false)
    setFind('')
    setProblem('')
  }

  function deleteTicked() {
    if (ticked.length === 0) return setProblem('Tick the rows to delete.')

    setRows((list) => list.filter((row) => !ticked.includes(row.key)))
    setTicked([])
    setProblem('')
  }

  function checkRows(): string {
    const seen = new Set<string>()

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]
      const name = `Row ${index + 1}: `

      if (row.locked) continue

      if (row.mode === 'MATERIAL' && !row.materialId) {
        return `${name}select the Material.`
      }

      if (!row.memberId && !row.vendorId) return `${name}select the Vendor.`

      if (!row.receiptNo.trim()) return `${name}enter the Receipt No.`

      const key = row.receiptNo.trim().toUpperCase()

      if (seen.has(key)) {
        return `${name}Receipt No. ${row.receiptNo} is used twice in this list.`
      }

      seen.add(key)

      if (!row.receiptDate) return `${name}enter the Receipt Date.`

      if (row.receiptDate > today()) {
        return `${name}the Receipt Date cannot be in the future.`
      }

      if (!(Number(row.amount) > 0)) {
        return `${name}enter the Contribution amount (more than 0).`
      }

      if (row.maintFund !== '' && !(Number(row.maintFund) >= 0)) {
        return `${name}Maint. Fund must be 0 or more.`
      }
    }

    return ''
  }

  async function save() {
    const message = checkRows()

    if (message) return setProblem(message)

    setSaving(true)
    setProblem('')
    setInfo('')

    try {
      const response = await fetch('/api/watershed/contributions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId,
          estimateId,
          rows: rows.map((row) => ({
            id: row.id,
            mode: row.mode,
            materialId: row.mode === 'MATERIAL' ? row.materialId : '',
            bookNo: row.bookNo,
            receiptNo: row.receiptNo,
            receiptDate: row.receiptDate,
            amount: row.amount,
            maintFund: row.maintFund,
            memberId: row.memberId,
            labourCategory: row.labourCategory,
            vendorId: row.vendorId,
            remark: row.remark,
          })),
        }),
      })
      const body = await readJson(response)

      if (!response.ok || !Array.isArray(body)) {
        setProblem(body?.message ?? 'Unable to save.')
        return
      }

      const loaded = toRows(body)

      setRows(loaded)
      setSaved(signature(loaded))
      setTicked([])
      setInfo('Saved.')
    } catch {
      setProblem('Unable to save. Check the backend.')
    } finally {
      setSaving(false)
    }
  }

  function cancel() {
    if (
      dirty &&
      !window.confirm('Throw away the changes made since the last Save?')
    ) {
      return
    }

    load().catch((failure: Error) => setError(failure.message))
    setProblem('')
    setInfo('')
    setPicker(false)
    setOrder([])
    setVendorPicker(false)
    setVendorOrder([])
  }

  function leave() {
    if (!dirty || window.confirm('Not saved. Leave without saving?')) {
      onChangeStructure()
    }
  }

  if (error) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <p role="alert" style={errorBoxStyle}>
          {error}
        </p>
        <div>
          <button type="button" style={buttonStyle} onClick={onChangeStructure}>
            ← Change structure
          </button>
        </div>
      </div>
    )
  }

  if (!data) return <p role="status">Opening the structure…</p>

  const labour: Labour[] =
    data.labour ?? []
  const pickerLabel = pickerKind === 'SKILLED' ? 'S-Labour' : 'Labour'
  const words = find.trim().toLowerCase()
  const pickList = labour.filter((person) =>
    words === ''
      ? true
      : [person.name, person.fatherHusbandName, person.memberSssmId ?? '']
          .join(' ')
          .toLowerCase()
          .includes(words)
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <h3 style={{ margin: 0, color: GREEN_DARK }}>Community Contribution</h3>
      <div style={headerStyle}>
        <div style={headerTopStyle}>
          <strong style={{ fontSize: '18px' }}>{data.structureName}</strong>
          <span style={chipStyle}>{statusLabels[data.status] ?? data.status}</span>
          <span style={chipStyle}>
            {data.workStatus === 'completed' ? 'Completed' : 'Ongoing'}
          </span>
          <span style={{ flexGrow: 1 }} />
          <button type="button" style={buttonStyle} onClick={leave}>
            Change structure
          </button>
        </div>
        <div style={headerGridStyle}>
          <Item label="Name of work" value={data.workName} />
          <Item label="Village" value={data.villageName} />
          <Item
            label="Administrative Sanction"
            value={
              data.administrativeSanctionAt
                ? `${data.sanctionNumber ?? ''} · ${dateText(data.administrativeSanctionAt)}`
                : ''
            }
          />
          <Item label="Project" value={data.projectName ?? ''} />
          <Item label="Structure ID" value={data.spsCode} />
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'end',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {(
            [
              ['T. Cash', totals.CASH],
              ['T. Labour', totals.LABOUR],
              ['T. Material', totals.MATERIAL],
              ['T. Maint. Fund', totals.maint],
            ] as Array<[string, number]>
          ).map(([label, value]) => (
            <div key={label}>
              <span style={smallLabelStyle}>{label}</span>
              <div
                style={{
                  ...greyBoxStyle,
                  minWidth: '100px',
                  marginTop: '3px',
                  padding: '7px 10px',
                }}
              >
                {money(value)}
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            style={primaryButtonStyle}
            onClick={() => {
              setPickerKind('LABOUR')
              setOrder([])
              setPicker(true)
              setVendorPicker(false)
            }}
          >
            Add Labour
          </button>
          <button
            type="button"
            style={primaryButtonStyle}
            onClick={() => {
              setVendorPicker(true)
              setPicker(false)
            }}
          >
            Add Vendor
          </button>
          <button type="button" style={primaryButtonStyle} onClick={deleteTicked}>
            Delete
          </button>
        </div>
      </div>

      {picker && (
        <div
          style={{
            padding: '12px',
            background: GREEN_SOFT,
            border: `1px solid ${GREEN}`,
            borderRadius: '10px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '8px',
              flexWrap: 'wrap',
            }}
          >
            <strong style={{ color: GREEN_DARK }}>
              {pickerLabel} of this structure - tick the people. They are added in the
              order you tick.
            </strong>
            <input
              type="search"
              placeholder="Search name or SSSM ID"
              value={find}
              style={{ ...cellInput, width: '220px', height: '32px' }}
              onChange={(event) => setFind(event.target.value)}
            />
          </div>
          {labour.length === 0 ? (
            <p style={noteStyle}>
              This structure has no {pickerLabel} yet. Add people in the{' '}
              {pickerLabel} tab of Structure Entry first.
            </p>
          ) : (
            <div style={{ maxHeight: '240px', overflow: 'auto', background: '#FFFFFF' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ ...th, width: '60px' }}>Tick</th>
                    <th style={th}>SSSM ID</th>
                    <th style={th}>Name</th>
                    <th style={th}>Father / Husband</th>
                    <th style={th}>Village</th>
                  </tr>
                </thead>
                <tbody>
                  {pickList.map((person) => {
                    const position = order.indexOf(person.memberId)

                    return (
                      <tr
                        key={person.memberId}
                        style={{
                          cursor: 'pointer',
                          background: position >= 0 ? GREEN_SOFT : undefined,
                        }}
                        onClick={() =>
                          setOrder((list) =>
                            list.includes(person.memberId)
                              ? list.filter((id) => id !== person.memberId)
                              : [...list, person.memberId]
                          )
                        }
                      >
                        <td style={td}>
                          <input
                            type="checkbox"
                            checked={position >= 0}
                            readOnly
                            aria-label={`Tick ${person.name}`}
                          />{' '}
                          {position >= 0 ? position + 1 : ''}
                        </td>
                        <td style={td}>{person.memberSssmId ?? ''}</td>
                        <td style={td}>{person.name}</td>
                        <td style={td}>{person.fatherHusbandName}</td>
                        <td style={td}>{person.villageName}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
            <button type="button" style={primaryButtonStyle} onClick={addPicked}>
              Add selected ({order.length})
            </button>
            <button
              type="button"
              style={buttonStyle}
              onClick={() => {
                setPicker(false)
                setOrder([])
                setFind('')
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {vendorPicker && (
        <div
          style={{
            padding: '12px',
            background: GREEN_SOFT,
            border: `1px solid ${GREEN}`,
            borderRadius: '10px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '8px',
              flexWrap: 'wrap',
            }}
          >
            <strong style={{ color: GREEN_DARK }}>
              Vendor Master - tick the Vendors. They are added in the order you
              tick.
            </strong>
            <input
              type="search"
              placeholder="Search Vendor name, code or GST"
              value={vendorFind}
              style={{ ...cellInput, width: '240px', height: '32px' }}
              onChange={(event) => setVendorFind(event.target.value)}
            />
          </div>
          <div style={{ maxHeight: '240px', overflow: 'auto', background: '#FFFFFF' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ ...th, width: '60px' }}>Tick</th>
                  <th style={th}>Vendor Code</th>
                  <th style={th}>Firm / Vendor Name</th>
                  <th style={th}>GST No.</th>
                </tr>
              </thead>
              <tbody>
                {vendors
                  .slice()
                  .sort((a, b) => a.vendorName.localeCompare(b.vendorName))
                  .filter((item) => {
                    const text = vendorFind.trim().toLowerCase()

                    return (
                      text === '' ||
                      [item.vendorName, item.vendorCode ?? '', item.gstRegistrationNo ?? '']
                        .join(' ')
                        .toLowerCase()
                        .includes(text)
                    )
                  })
                  .map((item) => {
                    const position = vendorOrder.indexOf(item.id)

                    return (
                      <tr
                        key={item.id}
                        style={{
                          cursor: 'pointer',
                          background: position >= 0 ? GREEN_SOFT : undefined,
                        }}
                        onClick={() =>
                          setVendorOrder((list) =>
                            list.includes(item.id)
                              ? list.filter((id) => id !== item.id)
                              : [...list, item.id]
                          )
                        }
                      >
                        <td style={td}>
                          <input
                            type="checkbox"
                            checked={position >= 0}
                            readOnly
                            aria-label={`Tick ${item.vendorName}`}
                          />{' '}
                          {position >= 0 ? position + 1 : ''}
                        </td>
                        <td style={td}>{item.vendorCode ?? ''}</td>
                        <td style={td}>{item.vendorName}</td>
                        <td style={td}>{item.gstRegistrationNo ?? ''}</td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
            <button type="button" style={primaryButtonStyle} onClick={addPickedVendors}>
              Add selected ({vendorOrder.length})
            </button>
            <button
              type="button"
              style={buttonStyle}
              onClick={() => {
                setVendorPicker(false)
                setVendorOrder([])
                setVendorFind('')
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: '3%' }} />
            <col style={{ width: '8%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '6%' }} />
            <col style={{ width: '8%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '8%' }} />
            <col style={{ width: '8%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '9%' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={th} />
              <th style={th}>Mode</th>
              <th style={th}>Material</th>
              <th style={th}>Book No.</th>
              <th style={th}>Receipt No.</th>
              <th style={th}>Receipt Date</th>
              <th style={{ ...th, ...num }}>Contribution</th>
              <th style={{ ...th, ...num }}>Maint. Fund</th>
              <th style={th}>SSSM ID</th>
              <th style={th}>Labour Name</th>
              <th style={th}>Vendor</th>
              <th style={th}>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const lock = row.locked
              const grey: CSSProperties = { ...td, background: GREY_FILL }

              return (
                <tr key={row.key}>
                  <td style={td}>
                    <input
                      type="checkbox"
                      disabled={lock}
                      checked={ticked.includes(row.key)}
                      aria-label="Tick row"
                      onChange={(event) =>
                        setTicked((list) =>
                          event.target.checked
                            ? [...list, row.key]
                            : list.filter((key) => key !== row.key)
                        )
                      }
                    />
                  </td>
                  <td style={lock ? grey : td}>
                    <select
                      value={row.mode}
                      disabled={lock}
                      style={cellInput}
                      onChange={(event) => {
                        const mode = event.target.value as Row['mode']

                        change(row.key, {
                          mode,
                          materialId: mode === 'MATERIAL' ? row.materialId : '',
                        })
                      }}
                    >
                      <option value="LABOUR">Labour</option>
                      <option value="MATERIAL">Material</option>
                      <option value="CASH">Cash</option>
                    </select>
                  </td>
                  <td style={row.mode === 'MATERIAL' && !lock ? td : grey}>
                    {row.mode === 'MATERIAL' ? (
                      <select
                        value={row.materialId}
                        disabled={lock}
                        style={cellInput}
                        onChange={(event) =>
                          change(row.key, { materialId: event.target.value })
                        }
                      >
                        <option value="">Select</option>
                        {materials.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      'NA'
                    )}
                  </td>
                  {(
                    [
                      ['bookNo', 'text'],
                      ['receiptNo', 'text'],
                      ['receiptDate', 'date'],
                      ['amount', 'number'],
                      ['maintFund', 'number'],
                    ] as Array<[keyof Row, string]>
                  ).map(([field, type]) => (
                    <td key={field} style={lock ? grey : td}>
                      <input
                        type={type}
                        value={String(row[field])}
                        disabled={lock}
                        maxLength={type === 'text' ? 20 : undefined}
                        max={type === 'date' ? today() : undefined}
                        min={type === 'number' ? 0 : undefined}
                        step={type === 'number' ? 'any' : undefined}
                        style={
                          type === 'number' ? { ...cellInput, ...num } : cellInput
                        }
                        onChange={(event) =>
                          change(row.key, { [field]: event.target.value })
                        }
                      />
                    </td>
                  ))}
                  <td style={grey}>{row.sssmId}</td>
                  <td style={grey} title={row.labourName}>
                    {row.labourName}
                  </td>
                  <td style={grey} title={row.vendorName}>
                    {row.vendorName}
                  </td>
                  <td style={lock ? grey : td}>
                    <input
                      type="text"
                      value={row.remark}
                      disabled={lock}
                      maxLength={200}
                      style={cellInput}
                      onChange={(event) =>
                        change(row.key, { remark: event.target.value })
                      }
                    />
                  </td>
                </tr>
              )
            })}
            {Array.from({ length: Math.max(0, MIN_ROWS - rows.length) }).map(
              (_, index) => (
                <tr key={`blank-${index}`}>
                  {Array.from({ length: 12 }).map((__, cellIndex) => (
                    <td key={cellIndex} style={td} />
                  ))}
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
      {rows.some((row) => row.locked) && (
        <div style={{ color: MUTED, fontSize: '12px' }}>
          Grey rows are mapped in Payment Entry and cannot be changed.
        </div>
      )}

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

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
        <button
          type="button"
          style={primaryButtonStyle}
          disabled={saving}
          onClick={save}
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button type="button" style={buttonStyle} onClick={cancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}

export default function ContributionWorkspace({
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
      <ContributionView
        key={estimateId}
        estimateId={estimateId}
        locationId={locationId}
        onChangeStructure={() => setEstimateId('')}
      />
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
        <button type="button" style={buttonStyle} onClick={onClose}>
          ← Back
        </button>
        <h3 style={{ margin: 0, color: GREEN_DARK }}>
          Community Contribution - {locationName}
        </h3>
      </div>
      <p style={noteStyle}>Click an Estimate No. to open the structure.</p>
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
