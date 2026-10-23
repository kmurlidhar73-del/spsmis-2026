import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
}

type Village = {
  id: string
  name: string
}

type Bank = {
  id: string
  name: string
  branchName: string
  ifscCode: string
}

type Household = {
  id: string
  spsCode: string
  name: string
  category: string
  villageName: string
  memberCount: number
}

const emptyHousehold = {
  name: '',
  fatherHusbandName: '',
  category: '',
  villageId: '',
  familySssmId: '', 
  jobCardNumber: '',
  remark: '',
}

function newMember(key: number) {
  return {
    key,
    id: '',
    spsCode: '',
    name: '',
    fatherHusbandName: '',
    gender: '',
    physicallyChallenged: '',
    memberSssmId: '',
    jobCardMemberId: '',
    voterId: '',
    mobileNumber: '',
    accountHolderName: '',
    accountNumber: '',
    bankId: '',
    bankRemark: '',
  }
}

type Member = ReturnType<typeof newMember>
type MemberField = Exclude<keyof Member, 'key' | 'id' | 'spsCode'>
type SavedMember = {
  [K in Exclude<keyof Member, 'key'>]: string | null
}

type HouseholdDetails = {
  id: string
  spsCode: string
  name: string
  fatherHusbandName: string
  category: string
  villageId: string
  familySssmId: string | null
  jobCardNumber: string | null
  remark: string
  members: SavedMember[]
}
const memberTextFields: {
  key: MemberField
  label: string
  required?: boolean
}[] = [
  { key: 'name', label: 'Member Name *', required: true },
  {
    key: 'fatherHusbandName',
    label: 'Father/Husband Name *',
    required: true,
  },
  { key: 'memberSssmId', label: 'Member SSSM ID — required for MP' },
  { key: 'jobCardMemberId', label: 'Job Card Member ID — required for MH' },
  { key: 'voterId', label: 'Voter ID' },
  { key: 'mobileNumber', label: 'Mobile Number' },
]

async function readResponse(response: Response) {
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(data?.message || 'Request failed. Check the backend.')
  }

  if (data === null) {
    throw new Error('Unexpected server response.')
  }

  return data
}

