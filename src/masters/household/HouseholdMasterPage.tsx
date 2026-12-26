import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  stateName?: string
  onBack?: () => void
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

type MemberRecord = {
  id: string
  householdId: string
  name: string
  fatherHusbandName: string
  villageName: string
  familySssmId: string | null
  jobCardNumber: string | null
  memberSssmId: string | null
  jobCardMemberId: string | null
  accountNumber: string | null
}

type HouseholdRecord = {
  id: string
  spsCode: string
  name: string
  fatherHusbandName: string
  villageName: string
  familySssmId: string | null
  jobCardNumber: string | null
  memberCount: number
}

// Which identification numbers belong to the Location's State:
// MP uses SSSM IDs, Maharashtra uses Job Cards, any other State shows both.
type IdMode = 'MP' | 'MH' | 'BOTH'

function idModeOf(stateName?: string): IdMode {
  const name = (stateName ?? '').toUpperCase()

  if (name.includes('MADHYA')) return 'MP'
  if (name.includes('MAHARASHTRA')) return 'MH'

  return 'BOTH'
}

const HOUSEHOLD_LIST_LIMIT = 200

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

type SaveResult = {
  id: string
  spsCode: string
  members: { id: string; spsCode: string }[]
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
  { key: 'memberSssmId', label: 'Member SSSM ID — MP' },
  { key: 'jobCardMemberId', label: 'Job Card Member ID — MH' },
  { key: 'voterId', label: 'Voter ID' },
  { key: 'mobileNumber', label: 'Mobile Number' },
]

