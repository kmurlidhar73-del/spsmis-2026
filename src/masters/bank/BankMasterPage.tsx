import { useEffect, useState } from 'react'
import MasterLayout, { MasterField } from '../common/MasterLayout'
import { deleteRecord } from '../common/deleteRecord'

type Bank = {
  id: string
  bankCode: string
  name: string
  ifscCode: string
  branchName: string
  remark: string
}

const emptyForm = {
  name: '',
  ifscCode: '',
  branchName: '',
  remark: '',
}

async function readResponse(response: Response) {
  const data = await response.json().catch(() => null)

  if (!response.ok || data === null) {
    throw new Error(data?.message || 'Unable to complete the request.')
  }

  return data
}

export default function BankMasterPage() {
  const [banks, setBanks] = useState<Bank[]>([])
  const [form, setForm] = useState(emptyForm)
  const [editing, setEditing] = useState<Bank | null>(null)
  const [search, setSearch] = useState('')

  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const busy = loading || loadFailed || saving

  const needle = search.trim().toLowerCase()
  const visible = banks
    .filter(
      (bank) =>
        !needle ||
        bank.name.toLowerCase().includes(needle) ||
        bank.branchName.toLowerCase().includes(needle) ||
        bank.ifscCode.toLowerCase().includes(needle)
    )
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name) ||
        a.branchName.localeCompare(b.branchName)
    )

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setLoadFailed(false)
      setError('')

      try {
        const response = await fetch('/api/banks', {
          signal: controller.signal,
        })
        const data: Bank[] = await readResponse(response)

        if (!controller.signal.aborted) setBanks(data)
      } catch (caught) {
        if (controller.signal.aborted) return

        setLoadFailed(true)
        setError(
          caught instanceof Error ? caught.message : 'Unable to load Banks.'
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [reloadKey])

  function resetFields() {
    setForm(emptyForm)
    setEditing(null)
  }

  function clearForm() {
    resetFields()
    setError('')
    setMessage('')
  }

  function editBank(bank: Bank) {
    if (busy) return

    setEditing(bank)
    setForm({
      name: bank.name,
      ifscCode: bank.ifscCode,
      branchName: bank.branchName,
      remark: bank.remark,
    })
    setError('')
    setMessage('')
  }

  async function saveBank() {
    if (busy) return

    setError('')
    setMessage('')

    if (!form.name.trim() || !form.ifscCode.trim() || !form.branchName.trim()) {
      setError('Enter Bank Name, IFSC Code and Branch Name.')
      return
    }

    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(form.ifscCode.trim())) {
      setError(
        'IFSC Code must be 11 characters: four letters, zero, then six letters or digits.'
      )
      return
    }

    setSaving(true)

    try {
      const response = await fetch(
        editing ? `/api/banks/${encodeURIComponent(editing.id)}` : '/api/banks',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        }
      )

      const saved: Bank = await readResponse(response)

      setBanks((current) => [
        ...current.filter((bank) => bank.id !== saved.id),
        saved,
      ])

      resetFields()
      setMessage(`Bank saved successfully. Bank ID: ${saved.bankCode}`)
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Unable to save the Bank.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function deleteSelected() {
    if (busy || !editing) return

    const result = await deleteRecord(
      `/api/banks/${encodeURIComponent(editing.id)}`,
      `Bank ${editing.name}`
    )

    if (result.status === 'cancelled') return

    if (result.status === 'failed') {
      setMessage(result.message)
      return
    }

    setBanks((current) =>
      current.filter((record) => record.id !== editing.id)
    )
    clearForm()
    setMessage(result.message)
  }

  const listBody = loading ? (
    <p className="mst-empty">Loading Banks...</p>
  ) : loadFailed ? (
    <div className="mst-empty">
      <p>Could not load Banks. Check that the backend is running.</p>

      <button
        type="button"
        className="mst-button"
        onClick={() => setReloadKey((value) => value + 1)}
      >
        Retry
      </button>
    </div>
  ) : visible.length === 0 ? (
    <p className="mst-empty">
      {banks.length === 0
        ? 'No Banks added yet.'
        : 'No Banks match your search.'}
    </p>
  ) : (
    <table>
      <thead>
        <tr>
          <th scope="col">Bank ID</th>
          <th scope="col">Bank Name</th>
          <th scope="col">IFSC Code</th>
          <th scope="col">Branch</th>
        </tr>
      </thead>

      <tbody>
        {visible.map((bank) => (
          <tr
            key={bank.id}
            className={editing?.id === bank.id ? 'mst-selected' : ''}
          >
            <td>{bank.bankCode}</td>

            <td>
              <button
                type="button"
                className="mst-record-button"
                disabled={busy}
                onClick={() => editBank(bank)}
                aria-label={`Edit ${bank.name}, ${bank.branchName}`}
                aria-pressed={editing?.id === bank.id}
              >
                {bank.name}
              </button>
            </td>

            <td>{bank.ifscCode}</td>
            <td>{bank.branchName}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )

  return (
    <MasterLayout
      breadcrumb="Administration / Shared Masters / Bank"
      title="Bank Master"
      description="Maintain bank and branch records shared across SPS Locations."
      formTitle={editing ? 'Edit Bank' : 'Add Bank'}
      formDescription={
        editing
          ? 'Update the selected Bank record.'
          : 'Enter details to create a Bank record.'
      }
      editing={editing !== null}
      saving={saving}
      busy={busy}
      onSubmit={() => void saveBank()}
      onClear={clearForm}
      onDelete={() => void deleteSelected()}
      error={error}
      message={message}
      listTitle="Saved Banks"
      listDescription="Select a Bank Name to edit its details."
      listBody={listBody}
      searchLabel="Search Bank, Branch or IFSC"
      searchPlaceholder="Type a Bank, Branch or IFSC..."
      searchValue={search}
      onSearchChange={setSearch}
      searchDisabled={loading || loadFailed}
      countText={
        loading
          ? 'Loading records...'
          : loadFailed
            ? 'Records unavailable.'
            : `Showing ${visible.length} of ${banks.length} records.`
      }
      hint="Click a Bank Name to edit its details."
      fields={
        <>
          <MasterField
            id="bank-code"
            label="Auto-generated Bank ID"
            note="Assigned automatically by SPS MIS."
          >
            <input
              id="bank-code"
              value={editing?.bankCode ?? ''}
              placeholder="Generated when saved"
              readOnly
            />
          </MasterField>

          <MasterField id="bank-name" label="Bank Name" required>
            <input
              id="bank-name"
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              placeholder="Enter Bank Name"
              required
            />
          </MasterField>

          <MasterField id="bank-ifsc" label="IFSC Code" required>
            <input
              id="bank-ifsc"
              value={form.ifscCode}
              maxLength={11}
              onChange={(event) =>
                setForm({
                  ...form,
                  ifscCode: event.target.value.toUpperCase(),
                })
              }
              placeholder="Example: SBIN0030008"
              required
            />
          </MasterField>

          <MasterField id="bank-branch" label="Branch Name" required>
            <input
              id="bank-branch"
              value={form.branchName}
              onChange={(event) =>
                setForm({ ...form, branchName: event.target.value })
              }
              placeholder="Enter Branch Name"
              required
            />
          </MasterField>

          <MasterField id="bank-remark" label="Remark">
            <textarea
              id="bank-remark"
              rows={3}
              value={form.remark}
              onChange={(event) =>
                setForm({ ...form, remark: event.target.value })
              }
            />
          </MasterField>
        </>
      }
    />
  )
}