export default function HouseholdMasterPage({
  locationId,
  locationName,
  locationSpsCode,
}: Props) {
  const [form, setForm] = useState(emptyHousehold)
  const [members, setMembers] = useState<Member[]>([newMember(1)])
  const [villages, setVillages] = useState<Village[]>([])
  const [banks, setBanks] = useState<Bank[]>([])
  const [records, setRecords] = useState<Household[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editingId, setEditingId] = useState('')
  const [editingCode, setEditingCode] = useState('')
  const [opening, setOpening] = useState(false)
  const nextKey = useRef(2)

  const endpoint =
    `/api/locations/${encodeURIComponent(locationId)}/households`

  useEffect(() => {
    const controller = new AbortController()

    setLoading(true)
    setLoadFailed(false)
    setError('')
    setMessage('')
    setForm(emptyHousehold)
    setMembers([newMember(1)])
    setVillages([])
    setBanks([])
    setRecords([])
    nextKey.current = 2

    async function load() {
      try {
        const [householdData, villageData, bankData] = await Promise.all([
          fetch(endpoint, { signal: controller.signal })
            .then(readResponse),
          fetch(
            `/api/locations/${encodeURIComponent(locationId)}/villages`,
            { signal: controller.signal }
          ).then(readResponse),
          fetch('/api/banks', { signal: controller.signal })
            .then(readResponse),
        ])

        if (controller.signal.aborted) return

        setRecords(householdData)
        setVillages(villageData)
        setBanks(bankData)
      } catch (error) {
        if (controller.signal.aborted) return

        setLoadFailed(true)
        setError(
          error instanceof Error ? error.message : 'Unable to load data.'
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [endpoint, locationId])

  function changeMember(
    key: number,
    field: MemberField,
    value: string
  ) {
    setMembers((current) =>
      current.map((member) =>
        member.key === key ? { ...member, [field]: value } : member
      )
    )
  }

  function clearForm() {
    setForm(emptyHousehold)
    setMembers([newMember(nextKey.current++)])
    setEditingId('')
    setEditingCode('')
  }
  async function openHousehold(id: string) {
    setOpening(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `${endpoint}/${encodeURIComponent(id)}`
      )

      const data: HouseholdDetails = await readResponse(response)

      setForm({
        name: data.name,
        fatherHusbandName: data.fatherHusbandName,
        category: data.category,
        villageId: data.villageId,
        familySssmId: data.familySssmId ?? '',
        jobCardNumber: data.jobCardNumber ?? '',
        remark: data.remark,
      })

      setMembers(
        data.members.map((member) => ({
          key: nextKey.current++,
          id: member.id ?? '',
          spsCode: member.spsCode ?? '',
          name: member.name ?? '',
          fatherHusbandName: member.fatherHusbandName ?? '',
          gender: member.gender ?? '',
          physicallyChallenged: member.physicallyChallenged ?? '',
          memberSssmId: member.memberSssmId ?? '',
          jobCardMemberId: member.jobCardMemberId ?? '',
          voterId: member.voterId ?? '',
          mobileNumber: member.mobileNumber ?? '',
          accountHolderName: member.accountHolderName ?? '',
          accountNumber: member.accountNumber ?? '',
          bankId: member.bankId ?? '',
          bankRemark: member.bankRemark ?? '',
        }))
      )

      setEditingId(data.id)
      setEditingCode(data.spsCode)
      setMessage(`Opened Household ${data.spsCode} for viewing and editing.`)
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to open Household.'
      )
    } finally {
      setOpening(false)
    }
  }
  async function saveHousehold(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || opening || loading || loadFailed) return

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        editingId
          ? `${endpoint}/${encodeURIComponent(editingId)}`
          : endpoint,
        {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          members: members.map((member) => ({
            id: member.id || undefined,
            name: member.name,
            fatherHusbandName: member.fatherHusbandName,
            gender: member.gender,
            physicallyChallenged: member.physicallyChallenged,
            memberSssmId: member.memberSssmId,
            jobCardMemberId: member.jobCardMemberId,
            voterId: member.voterId,
            mobileNumber: member.mobileNumber,
            accountHolderName: member.accountHolderName,
            accountNumber: member.accountNumber,
            bankId: member.bankId,
            bankRemark: member.bankRemark,
          })),
        }),
      })

      const saved = await readResponse(response)

      const record: Household = {
        id: saved.id,
        spsCode: saved.spsCode,
        name: form.name.trim(),
        category: form.category,
        villageName:
          villages.find((village) => village.id === form.villageId)
            ?.name || '',
        memberCount: saved.members.length,
      }

             setRecords((current) =>
        [
          ...current.filter((item) => item.id !== record.id),
          record,
        ].sort((a, b) => a.name.localeCompare(b.name))
      )

      clearForm()
      setMessage(
        `Saved Household ${saved.spsCode}. Member Codes: ${
          saved.members.map(
            (member: { spsCode: string }) => member.spsCode
          ).join(', ')
        }`
      )
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to save Household.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="household-heading">
      <h2 id="household-heading">Household & Member Master</h2>

      <p>
        Location: <strong>{locationName}</strong>
        {' | '}Location SPS Code: <strong>{locationSpsCode}</strong>
      </p>

      <p>
        * Mandatory. MP requires Family and Member SSSM IDs.
        Maharashtra requires Household Job Card Number and
        Job Card Member IDs.
      </p>

      {loading && <p role="status">Loading records...</p>}
      {error && <p role="alert" style={{ color: '#A12222' }}>{error}</p>}
      {message && <p role="status">{message}</p>}

      {loadFailed && <p>Check the backend, then reopen this form.</p>}

      {!loading && !loadFailed && villages.length === 0 && (
        <p>Add a Village in this Location before creating a Household.</p>
      )}

      <form onSubmit={saveHousehold}>
        <fieldset
                    disabled={
            loading || loadFailed || saving || opening ||
            villages.length === 0
          }
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
          <div style={panelStyle}>
            <h3>Household details</h3>

            <div style={gridStyle}>
              <label>
                SPS Household Code
                <input
                  readOnly
                                    value={editingCode || 'Generated on save — 7 digits'}
                  style={fieldStyle}
                />
              </label>

              <label>
                Household Name *
                <input
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  style={fieldStyle}
                />
              </label>
              <label>
                Father/Husband Name *
                <input
                  required
                  value={form.fatherHusbandName}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      fatherHusbandName: event.target.value,
                    })
                  }
                  style={fieldStyle}
                />
              </label>
              <label>
                Category *
                <select
                  required
                  value={form.category}
                  onChange={(event) =>
                    setForm({ ...form, category: event.target.value })
                  }
                  style={fieldStyle}
                >
                  <option value="">Select Category</option>
                  {['SC', 'ST', 'OBC', 'GEN', 'Other'].map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </select>
              </label>

              <label>
                Village *
                <select
                  required
                  value={form.villageId}
                  onChange={(event) =>
                    setForm({ ...form, villageId: event.target.value })
                  }
                  style={fieldStyle}
                >
                  <option value="">Select Village</option>
                  {villages.map((village) => (
                    <option key={village.id} value={village.id}>
                      {village.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Family SSSM ID — required for MP
                <input
                  inputMode="numeric"
                  pattern="[0-9]+"
                  value={form.familySssmId}
                  onChange={(event) =>
                    setForm({ ...form, familySssmId: event.target.value })
                  }
                  style={fieldStyle}
                />
              </label>

              <label>
                Job Card Number — required for MH
                <input
                  value={form.jobCardNumber}
                  onChange={(event) =>
                    setForm({ ...form, jobCardNumber: event.target.value })
                  }
                  style={fieldStyle}
                />
              </label>
            </div>

            <label style={remarkStyle}>
              Household Remark
              <textarea
                rows={3}
                value={form.remark}
                onChange={(event) =>
                  setForm({ ...form, remark: event.target.value })
                }
                style={fieldStyle}
              />
            </label>
          </div>

          {members.map((member, index) => {
            const bank = banks.find((item) => item.id === member.bankId)

            return (
              <div key={member.key} style={panelStyle}>
                <h3>Member {index + 1}</h3>
                           <p>
                  SPS Member Code:{' '}
                  {member.spsCode || 'Generated on save — 9 digits'}
                </p>

                <div style={gridStyle}>
                  {memberTextFields.map((field) => (
                    <label key={field.key}>
                      {field.label}
                      <input
                        required={field.required}
                        value={member[field.key]}
                        inputMode={
                          ['mobileNumber', 'memberSssmId'].includes(field.key)
                            ? 'numeric'
                            : undefined
                        }
                        pattern={
                          field.key === 'mobileNumber'
                            ? '[0-9]{10}'
                            : field.key === 'memberSssmId'
                              ? '[0-9]+'
                              : undefined
                        }
                        maxLength={
                          field.key === 'mobileNumber' ? 10 : undefined
                        }
                        onChange={(event) =>
                          changeMember(
                            member.key, field.key, event.target.value
                          )
                        }
                        style={fieldStyle}
                      />
                    </label>
                  ))}

                  <label>
                    Gender *
                    <select
                      required
                      value={member.gender}
                      onChange={(event) =>
                        changeMember(member.key, 'gender', event.target.value)
                      }
                      style={fieldStyle}
                    >
                      <option value="">Select Gender</option>
                      {['Male', 'Female', 'Other'].map((value) => (
                        <option key={value} value={value}>{value}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Physically Challenged *
                    <select
                      required
                      value={member.physicallyChallenged}
                      onChange={(event) =>
                        changeMember(
                          member.key,
                          'physicallyChallenged',
                          event.target.value
                        )
                      }
                      style={fieldStyle}
                    >
                      <option value="">Select Y / N</option>
                      <option value="Y">Y</option>
                      <option value="N">N</option>
                    </select>
                  </label>
                </div>

                <h4>Bank details — optional</h4>

                <div style={gridStyle}>
                  <label>
                    Account Holder Name
                    <input
                      value={member.accountHolderName}
                      onChange={(event) =>
                        changeMember(
                          member.key, 'accountHolderName', event.target.value
                        )
                      }
                      style={fieldStyle}
                    />
                  </label>

                  <label>
                    Account Number
                    <input
                      type="text"
                      value={member.accountNumber}
                      onChange={(event) =>
                        changeMember(
                          member.key, 'accountNumber', event.target.value
                        )
                      }
                      style={fieldStyle}
                    />
                  </label>

                  <label>
                    Bank lookup — Bank / Branch / IFSC
                    <select
                      value={member.bankId}
                      onChange={(event) =>
                        changeMember(member.key, 'bankId', event.target.value)
                      }
                      style={fieldStyle}
                    >
                      <option value="">Select Bank — optional</option>
                      {banks.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} — {item.branchName} — {item.ifscCode}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Branch
                    <input
                      readOnly
                      value={bank?.branchName || ''}
                      style={fieldStyle}
                    />
                  </label>

                  <label>
                    IFSC Code
                    <input
                      readOnly
                      value={bank?.ifscCode || ''}
                      style={fieldStyle}
                    />
                  </label>
                </div>

                <label style={remarkStyle}>
                  Bank Remark
                  <textarea
                    rows={2}
                    value={member.bankRemark}
                    onChange={(event) =>
                      changeMember(
                        member.key, 'bankRemark', event.target.value
                      )
                    }
                    style={fieldStyle}
                  />
                </label>

               {!member.id && members.length > 1 && (
                  <button
                    type="button"
                    style={buttonStyle}
                    onClick={() =>
                      setMembers((current) =>
                        current.filter((item) => item.key !== member.key)
                      )
                    }
                  >
                    Remove unsaved Member {index + 1}
                  </button>
                )}
              </div>
            )
          })}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
            <button
              type="button"
              disabled={members.length >= 99}
              style={buttonStyle}
              onClick={() =>
                setMembers((current) => [
                  ...current,
                  newMember(nextKey.current++),
                ])
              }
            >
              Add Member
            </button>

            <button type="submit" style={buttonStyle}>
                            {saving
                ? 'Saving...'
                : editingId
                  ? 'Save Changes'
                  : 'Save Household & Members'}
            </button>

            <button
              type="button"
              style={buttonStyle}
              onClick={() => {
                clearForm()
                setError('')
                setMessage('')
              }}
            >
           {editingId ? 'Cancel Edit' : 'Clear'}
            </button>
          </div>
        </fieldset>
      </form>

      <h3>Saved Households</h3>

      {!loading && !loadFailed && records.length === 0 && (
        <p>No Households have been added to this Location yet.</p>
      )}

      {records.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                                {[
                  'Household Code', 'Name', 'Category',
                  'Village', 'Members', 'Action',
                ]
                  .map((heading) => (
                    <th key={heading} style={cellStyle}>{heading}</th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id}>
                  <td style={cellStyle}>{record.spsCode}</td>
                  <td style={cellStyle}>{record.name}</td>
                  <td style={cellStyle}>{record.category}</td>
                  <td style={cellStyle}>{record.villageName}</td>
                  <td style={cellStyle}>{record.memberCount}</td>
                                    <td style={cellStyle}>
                    <button
                      type="button"
                      style={buttonStyle}
                      disabled={saving || opening}
                      onClick={() => void openHousehold(record.id)}
                    >
                      View Members / Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

const panelStyle: CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid #DFE6DF',
  borderRadius: '12px',
  padding: '24px',
  marginBottom: '24px',
}

const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: '20px',
}

const fieldStyle: CSSProperties = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  padding: '12px',
  marginTop: '8px',
  border: '1px solid #AAB9B0',
  borderRadius: '8px',
  background: '#FFFFFF',
  color: '#173A32',
  fontSize: '16px',
}

const remarkStyle: CSSProperties = {
  display: 'block',
  margin: '20px 0',
}

const buttonStyle: CSSProperties = {
  padding: '10px 16px',
  background: '#226C50',
  color: '#FFFFFF',
  border: 0,
  borderRadius: '8px',
  cursor: 'pointer',
}

const cellStyle: CSSProperties = {
  padding: '12px',
  borderBottom: '1px solid #DFE6DF',
  textAlign: 'left',
}