async function readResponse(response: Response) {
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      typeof data?.message === 'string'
        ? data.message
        : 'Request failed. Check the backend.'
    )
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
  stateName,
  onBack,
}: Props) {
  const idMode = idModeOf(stateName)
  const showSssm = idMode !== 'MH'
  const showJobCard = idMode !== 'MP'
  const suffix = (text: string, tag: string) =>
    idMode === 'BOTH' ? `${text} — ${tag}` : text
  const memberFields = memberTextFields.filter(
    (field) =>
      (field.key !== 'memberSssmId' || showSssm) &&
      (field.key !== 'jobCardMemberId' || showJobCard)
  )
  const [form, setForm] = useState(emptyHousehold)
  const [members, setMembers] = useState<Member[]>([newMember(1)])
  const [activeMemberKey, setActiveMemberKey] = useState(1)
  const [villages, setVillages] = useState<Village[]>([])
  const [banks, setBanks] = useState<Bank[]>([])
  const [records, setRecords] = useState<MemberRecord[]>([])
  const [households, setHouseholds] = useState<HouseholdRecord[]>([])
  const [view, setView] = useState<'households' | 'members'>('households')
  // When a Household is open, the Members tab lists only its Members.
  // "Show all Members" turns that off until another Household is opened.
  const [showAllMembers, setShowAllMembers] = useState(false)

  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editingId, setEditingId] = useState('')
  const [editingCode, setEditingCode] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const [searchHouseholdName, setSearchHouseholdName] = useState('')
  const [searchHouseholdVillage, setSearchHouseholdVillage] = useState('')
  const [searchHouseholdId, setSearchHouseholdId] = useState('')
  const [searchMemberId, setSearchMemberId] = useState('')
  const [searchName, setSearchName] = useState('')
  const [searchVillage, setSearchVillage] = useState('')
  const [searchAccount, setSearchAccount] = useState('')

  const nextKey = useRef(2)
  const editorRef = useRef<HTMLDivElement>(null)

  const endpoint =
    `/api/locations/${encodeURIComponent(locationId)}/households`
  const memberEndpoint = `${endpoint}/member-records`
  const villageEndpoint =
    `/api/locations/${encodeURIComponent(locationId)}/villages`

  const busy = loading || loadFailed || saving || opening
  const formDisabled = busy || villages.length === 0
  const activeMember = members.find(
    (member) => member.key === activeMemberKey
  )

  const matchesText = (value: string | null, needle: string) =>
    (value ?? '').toLowerCase().includes(needle.trim().toLowerCase())

  const allVisibleHouseholds = households
    .filter(
      (household) =>
        matchesText(household.name, searchHouseholdName) &&
        matchesText(household.villageName, searchHouseholdVillage) &&
        (!searchHouseholdId.trim() ||
          matchesText(household.familySssmId, searchHouseholdId) ||
          matchesText(household.jobCardNumber, searchHouseholdId))
    )
    .sort((a, b) => a.name.localeCompare(b.name))

  const visibleHouseholds = allVisibleHouseholds.slice(
    0,
    HOUSEHOLD_LIST_LIMIT
  )

  const onlyThisHousehold = editingId !== '' && !showAllMembers
  const householdMembers = onlyThisHousehold
    ? records.filter((record) => record.householdId === editingId)
    : records

  const visibleRecords = householdMembers
    .filter(
      (record) =>
        matchesText(record.name, searchName) &&
        matchesText(record.villageName, searchVillage) &&
        (record.accountNumber ?? '').includes(searchAccount.trim()) &&
        (!searchMemberId.trim() ||
          matchesText(record.memberSssmId, searchMemberId) ||
          matchesText(record.jobCardMemberId, searchMemberId) ||
          matchesText(record.familySssmId, searchMemberId) ||
          matchesText(record.jobCardNumber, searchMemberId))
    )
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name) ||
        a.fatherHusbandName.localeCompare(b.fatherHusbandName)
    )

  useEffect(() => {
    const controller = new AbortController()

    setLoading(true)
    setLoadFailed(false)
    setError('')
    setMessage('')
    setForm(emptyHousehold)
    setMembers([newMember(1)])
    setActiveMemberKey(1)
    setEditingId('')
    setEditingCode('')
    setVillages([])
    setBanks([])
    setRecords([])
    setHouseholds([])
    nextKey.current = 2

    async function load() {
      try {
        const [memberData, householdData, villageData, bankData] =
          await Promise.all([
          fetch(memberEndpoint, { signal: controller.signal })
            .then(readResponse),
          fetch(endpoint, { signal: controller.signal })
            .then(readResponse),
          fetch(villageEndpoint, { signal: controller.signal })
            .then(readResponse),
          fetch('/api/banks', { signal: controller.signal })
            .then(readResponse),
        ])

        if (controller.signal.aborted) return

        setRecords(memberData)
        setHouseholds(householdData)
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
  }, [endpoint, memberEndpoint, villageEndpoint, reloadKey])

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
    const member = newMember(nextKey.current++)
    setForm(emptyHousehold)
    setMembers([member])
    setActiveMemberKey(member.key)
    setEditingId('')
    setEditingCode('')
  }

  function newHousehold() {
    if (saving || opening) return

    clearForm()
    setError('')
    setMessage('Ready for a new Household.')
    editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function addMember() {
    if (formDisabled || members.length >= 99) return

    const member = newMember(nextKey.current++)
    setMembers((current) => [...current, member])
    setActiveMemberKey(member.key)
    setError('')
    setMessage('')
  }

  function removeUnsavedMember(member: Member) {
    if (formDisabled || member.id || members.length <= 1) return

    const remaining = members.filter((item) => item.key !== member.key)
    setMembers(remaining)

    if (activeMemberKey === member.key) {
      setActiveMemberKey(remaining[0].key)
    }

    setError('')
    setMessage('')
  }

  async function openHousehold(record: { householdId: string; id: string }) {
    if (busy) return

    setOpening(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `${endpoint}/${encodeURIComponent(record.householdId)}`
      )
      const data: HouseholdDetails = await readResponse(response)

      if (!data.members.length) {
        throw new Error('This Household has no Members. Please check its data.')
      }

      const loadedMembers: Member[] = data.members.map((member) => ({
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

      setForm({
        name: data.name,
        fatherHusbandName: data.fatherHusbandName,
        category: data.category,
        villageId: data.villageId,
        familySssmId: data.familySssmId ?? '',
        jobCardNumber: data.jobCardNumber ?? '',
        remark: data.remark,
      })

      setMembers(loadedMembers)
      setActiveMemberKey(
        (loadedMembers.find((member) => member.id === record.id)
          ?? loadedMembers[0]).key
      )
      setEditingId(data.id)
      setShowAllMembers(false)
      setEditingCode(data.spsCode)
      setMessage(
        `Opened Household ${data.spsCode}. Select a family member below.`
      )

      editorRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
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

  function validateAllFields(formElement: HTMLFormElement) {
    for (const element of Array.from(formElement.elements)) {
      if (
        !(
          element instanceof HTMLInputElement ||
          element instanceof HTMLSelectElement ||
          element instanceof HTMLTextAreaElement
        )
      ) {
        continue
      }

      if (!element.willValidate || element.validity.valid) continue

      const memberPanel = element.closest<HTMLElement>('[data-member-key]')
      const memberKey = memberPanel?.dataset.memberKey

      if (memberKey) {
        setActiveMemberKey(Number(memberKey))
        const memberIndex = members.findIndex(
          (member) => member.key === Number(memberKey)
        )
        setError(`Check the highlighted field in Member ${memberIndex + 1}.`)
      } else {
        setError('Check the highlighted Household field.')
      }

      requestAnimationFrame(() => {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' })
        element.focus()
        element.reportValidity()
      })

      return false
    }

    return true
  }

  async function saveHousehold(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (formDisabled) return

    setError('')
    setMessage('')

    if (!validateAllFields(event.currentTarget)) return

    if (!form.name.trim() || !form.fatherHusbandName.trim()) {
      setError('Enter Household Name and Father/Husband Name.')
      return
    }

    const invalidMember = members.find(
      (member) => !member.name.trim() || !member.fatherHusbandName.trim()
    )

    if (invalidMember) {
      setActiveMemberKey(invalidMember.key)
      setError('Enter the selected Member’s Name and Father/Husband Name.')
      return
    }

    setSaving(true)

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
        }
      )

      const saved: SaveResult = await readResponse(response)

      clearForm()
      setMessage(
        `Saved Household ${saved.spsCode}. Member Codes: ${
          saved.members.map((member) => member.spsCode).join(', ')
        }`
      )

      try {
        const [refreshed, refreshedHouseholds] = await Promise.all([
          fetch(memberEndpoint).then(readResponse),
          fetch(endpoint).then(readResponse),
        ])
        setRecords(refreshed)
        setHouseholds(refreshedHouseholds)
      } catch {
        setError(
          'Your changes were saved, but the records list could not refresh. ' +
          'Reopen this page to reload the list.'
        )
      }
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to save Household.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="household-master" aria-labelledby="household-heading">
      <style>{`
        .household-master {
          padding: 24px 0;
          background: #F5F7F4;
          color: #173A32;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }
        .household-master, .household-master * {
          box-sizing: border-box;
        }
        .household-master [hidden] {
          display: none !important;
        }
        .household-master .hm-layout {
          display: grid;
          grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
          gap: 0 20px;
          align-items: stretch;
        }
        .household-master .hm-editor,
        .household-master .hm-editor > fieldset {
          display: contents;
        }
        .household-master .hm-hh-panel {
          grid-column: 1;
          grid-row: 1;
        }
        .household-master .hm-records-cell {
          grid-column: 2;
          grid-row: 1;
          display: flex;
        }
        .household-master .hm-records-panel {
          flex: 1 1 auto;
          min-width: 0;
          display: flex;
          flex-direction: column;
        }
        .household-master .hm-records-panel > h3,
        .household-master .hm-records-panel > .hm-tabs,
        .household-master .hm-records-panel > .hm-search {
          flex: 0 0 auto;
        }
        .household-master .hm-rest {
          grid-column: 1 / -1;
          grid-row: 2;
          min-width: 0;
        }
        .household-master .hm-topbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
        }
        .household-master .hm-editor {
          min-width: 0;
        }
        .household-master .hm-panel {
          min-width: 0;
          background: #FFFFFF;
          border: 1px solid #B8D3C2;
          border-radius: 12px;
          overflow: hidden;
          margin-bottom: 20px;
        }
        .household-master .hm-heading {
          margin: 0;
          padding: 16px 20px;
          background: #226C50;
          color: #E1ECE7;
          font-size: 20px;
        }
        .household-master .hm-body {
          padding: 20px;
        }
        .household-master fieldset {
          min-width: 0;
          border: 0;
          padding: 0;
          margin: 0;
        }
        .household-master .hm-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px 16px;
        }
        .household-master .hm-grid > * {
          min-width: 0;
        }
        .household-master .hm-wide,
        .household-master .hm-code-row {
          grid-column: 1 / -1;
        }
        .household-master .hm-code-row > label {
          width: calc(50% - 8px);
        }
        .household-master label {
          display: block;
          font-weight: bold;
        }
        .household-master input,
        .household-master select,
        .household-master textarea {
          display: block;
          width: 100%;
          min-width: 0;
          margin-top: 6px;
          padding: 11px 12px;
          background: #FFFFFF;
          color: #173A32;
          border: 1px solid #AAB9B0;
          border-radius: 7px;
          font: inherit;
          font-weight: normal;
        }
        .household-master input[readonly] {
          background: #F0F5F1;
        }
        .household-master textarea {
          resize: vertical;
        }
        .household-master .hm-bank-heading {
          margin: 24px 0 16px;
          padding-top: 18px;
          border-top: 1px solid #DFE6DF;
        }
        .household-master .hm-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin: 16px 0;
        }
        .household-master .hm-button {
          padding: 10px 16px;
          border: 1px solid #226C50;
          border-radius: 7px;
          background: #226C50;
          color: #E1ECE7;
          cursor: pointer;
          font: inherit;
        }
        .household-master .hm-secondary {
          background: #FFFFFF;
          color: #173A32;
        }
        .household-master button:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }
        .household-master .hm-member-buttons .hm-button {
          text-align: left;
          overflow-wrap: anywhere;
        }
        .household-master .hm-record-window {
          flex: 1 1 auto;
          height: 0;
          min-height: 240px;
          overflow: auto;
        }
        .household-master table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          text-align: left;
        }
        .household-master th,
        .household-master td {
          padding: 11px 12px;
          border-bottom: 1px solid #DFE6DF;
          vertical-align: top;
          overflow-wrap: anywhere;
          font-size: 14px;
        }
        .household-master th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #F0F5F1;
        }
        .household-master .hm-selected-row td {
          background: #E8F2EB;
        }
        .household-master .hm-record-button {
          display: block;
          width: 100%;
          padding: 0;
          border: 0;
          background: transparent;
          color: #173A32;
          text-align: left;
          cursor: pointer;
          font: inherit;
        }
        .household-master .hm-record-button:hover:not(:disabled) {
          text-decoration: underline;
        }
        .household-master .hm-tabs {
          display: flex;
          gap: 8px;
          padding: 12px 16px 0;
          overflow: visible;
          background: #EDF3EF;
        }
        .household-master .hm-tab {
          padding: 9px 14px;
          line-height: 1.3;
          white-space: nowrap;
          border: 1px solid #B8D3C2;
          border-bottom: 0;
          border-radius: 8px 8px 0 0;
          background: #FFFFFF;
          color: #173A32;
          font-weight: 700;
          cursor: pointer;
        }
        .household-master .hm-tab-on {
          background: #226C50;
          color: #FFFFFF;
        }
        .household-master .hm-search-grid.hm-search-grid-4 {
          grid-template-columns: repeat(4, minmax(0, 1fr));
        }
        .household-master .hm-search {
          padding: 16px;
          background: #F5F7F4;
          border-top: 1px solid #B8D3C2;
        }
        .household-master .hm-search-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }
        .household-master .hm-search label {
          font-size: 12px;
        }
        .household-master .hm-search input {
          padding: 8px 8px;
          font-size: 13px;
        }
        .household-master .hm-records-panel th,
        .household-master .hm-records-panel td {
          padding: 9px 6px;
          font-size: 13px;
        }
        .household-master .hm-records-panel th {
          white-space: nowrap;
        }
        .household-master .hm-note {
          color: #52665C;
          font-size: 13px;
        }
        .household-master .hm-empty {
          padding: 20px;
        }
        .household-master .hm-error {
          color: #A12222;
        }
        .household-master :is(button, input, select, textarea):focus-visible {
          outline: 3px solid #8BBBA2;
          outline-offset: 2px;
        }
        @media (max-width: 950px) {
          .household-master .hm-layout {
            grid-template-columns: minmax(0, 1fr);
          }
          .household-master .hm-hh-panel,
          .household-master .hm-records-cell,
          .household-master .hm-rest {
            grid-column: 1;
            grid-row: auto;
          }
        }
        @media (max-width: 600px) {
          .household-master .hm-grid,
          .household-master .hm-search-grid {
            grid-template-columns: minmax(0, 1fr);
          }
          .household-master .hm-code-row > label {
            width: 100%;
          }
        }
      `}</style>

      <p>SPS MIS / Location / Masters</p>
      <h2 id="household-heading">Household & Member Master</h2>
      <p>
        Location: <strong>{locationName}</strong>
        {' | '}Location SPS Code: <strong>{locationSpsCode}</strong>
      </p>
      <p className="hm-note">
        {idMode === 'MP'
          ? '* Mandatory. Madhya Pradesh uses the Family SSSM ID and the Member SSSM IDs.'
          : idMode === 'MH'
            ? '* Mandatory. Maharashtra uses the Household Job Card Number and the Job Card Member IDs.'
            : '* Mandatory. MP requires Family and Member SSSM IDs. Maharashtra requires Household Job Card Number and Job Card Member IDs.'}
      </p>

      <p className="hm-topbar">
        {onBack && (
          <button
            type="button"
            className="hm-button hm-secondary"
            onClick={onBack}
          >
            ← Back
          </button>
        )}
        <button
          type="button"
          className="hm-button"
          disabled={saving || opening}
          onClick={newHousehold}
        >
          + New Household
        </button>
        {editingId && (
          <span className="hm-note">
            {' '}
            Editing Household {editingCode}. Press New Household to start a
            blank one.
          </span>
        )}
      </p>

      {error && <p role="alert" className="hm-error">{error}</p>}
      <p role="status">{opening ? 'Opening Household...' : message}</p>

      {!loading && !loadFailed && villages.length === 0 && (
        <p>Add a Village in this Location before creating a Household.</p>
      )}

      <div className="hm-layout" ref={editorRef}>
        <form
          onSubmit={saveHousehold}
          className="hm-editor"
          noValidate
        >
          <fieldset disabled={formDisabled}>
            <section className="hm-panel hm-hh-panel">
              <h3 className="hm-heading">
                {editingId ? 'Edit Household' : 'Add Household'}
              </h3>
              <div className="hm-body hm-grid">
                <div className="hm-code-row">
                  <label>
                    Household Code
                    <input
                      readOnly
                      value={editingCode}
                      placeholder="Generated on save — 7 digits"
                    />
                  </label>
                </div>

                <label>
                  Household Name *
                  <input
                    required
                    value={form.name}
                    onChange={(event) =>
                      setForm({ ...form, name: event.target.value })
                    }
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
                  />
                </label>

                <label>
                  Village *
                  <select
                    required
                    value={form.villageId}
                    onChange={(event) =>
                      setForm({ ...form, villageId: event.target.value })
                    }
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
                  Category *
                  <select
                    required
                    value={form.category}
                    onChange={(event) =>
                      setForm({ ...form, category: event.target.value })
                    }
                  >
                    <option value="">Select Category</option>
                    {['SC', 'ST', 'OBC', 'GEN', 'Other'].map((value) => (
                      <option key={value} value={value}>{value}</option>
                    ))}
                  </select>
                </label>

                {showSssm && (
                <label>
                  {suffix('Family SSSM ID', 'MP')}
                  <input
                    inputMode="numeric"
                    pattern="[0-9]{8}"
                    maxLength={8}
                    title="Exactly 8 digits"
                    value={form.familySssmId}
                    onChange={(event) =>
                      setForm({ ...form, familySssmId: event.target.value })
                    }
                  />
                </label>
                )}
                {showJobCard && (
                <label>
                  {suffix('Job Card Number', 'MH')}
                  <input
                    value={form.jobCardNumber}
                    onChange={(event) =>
                      setForm({ ...form, jobCardNumber: event.target.value })
                    }
                  />
                </label>
                )}

                <label className="hm-wide">
                  Remark
                  <textarea
                    rows={2}
                    value={form.remark}
                    onChange={(event) =>
                      setForm({ ...form, remark: event.target.value })
                    }
                  />
                </label>
              </div>
            </section>

            <div className="hm-rest">
            <h3>Family Members ({members.length})</h3>
            <div
              className="hm-actions hm-member-buttons"
              role="group"
              aria-label="Select family member"
            >
              {members.map((member, index) => (
                <button
                  key={member.key}
                  type="button"
                  className={
                    activeMemberKey === member.key
                      ? 'hm-button'
                      : 'hm-button hm-secondary'
                  }
                  aria-pressed={activeMemberKey === member.key}
                  aria-controls={`family-member-${member.key}`}
                  onClick={() => setActiveMemberKey(member.key)}
                >
                  {member.name.trim() || `Member ${index + 1}`}
                  {member.spsCode ? ` — ${member.spsCode}` : ''}
                </button>
              ))}
            </div>

            <p className="hm-note">
              Select a name above to view or edit that Member.
              Save Changes saves the Household and all its Members.
            </p>

            {members.map((member, index) => {
              const bank = banks.find((item) => item.id === member.bankId)

              return (
                <section
                  key={member.key}
                  id={`family-member-${member.key}`}
                  data-member-key={member.key}
                  hidden={activeMemberKey !== member.key}
                  className="hm-panel"
                >
                  <h3 className="hm-heading">Member {index + 1}</h3>
                  <div className="hm-body">
                    <div className="hm-grid">
                      <div className="hm-code-row">
                        <label>
                          Member Code
                          <input
                            readOnly
                            value={member.spsCode}
                            placeholder="Generated on save — 9 digits"
                          />
                        </label>
                      </div>

                      {memberFields.map((field) => (
                        <label key={field.key}>
                          {field.key === 'memberSssmId'
                            ? suffix('Member SSSM ID', 'MP')
                            : field.key === 'jobCardMemberId'
                              ? suffix('Job Card Member ID', 'MH')
                              : field.label}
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
                                  ? '[0-9]{9}'
                                  : undefined
                            }
                            maxLength={
                              field.key === 'mobileNumber'
                                ? 10
                                : field.key === 'memberSssmId'
                                  ? 9
                                  : undefined
                            }
                            onChange={(event) =>
                              changeMember(
                                member.key, field.key, event.target.value
                              )
                            }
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
                        >
                          <option value="">Select Y / N</option>
                          <option value="Y">Y</option>
                          <option value="N">N</option>
                        </select>
                      </label>
                    </div>

                    <h4 className="hm-bank-heading">Bank details — optional</h4>
                    <div className="hm-grid">
                      <label>
                        Account Holder Name
                        <input
                          value={member.accountHolderName}
                          onChange={(event) =>
                            changeMember(
                              member.key, 'accountHolderName', event.target.value
                            )
                          }
                        />
                      </label>
                      <label>
                        Account Number
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]{9,18}"
                          maxLength={18}
                          title="Digits only, 9 to 18 digits"
                          value={member.accountNumber}
                          onChange={(event) =>
                            changeMember(
                              member.key, 'accountNumber', event.target.value
                            )
                          }
                        />
                      </label>

                      <label className="hm-wide">
                        Bank lookup — Bank / Branch / IFSC
                        <select
                          value={member.bankId}
                          onChange={(event) =>
                            changeMember(member.key, 'bankId', event.target.value)
                          }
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
                        <input readOnly value={bank?.branchName ?? ''} />
                      </label>
                      <label>
                        IFSC Code
                        <input readOnly value={bank?.ifscCode ?? ''} />
                      </label>

                      <label className="hm-wide">
                        Remark
                        <textarea
                          rows={2}
                          value={member.bankRemark}
                          onChange={(event) =>
                            changeMember(
                              member.key, 'bankRemark', event.target.value
                            )
                          }
                        />
                      </label>
                    </div>

                    {!member.id && members.length > 1 && (
                      <div className="hm-actions">
                        <button
                          type="button"
                          className="hm-button hm-secondary"
                          onClick={() => removeUnsavedMember(member)}
                        >
                          Remove unsaved Member {index + 1}
                        </button>
                      </div>
                    )}
                  </div>
                </section>
              )
            })}

            <div className="hm-actions">
              <button
                type="button"
                disabled={members.length >= 99}
                className="hm-button hm-secondary"
                onClick={addMember}
              >
                Add Member
              </button>
              <button type="submit" className="hm-button">
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Save Changes'
                    : 'Save Household & Members'}
              </button>
              <button
                type="button"
                className="hm-button hm-secondary"
                onClick={() => {
                  clearForm()
                  setError('')
                  setMessage('')
                }}
              >
                {editingId ? 'Cancel Edit' : 'Clear'}
              </button>
            </div>
            </div>
          </fieldset>
        </form>

        <div className="hm-records-cell">
        <section
          className="hm-panel hm-records-panel"
          aria-labelledby="member-records-heading"
        >
          <h3 id="member-records-heading" className="hm-heading">
            Saved Records
          </h3>

          <div className="hm-tabs" role="tablist" aria-label="Saved records">
            <button
              type="button"
              role="tab"
              aria-selected={view === 'households'}
              className={view === 'households' ? 'hm-tab hm-tab-on' : 'hm-tab'}
              onClick={() => setView('households')}
            >
              Households ({households.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'members'}
              className={view === 'members' ? 'hm-tab hm-tab-on' : 'hm-tab'}
              onClick={() => setView('members')}
            >
              Members ({householdMembers.length})
            </button>
          </div>

          <div
            className="hm-record-window"
            role="region"
            aria-label="Saved records"
            tabIndex={0}
          >
            {loading ? (
              <p className="hm-empty">Loading records...</p>
            ) : loadFailed ? (
              <div className="hm-empty">
                <p>Check the backend, then retry.</p>
                <button
                  type="button"
                  className="hm-button"
                  onClick={() => setReloadKey((value) => value + 1)}
                >
                  Retry
                </button>
              </div>
            ) : view === 'households' ? (
              visibleHouseholds.length === 0 ? (
                <p className="hm-empty">
                  {households.length === 0
                    ? 'No Households added to this Location yet.'
                    : 'No Households match your search.'}
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">F/H</th>
                      <th scope="col">Village</th>
                      <th scope="col">
                        {idMode === 'MP'
                          ? 'F-SSSM ID'
                          : idMode === 'MH'
                            ? 'Job Card'
                            : 'F-SSSM / Job Card'}
                      </th>
                      <th scope="col">Mem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleHouseholds.map((household) => {
                      const selected = editingId === household.id

                      return (
                        <tr
                          key={household.id}
                          className={selected ? 'hm-selected-row' : ''}
                        >
                          <td>
                            <button
                              type="button"
                              className="hm-record-button"
                              disabled={busy}
                              onClick={() =>
                                void openHousehold({
                                  householdId: household.id,
                                  id: '',
                                })
                              }
                              aria-label={`Open Household ${household.name}`}
                              aria-pressed={selected}
                            >
                              {household.name}
                            </button>
                          </td>
                          <td>{household.fatherHusbandName}</td>
                          <td>{household.villageName}</td>
                          <td>
                            {idMode === 'MP'
                              ? household.familySssmId ?? '—'
                              : idMode === 'MH'
                                ? household.jobCardNumber ?? '—'
                                : household.familySssmId ??
                                  household.jobCardNumber ??
                                  '—'}
                          </td>
                          <td>{household.memberCount}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )
            ) : visibleRecords.length === 0 ? (
              <p className="hm-empty">
                {records.length === 0
                  ? 'No Members added to this Location yet.'
                  : 'No Members match your search.'}
              </p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">F/H</th>
                    <th scope="col">Village</th>
                    <th scope="col">
                      {idMode === 'MP'
                        ? 'F-SSSM ID'
                        : idMode === 'MH'
                          ? 'Job Card'
                          : 'F-SSSM / Job Card'}
                    </th>
                    <th scope="col">
                      {idMode === 'MP'
                        ? 'M-SSSM ID'
                        : idMode === 'MH'
                          ? 'Card Mem ID'
                          : 'M-SSSM / Card Mem'}
                    </th>
                    <th scope="col">A/C No.</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRecords.map((record) => {
                    const selected =
                      editingId === record.householdId &&
                      activeMember?.id === record.id

                    return (
                      <tr
                        key={record.id}
                        className={selected ? 'hm-selected-row' : ''}
                      >
                        <td>
                          <button
                            type="button"
                            className="hm-record-button"
                            disabled={busy}
                            onClick={() => void openHousehold(record)}
                            aria-label={`Open Household for ${record.name}`}
                            aria-pressed={selected}
                          >
                            {record.name}
                          </button>
                        </td>
                        <td>{record.fatherHusbandName}</td>
                        <td>{record.villageName}</td>
                        <td>
                          {idMode === 'MP'
                            ? record.familySssmId ?? '—'
                            : idMode === 'MH'
                              ? record.jobCardNumber ?? '—'
                              : record.familySssmId ??
                                record.jobCardNumber ??
                                '—'}
                        </td>
                        <td>
                          {idMode === 'MP'
                            ? record.memberSssmId ?? '—'
                            : idMode === 'MH'
                              ? record.jobCardMemberId ?? '—'
                              : record.memberSssmId ??
                                record.jobCardMemberId ??
                                '—'}
                        </td>
                        <td>{record.accountNumber ?? '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="hm-search">
            {view === 'households' ? (
              <div className="hm-search-grid">
                <label>
                  Name
                  <input
                    type="search"
                    value={searchHouseholdName}
                    onChange={(event) =>
                      setSearchHouseholdName(event.target.value)
                    }
                    disabled={loading || loadFailed}
                    placeholder="Name"
                  />
                </label>
                <label>
                  Village
                  <input
                    type="search"
                    value={searchHouseholdVillage}
                    onChange={(event) =>
                      setSearchHouseholdVillage(event.target.value)
                    }
                    disabled={loading || loadFailed}
                    placeholder="Village"
                  />
                </label>
                <label>
                  {idMode === 'MP'
                    ? 'F-SSSM ID'
                    : idMode === 'MH'
                      ? 'Job Card'
                      : 'F-SSSM / Job Card'}
                  <input
                    type="search"
                    value={searchHouseholdId}
                    onChange={(event) =>
                      setSearchHouseholdId(event.target.value)
                    }
                    disabled={loading || loadFailed}
                    placeholder="Number"
                  />
                </label>
              </div>
            ) : (
              <div className="hm-search-grid hm-search-grid-4">
                <label>
                  Name
                  <input
                    type="search"
                    value={searchName}
                    onChange={(event) => setSearchName(event.target.value)}
                    disabled={loading || loadFailed}
                    placeholder="Name"
                  />
                </label>
                <label>
                  Village
                  <input
                    type="search"
                    value={searchVillage}
                    onChange={(event) => setSearchVillage(event.target.value)}
                    disabled={loading || loadFailed}
                    placeholder="Village"
                  />
                </label>
                <label>
                  {idMode === 'MP'
                    ? 'SSSM ID'
                    : idMode === 'MH'
                      ? 'Job Card'
                      : 'SSSM / Job Card'}
                  <input
                    type="search"
                    value={searchMemberId}
                    onChange={(event) => setSearchMemberId(event.target.value)}
                    disabled={loading || loadFailed}
                    placeholder="F or M ID"
                  />
                </label>
                <label>
                  A/C No.
                  <input
                    type="search"
                    value={searchAccount}
                    onChange={(event) => setSearchAccount(event.target.value)}
                    disabled={loading || loadFailed}
                    placeholder="A/C No."
                  />
                </label>
              </div>
            )}
            <p className="hm-note" role="status">
              {loading
                ? 'Loading records...'
                : loadFailed
                  ? 'Records unavailable.'
                  : view === 'households'
                    ? allVisibleHouseholds.length > visibleHouseholds.length
                      ? `Showing the first ${visibleHouseholds.length} of ${allVisibleHouseholds.length} Households. Type in a search box to narrow the list.`
                      : `Showing ${visibleHouseholds.length} of ${households.length} Households.`
                    : onlyThisHousehold
                      ? `Showing ${visibleRecords.length} Member(s) of the open Household.`
                      : `Showing ${visibleRecords.length} of ${records.length} Members.`}
              {view === 'members' && onlyThisHousehold && (
                <>
                  {' '}
                  <button
                    type="button"
                    className="hm-button"
                    onClick={() => setShowAllMembers(true)}
                  >
                    Show all Members
                  </button>
                </>
              )}
            </p>
            <p className="hm-note">
              Click a name to open that Household. Search fields can be used
              together.
            </p>
          </div>
        </section>
        </div>
      </div>
    </section>
  )
}