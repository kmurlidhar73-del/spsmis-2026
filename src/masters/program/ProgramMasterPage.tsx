import { useEffect, useState } from 'react'
import MasterLayout, { MasterField } from '../common/MasterLayout'

type Program = {
  id: string
  code: string
  name: string
  status: 'Active' | 'Future'
  sortOrder: number
}

async function readResponse(response: Response) {
  const data = await response.json().catch(() => null)

  if (!response.ok || data === null) {
    throw new Error(data?.message || 'Unable to complete the request.')
  }

  return data
}

export default function ProgramMasterPage() {
  const [records, setRecords] = useState<Program[]>([])
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [status, setStatus] = useState<'Active' | 'Future'>('Future')
  const [sortOrder, setSortOrder] = useState('')
  const [editing, setEditing] = useState<Program | null>(null)
  const [search, setSearch] = useState('')

  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const busy = loading || loadFailed || saving

  const needle = search.trim().toLowerCase()
  const visible = records
    .filter(
      (record) =>
        !needle ||
        record.name.toLowerCase().includes(needle) ||
        record.code.toLowerCase().includes(needle)
    )
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setLoadFailed(false)
      setError('')

      try {
        const response = await fetch('/api/programs', {
          signal: controller.signal,
        })
        const data: Program[] = await readResponse(response)

        if (!controller.signal.aborted) setRecords(data)
      } catch (caught) {
        if (controller.signal.aborted) return

        setLoadFailed(true)
        setError(
          caught instanceof Error ? caught.message : 'Unable to load Programs.'
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [reloadKey])

  function resetFields() {
    setCode('')
    setName('')
    setStatus('Future')
    setSortOrder('')
    setEditing(null)
  }

  function clearForm() {
    resetFields()
    setError('')
    setMessage('')
  }

  function editRecord(record: Program) {
    if (busy) return

    setEditing(record)
    setCode(record.code)
    setName(record.name)
    setStatus(record.status)
    setSortOrder(String(record.sortOrder))
    setError('')
    setMessage('')
  }

  async function save() {
    if (busy) return

    setError('')
    setMessage('')

    if (!editing && !/^[A-Z]{2,6}$/.test(code.trim().toUpperCase())) {
      setError('Program Code must be 2 to 6 capital letters, for example WS.')
      return
    }

    if (!name.trim()) {
      setError('Enter the Program Name.')
      return
    }

    if (sortOrder.trim() && !/^\d{1,4}$/.test(sortOrder.trim())) {
      setError('Order must be a whole number.')
      return
    }

    const wasEditing = editing !== null

    setSaving(true)

    try {
      const response = await fetch(
        editing
          ? `/api/programs/${encodeURIComponent(editing.id)}`
          : '/api/programs',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: code.trim().toUpperCase(),
            name: name.trim(),
            status,
            sortOrder: sortOrder.trim(),
          }),
        }
      )

      const saved: Program = await readResponse(response)

      setRecords((current) => [
        ...current.filter((record) => record.id !== saved.id),
        saved,
      ])

      resetFields()
      setMessage(
        wasEditing ? 'Program changes saved.' : 'Program saved successfully.'
      )
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Unable to save the Program.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (busy || !editing) return

    if (
      !window.confirm(
        `Delete the Program "${editing.name}"? This cannot be undone.`
      )
    ) {
      return
    }

    setError('')
    setMessage('')
    setSaving(true)

    try {
      const response = await fetch(
        `/api/programs/${encodeURIComponent(editing.id)}`,
        { method: 'DELETE' }
      )

      await readResponse(response)

      setRecords((current) =>
        current.filter((record) => record.id !== editing.id)
      )

      resetFields()
      setMessage('Program deleted.')
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Unable to delete the Program.'
      )
    } finally {
      setSaving(false)
    }
  }

  const listBody = loading ? (
    <p className="mst-empty">Loading Programs...</p>
  ) : loadFailed ? (
    <div className="mst-empty">
      <p>Could not load Programs. Check that the backend is running.</p>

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
      {records.length === 0
        ? 'No Programs added yet.'
        : 'No Programs match your search.'}
    </p>
  ) : (
    <table>
      <thead>
        <tr>
          <th scope="col">Order</th>
          <th scope="col">Code</th>
          <th scope="col">Program Name</th>
          <th scope="col">Status</th>
        </tr>
      </thead>

      <tbody>
        {visible.map((record) => (
          <tr
            key={record.id}
            className={editing?.id === record.id ? 'mst-selected' : ''}
          >
            <td>{record.sortOrder}</td>
            <td>{record.code}</td>

            <td>
              <button
                type="button"
                className="mst-record-button"
                disabled={busy}
                onClick={() => editRecord(record)}
                aria-label={`Edit ${record.name}`}
                aria-pressed={editing?.id === record.id}
              >
                {record.name}
              </button>
            </td>

            <td>{record.status}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )

  return (
    <MasterLayout
      breadcrumb="Administration / Shared Masters / Program"
      title="Program Master"
      description="Maintain the SPS Programs. Locations and users are linked to these Programs."
      formTitle={editing ? 'Edit Program' : 'Add Program'}
      formDescription={
        editing
          ? 'Update the selected Program record.'
          : 'Enter details to create a Program record.'
      }
      editing={editing !== null}
      saving={saving}
      busy={busy}
      onSubmit={() => void save()}
      onClear={clearForm}
      extraActions={
        editing ? (
          <button
            type="button"
            className="mst-button mst-danger"
            disabled={busy}
            onClick={() => void remove()}
          >
            Delete
          </button>
        ) : null
      }
      error={error}
      message={message}
      listTitle="Saved Programs"
      listDescription="Select a Program Name to edit its details."
      listBody={listBody}
      searchLabel="Search Program"
      searchPlaceholder="Type a Program Name or Code..."
      searchValue={search}
      onSearchChange={setSearch}
      searchDisabled={loading || loadFailed}
      countText={
        loading
          ? 'Loading records...'
          : loadFailed
            ? 'Records unavailable.'
            : `Showing ${visible.length} of ${records.length} records.`
      }
      hint="Click a Program Name to edit its details."
      fields={
        <>
          <MasterField
            id="program-code"
            label="Program Code"
            required={!editing}
            note={
              editing
                ? 'The Code cannot be changed after the Program is saved.'
                : '2 to 6 capital letters, for example WS. It cannot be changed later.'
            }
          >
            <input
              id="program-code"
              value={code}
              maxLength={6}
              readOnly={editing !== null}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="Enter Program Code"
              required={!editing}
            />
          </MasterField>

          <MasterField id="program-name" label="Program Name" required>
            <input
              id="program-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Enter Program Name"
              required
            />
          </MasterField>

          <MasterField
            id="program-status"
            label="Status"
            required
            note="Active programs are running. Future programs are planned."
          >
            <select
              id="program-status"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as 'Active' | 'Future')
              }
            >
              <option value="Active">Active</option>
              <option value="Future">Future</option>
            </select>
          </MasterField>

          <MasterField
            id="program-order"
            label="Order"
            note="Position on the Admin page. Leave empty to put it last."
          >
            <input
              id="program-order"
              value={sortOrder}
              inputMode="numeric"
              pattern="[0-9]*"
              onChange={(event) => setSortOrder(event.target.value)}
              placeholder="Next number"
            />
          </MasterField>
        </>
      }
    />
  )
}
