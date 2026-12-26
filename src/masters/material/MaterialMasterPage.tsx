import { useEffect, useState } from 'react'
import MasterLayout, { MasterField } from '../common/MasterLayout'
import { deleteRecord } from '../common/deleteRecord'

type Material = {
  id: string
  materialCode: string
  name: string
  unit: string
  remark: string
}

// Keep in step with server/common/masters/materials.cjs.
const UNITS = [
  'Nos',
  'Cum',
  'Sqm',
  'Rmt',
  'Kg',
  'Quintal',
  'MT',
  'Litre',
  'Bag',
  'Day',
  'Hours',
]

const emptyForm = { name: '', unit: '', remark: '' }

async function readResponse(response: Response) {
  const data = await response.json().catch(() => null)

  if (!response.ok || data === null) {
    throw new Error(data?.message || 'Unable to complete the request.')
  }

  return data
}

export default function MaterialMasterPage() {
  const [materials, setMaterials] = useState<Material[]>([])
  const [form, setForm] = useState(emptyForm)
  // "editing" = the record loaded in the form (after Edit);
  // "selectedId" = the row clicked in the list (used by Edit and Delete).
  const [editing, setEditing] = useState<Material | null>(null)
  const [selectedId, setSelectedId] = useState('')
  const [search, setSearch] = useState('')

  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const busy = loading || loadFailed || saving

  const needle = search.trim().toLowerCase()
  const visible = materials
    .filter(
      (item) =>
        !needle ||
        item.name.toLowerCase().includes(needle) ||
        item.remark.toLowerCase().includes(needle)
    )
    .sort((a, b) => a.name.localeCompare(b.name))

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setLoadFailed(false)
      setError('')

      try {
        const response = await fetch('/api/materials', {
          signal: controller.signal,
        })
        const data: Material[] = await readResponse(response)

        if (!controller.signal.aborted) setMaterials(data)
      } catch (caught) {
        if (controller.signal.aborted) return

        setLoadFailed(true)
        setError(
          caught instanceof Error ? caught.message : 'Unable to load Materials.'
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [reloadKey])

  // Add: an empty form for a new Material.
  function addNew() {
    if (busy) return

    setForm(emptyForm)
    setEditing(null)
    setSelectedId('')
    setError('')
    setMessage('')
  }

  // Edit: load the selected row into the form.
  function editSelected() {
    if (busy) return

    const item = materials.find((record) => record.id === selectedId)

    if (!item) {
      setError('Click a Material in the list first, then press Edit.')
      setMessage('')
      return
    }

    setEditing(item)
    setForm({ name: item.name, unit: item.unit, remark: item.remark })
    setError('')
    setMessage('')
  }

  async function deleteSelected() {
    if (busy) return

    const item = materials.find((record) => record.id === selectedId)

    if (!item) {
      setError('Click a Material in the list first, then press Delete.')
      setMessage('')
      return
    }

    const result = await deleteRecord(
      `/api/materials/${encodeURIComponent(item.id)}`,
      `Material ${item.name}`
    )

    if (result.status === 'cancelled') return

    if (result.status === 'failed') {
      setError(result.message)
      setMessage('')
      return
    }

    setMaterials((current) => current.filter((record) => record.id !== item.id))

    if (editing?.id === item.id) {
      setEditing(null)
      setForm(emptyForm)
    }

    setSelectedId('')
    setError('')
    setMessage(result.message)
  }

  async function saveMaterial() {
    if (busy) return

    setError('')
    setMessage('')

    if (!form.name.trim()) {
      setError('Enter the Material Name.')
      return
    }

    if (!form.unit) {
      setError('Select the Unit.')
      return
    }

    setSaving(true)

    try {
      const response = await fetch(
        editing
          ? `/api/materials/${encodeURIComponent(editing.id)}`
          : '/api/materials',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        }
      )

      const saved: Material = await readResponse(response)

      setMaterials((current) => [
        ...current.filter((record) => record.id !== saved.id),
        saved,
      ])

      setForm(emptyForm)
      setEditing(null)
      setSelectedId(saved.id)
      setMessage(`Material saved successfully. Code: ${saved.materialCode}`)
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Unable to save the Material.'
      )
    } finally {
      setSaving(false)
    }
  }

  const listBody = loading ? (
    <p className="mst-empty">Loading Materials...</p>
  ) : loadFailed ? (
    <div className="mst-empty">
      <p>Could not load Materials. Check that the backend is running.</p>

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
      {materials.length === 0
        ? 'No Materials added yet.'
        : 'No Materials match your search.'}
    </p>
  ) : (
    <table>
      <thead>
        <tr>
          <th scope="col">Code</th>
          <th scope="col">Material</th>
          <th scope="col">Unit</th>
          <th scope="col">Remarks</th>
        </tr>
      </thead>

      <tbody>
        {visible.map((item) => (
          <tr
            key={item.id}
            className={selectedId === item.id ? 'mst-selected' : ''}
          >
            <td>{item.materialCode}</td>

            <td>
              <button
                type="button"
                className="mst-record-button"
                disabled={busy}
                onClick={() => {
                  setSelectedId(item.id)
                  setError('')
                  setMessage('')
                }}
                aria-pressed={selectedId === item.id}
              >
                {item.name}
              </button>
            </td>

            <td>{item.unit}</td>
            <td>{item.remark}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )

  return (
    <MasterLayout
      breadcrumb="Administration / Shared Masters / Material"
      title="Material Master"
      description="Maintain the list of materials and their Units."
      formTitle={editing ? 'Edit Material' : 'Add Material'}
      formDescription={
        editing
          ? 'Change the details, then press Save.'
          : 'Enter the details of a new Material, then press Save.'
      }
      editing={editing !== null}
      saving={saving}
      busy={busy}
      saveOnly
      theme="green"
      topActions={
        <>
          <button
            type="button"
            className="mst-button"
            disabled={busy}
            onClick={addNew}
          >
            Add
          </button>

          <button
            type="button"
            className="mst-button"
            disabled={busy}
            onClick={editSelected}
          >
            Edit
          </button>

          <button
            type="button"
            className="mst-button"
            disabled={busy}
            onClick={() => void deleteSelected()}
          >
            Delete
          </button>
        </>
      }
      onSubmit={() => void saveMaterial()}
      onClear={addNew}
      error={error}
      message={message}
      listTitle="Saved Materials"
      listDescription="Click a Material, then use Edit or Delete above."
      listBody={listBody}
      searchLabel="Search Material"
      searchPlaceholder="Type a Material name..."
      searchValue={search}
      onSearchChange={setSearch}
      searchDisabled={loading || loadFailed}
      countText={
        loading
          ? 'Loading records...'
          : loadFailed
            ? 'Records unavailable.'
            : `Showing ${visible.length} of ${materials.length} records.`
      }
      hint="Each Material Name can be saved only once."
      fields={
        <>
          <MasterField
            id="material-code"
            label="Code"
            note="Assigned automatically by SPS MIS."
          >
            <input
              id="material-code"
              value={editing?.materialCode ?? ''}
              placeholder="Generated when saved"
              readOnly
            />
          </MasterField>

          <MasterField id="material-name" label="Material Name" required>
            <input
              id="material-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="Enter Material Name"
              maxLength={120}
              required
            />
          </MasterField>

          <MasterField id="material-unit" label="Unit" required>
            <select
              id="material-unit"
              value={form.unit}
              onChange={(event) => setForm({ ...form, unit: event.target.value })}
              required
            >
              <option value="">Select Unit</option>
              {UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
          </MasterField>

          <MasterField id="material-remark" label="Remarks">
            <textarea
              id="material-remark"
              rows={3}
              value={form.remark}
              onChange={(event) =>
                setForm({ ...form, remark: event.target.value })
              }
              maxLength={300}
            />
          </MasterField>
        </>
      }
    />
  )
}
