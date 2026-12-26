import { useEffect, useState } from 'react'
import MasterLayout, { MasterField } from '../common/MasterLayout'
import { deleteRecord } from '../common/deleteRecord'

type Funder = {
  id: string
  spsCode: string
  name: string
  shortName: string
}

async function readResponse(response: Response) {
  const data = await response.json().catch(() => null)

  if (!response.ok || data === null) {
    throw new Error(data?.message || 'Unable to complete the request.')
  }

  return data
}

export default function FunderMasterPage() {
  const [records, setRecords] = useState<Funder[]>([])
  const [name, setName] = useState('')
  const [shortName, setShortName] = useState('')
  const [editing, setEditing] = useState<Funder | null>(null)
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
        record.shortName.toLowerCase().includes(needle)
    )
    .sort((a, b) => a.name.localeCompare(b.name))

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setLoadFailed(false)
      setError('')

      try {
        const response = await fetch('/api/funders', {
          signal: controller.signal,
        })
        const data: Funder[] = await readResponse(response)

        if (!controller.signal.aborted) setRecords(data)
      } catch (caught) {
        if (controller.signal.aborted) return

        setLoadFailed(true)
        setError(
          caught instanceof Error ? caught.message : 'Unable to load Funders.'
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [reloadKey])

  function resetFields() {
    setName('')
    setShortName('')
    setEditing(null)
  }

  function clearForm() {
    resetFields()
    setError('')
    setMessage('')
  }

  function editRecord(record: Funder) {
    if (busy) return

    setEditing(record)
    setName(record.name)
    setShortName(record.shortName)
    setError('')
    setMessage('')
  }

  async function save() {
    if (busy) return

    setError('')
    setMessage('')

    if (!name.trim() || !shortName.trim()) {
      setError('Enter Funder Name and Funder Short Name.')
      return
    }

    setSaving(true)

    try {
      const response = await fetch(
        editing
          ? `/api/funders/${encodeURIComponent(editing.id)}`
          : '/api/funders',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            shortName: shortName.trim(),
          }),
        }
      )

      const saved: Funder = await readResponse(response)

      setRecords((current) => [
        ...current.filter((record) => record.id !== saved.id),
        saved,
      ])

      resetFields()
      setMessage(`Funder saved successfully. SPS Code: ${saved.spsCode}`)
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Unable to save the Funder.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function deleteSelected() {
    if (busy || !editing) return

    const result = await deleteRecord(
      `/api/funders/${encodeURIComponent(editing.id)}`,
      `Funder ${editing.name}`
    )

    if (result.status === 'cancelled') return

    if (result.status === 'failed') {
      setMessage(result.message)
      return
    }

    setRecords((current) =>
      current.filter((record) => record.id !== editing.id)
    )
    clearForm()
    setMessage(result.message)
  }

  const listBody = loading ? (
    <p className="mst-empty">Loading Funders...</p>
  ) : loadFailed ? (
    <div className="mst-empty">
      <p>Could not load Funders. Check that the backend is running.</p>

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
        ? 'No Funders added yet.'
        : 'No Funders match your search.'}
    </p>
  ) : (
    <table>
      <thead>
        <tr>
          <th scope="col">SPS Code</th>
          <th scope="col">Funder Name</th>
          <th scope="col">Short Name</th>
        </tr>
      </thead>

      <tbody>
        {visible.map((record) => (
          <tr
            key={record.id}
            className={editing?.id === record.id ? 'mst-selected' : ''}
          >
            <td>{record.spsCode}</td>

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

            <td>{record.shortName}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )

  return (
    <MasterLayout
      breadcrumb="Administration / Shared Masters / Funder"
      title="Funder Master"
      description="Maintain the Funders and the short name used in sanction numbers."
      formTitle={editing ? 'Edit Funder' : 'Add Funder'}
      formDescription={
        editing
          ? 'Update the selected Funder record.'
          : 'Enter details to create a Funder record.'
      }
      editing={editing !== null}
      saving={saving}
      busy={busy}
      onSubmit={() => void save()}
      onClear={clearForm}
      onDelete={() => void deleteSelected()}
      error={error}
      message={message}
      listTitle="Saved Funders"
      listDescription="Select a Funder Name to edit its details."
      listBody={listBody}
      searchLabel="Search Funder Name"
      searchPlaceholder="Type a Funder Name..."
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
      hint="Click a Funder Name to edit its details."
      fields={
        <>
          <MasterField
            id="funder-code"
            label="Auto-generated SPS Code"
            note="Assigned automatically by SPS MIS."
          >
            <input
              id="funder-code"
              value={editing?.spsCode ?? ''}
              placeholder="Generated when saved"
              readOnly
            />
          </MasterField>

          <MasterField id="funder-name" label="Funder Name" required>
            <input
              id="funder-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Enter Funder Name"
              required
            />
          </MasterField>

          <MasterField
            id="funder-short"
            label="Funder Short Name"
            required
            note="Used at the start of sanction numbers, for example SCB."
          >
            <input
              id="funder-short"
              value={shortName}
              onChange={(event) => setShortName(event.target.value)}
              placeholder="Enter Funder Short Name"
              required
            />
          </MasterField>
        </>
      }
    />
  )
}
