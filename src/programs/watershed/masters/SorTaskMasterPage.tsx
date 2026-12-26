import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

type SorEntry = {
  id: string
  spsCode: string
  districtName: string
  appliedDate: string
}

type Task = {
  id: string
  sorEntryId: string
  pageNumber: string
  taskNumber: string
  description: string
  unit: string
  rate: string | null
  remark: string
}

const emptyForm = {
  pageNumber: '',
  taskNumber: '',
  description: '',
  unit: '',
  rate: '',
  remark: '',
}

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(body?.message || 'Request failed. Please try again.')
  }

  if (body === null) {
    throw new Error('The server returned an invalid response.')
  }

  return body as T
}

export default function SorTaskMasterPage() {
  const [sors, setSors] = useState<SorEntry[]>([])
  const [sorId, setSorId] = useState('')
  const [records, setRecords] = useState<Task[]>([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [loadingSors, setLoadingSors] = useState(true)
  const [loadingTasks, setLoadingTasks] = useState(false)
  const [saving, setSaving] = useState(false)
  const [sorError, setSorError] = useState('')
  const [taskError, setTaskError] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [reloadSors, setReloadSors] = useState(0)
  const [reloadTasks, setReloadTasks] = useState(0)

  const [searchNumber, setSearchNumber] = useState('')
  const [searchDescription, setSearchDescription] = useState('')

  const selectedSor = sors.find((record) => record.id === sorId)
  const busy = loadingSors || loadingTasks || saving

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoadingSors(true)
      setSorError('')

      try {
        const data = await readResponse<SorEntry[]>(
          await fetch('/api/watershed/sor-entries', {
            signal: controller.signal,
          })
        )

        if (!controller.signal.aborted) setSors(data)
      } catch (error) {
        if (!controller.signal.aborted) {
          setSorError(
            error instanceof Error ? error.message : 'Unable to load SORs.'
          )
        }
      } finally {
        if (!controller.signal.aborted) setLoadingSors(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [reloadSors])

  useEffect(() => {
    if (!sorId) return

    const controller = new AbortController()

    async function load() {
      setLoadingTasks(true)
      setTaskError('')

      try {
        const data = await readResponse<Task[]>(
          await fetch(`/api/watershed/sor-entries/${sorId}/tasks`, {
            signal: controller.signal,
          })
        )

        if (!controller.signal.aborted) setRecords(data)
      } catch (error) {
        if (!controller.signal.aborted) {
          setTaskError(
            error instanceof Error ? error.message : 'Unable to load Tasks.'
          )
        }
      } finally {
        if (!controller.signal.aborted) setLoadingTasks(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [sorId, reloadTasks])

  function clearNotice() {
    setMessage('')
    setError('')
  }

  function clearForm() {
    setForm({ ...emptyForm })
    setEditingId(null)
  }

  function editTask(record: Task) {
    setEditingId(record.id)
    setForm({
      pageNumber: record.pageNumber,
      taskNumber: record.taskNumber,
      description: record.description,
      unit: record.unit,
      rate: record.rate === null ? '' : String(record.rate),
      remark: record.remark,
    })
    clearNotice()
  }

  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!sorId || busy || taskError || sorError) return

    if (
      !form.taskNumber.trim() ||
      !form.description.trim() ||
      !form.unit.trim()
    ) {
      setError('Enter Task Number, Description and Unit.')
      return
    }

    if (
      form.rate.trim() !== '' &&
      !/^\d{1,10}(\.\d{1,4})?$/.test(form.rate.trim())
    ) {
      setError(
        'Enter a non-negative Rate with up to 10 digits before and 4 digits after the decimal.'
      )
      return
    }

    setSaving(true)
    clearNotice()

    try {
      const base = `/api/watershed/sor-entries/${sorId}/tasks`
      const wasEditing = editingId !== null

      const saved = await readResponse<Task>(
        await fetch(editingId ? `${base}/${editingId}` : base, {
          method: editingId ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pageNumber: form.pageNumber.trim(),
            taskNumber: form.taskNumber.trim(),
            description: form.description.trim(),
            unit: form.unit.trim(),
            rate: form.rate.trim() || null,
            remark: form.remark.trim(),
          }),
        })
      )

      setRecords((previous) => {
        const updated = [
          ...previous.filter((record) => record.id !== saved.id),
          saved,
        ]

        return updated.sort((a, b) =>
          a.taskNumber.localeCompare(b.taskNumber, undefined, {
            numeric: true,
          })
        )
      })

      clearForm()
      setMessage(
        wasEditing
          ? 'Task changes saved successfully.'
          : 'Task saved successfully.'
      )
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to save Task.'
      )
    } finally {
      setSaving(false)
    }
  }

  const filtered = records.filter(
    (record) =>
      record.taskNumber
        .toLowerCase()
        .includes(searchNumber.trim().toLowerCase()) &&
      record.description
        .toLowerCase()
        .includes(searchDescription.trim().toLowerCase())
  )

  return (
    <section className="sor-task-master">
      <style>{`
        .sor-task-master {
          color: #173A32;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }
        .sor-task-master, .sor-task-master * {
          box-sizing: border-box;
        }
        .sor-task-master .st-layout {
          display: grid;
          width: 100%;
          grid-template-columns: minmax(220px, 0.8fr) minmax(0, 1.7fr);
          gap: 24px;
          align-items: start;
        }
        .sor-task-master .st-panel {
          min-width: 0;
          background: #FFFFFF;
          border: 1px solid #B8D3C2;
          border-radius: 10px;
          overflow: hidden;
        }
        .sor-task-master .st-heading {
          margin: 0;
          padding: 16px 20px;
          background: #226C50;
          color: #E1ECE7;
          font-size: 20px;
        }
        .sor-task-master .st-body { padding: 20px; }
        .sor-task-master .st-field { margin-bottom: 16px; }
        .sor-task-master label {
          display: block;
          margin-bottom: 6px;
          font-weight: bold;
        }
        .sor-task-master input,
        .sor-task-master select,
        .sor-task-master textarea {
          width: 100%;
          display: block;
          padding: 10px 12px;
          border: 1px solid #AAB9B0;
          border-radius: 7px;
          background: #FFFFFF;
          color: #173A32;
          font: inherit;
        }
        .sor-task-master textarea {
          min-height: 90px;
          resize: vertical;
        }
        .sor-task-master :focus-visible {
          outline: 2px solid #226C50;
          outline-offset: 2px;
        }
        .sor-task-master fieldset {
          border: 0;
          padding: 0;
          margin: 0;
          min-width: 0;
        }
        .sor-task-master .st-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0 16px;
        }
        .sor-task-master .st-button {
          padding: 9px 14px;
          border: 1px solid #226C50;
          border-radius: 7px;
          background: #226C50;
          color: #FFFFFF;
          font: inherit;
          cursor: pointer;
        }
        .sor-task-master .st-secondary {
          color: #226C50;
          background: #FFFFFF;
        }
        .sor-task-master button:disabled {
          opacity: .6;
          cursor: not-allowed;
        }
        .sor-task-master .st-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }
        .sor-task-master .st-records {
          max-height: 520px;
          overflow: auto;
          width: 100%;
        }
        .sor-task-master .st-records table {
          width: 100%;
          min-width: 0;
          table-layout: fixed;
          border-collapse: collapse;
          text-align: left;
        }
        .sor-task-master .st-records th:nth-child(1),
        .sor-task-master .st-records td:nth-child(1) {
          width: 17%;
        }
        .sor-task-master .st-records th:nth-child(2),
        .sor-task-master .st-records td:nth-child(2) {
          width: 53%;
        }
        .sor-task-master .st-records th:nth-child(3),
        .sor-task-master .st-records td:nth-child(3) {
          width: 10%;
          white-space: nowrap;
        }
        .sor-task-master .st-records th:nth-child(4),
        .sor-task-master .st-records td:nth-child(4) {
          width: 11%;
          white-space: nowrap;
        }
        .sor-task-master .st-records th:nth-child(5),
        .sor-task-master .st-records td:nth-child(5) {
          width: 9%;
        }
        .sor-task-master th,
        .sor-task-master td {
          padding: 12px;
          border-bottom: 1px solid #DFE6DF;
          vertical-align: top;
          overflow-wrap: anywhere;
        }
        .sor-task-master th {
          position: sticky;
          top: 0;
          background: #E8F2EB;
        }
        .sor-task-master .st-selected { background: #E8F2EB; }
        .sor-task-master .st-search {
          padding: 20px;
          border-top: 1px solid #B8D3C2;
        }
        .sor-task-master .st-note {
          font-size: 13px;
          color: #52665C;
        }
        @media (max-width: 650px) {
          .sor-task-master .st-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        @media (max-width: 500px) {
          .sor-task-master .st-grid {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <p>SPS MIS / Admin / Watershed / Masters</p>
      <h1>SOR Task Master</h1>

      {sorError && (
        <div role="alert">
          <p>{sorError}</p>
          <button
            type="button"
            className="st-button"
            disabled={busy}
            onClick={() => setReloadSors((value) => value + 1)}
          >
            Retry
          </button>
        </div>
      )}

      <div className="st-field" style={{ maxWidth: '650px' }}>
        <label htmlFor="st-sor">SOR Number *</label>
        <select
          id="st-sor"
          value={sorId}
          disabled={loadingSors || saving || Boolean(sorError)}
          onChange={(event) => {
            const nextId = event.target.value
            setSorId(nextId)
            setRecords([])
            clearForm()
            clearNotice()
            setTaskError('')
            setSearchNumber('')
            setSearchDescription('')
            setLoadingTasks(Boolean(nextId))
          }}
        >
          <option value="">
            {loadingSors ? 'Loading SORs...' : 'Select SOR Number'}
          </option>
          {sors.map((sor) => (
            <option key={sor.id} value={sor.id}>
              {sor.spsCode} — {sor.districtName} — {sor.appliedDate}
            </option>
          ))}
        </select>
      </div>

      {!loadingSors && !sorError && sors.length === 0 && (
        <p>Add an entry through SOR Entry Master first.</p>
      )}

      {selectedSor && (
        <>
          <p>
            <strong>{selectedSor.spsCode}</strong>
            {' | '}District: {selectedSor.districtName}
            {' | '}Applied Date: {selectedSor.appliedDate}
          </p>

          {taskError && (
            <div role="alert" style={{ marginBottom: '20px' }}>
              <p>{taskError}</p>
              <button
                type="button"
                className="st-button"
                disabled={busy}
                onClick={() => setReloadTasks((value) => value + 1)}
              >
                Retry
              </button>
            </div>
          )}

          <div className="st-layout">
            <form className="st-panel" onSubmit={saveTask}>
              <h2 className="st-heading">
                {editingId ? 'Edit Task' : 'Add Task'}
              </h2>

              <div className="st-body">
                <fieldset disabled={busy || Boolean(taskError)}>
                  <div className="st-grid">
                    <div className="st-field">
                      <label htmlFor="st-page">Page Number</label>
                      <input
                        id="st-page"
                        value={form.pageNumber}
                        onChange={(event) =>
                          setForm({ ...form, pageNumber: event.target.value })
                        }
                      />
                    </div>

                    <div className="st-field">
                      <label htmlFor="st-number">Task Number *</label>
                      <input
                        id="st-number"
                        value={form.taskNumber}
                        required
                        onChange={(event) =>
                          setForm({ ...form, taskNumber: event.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="st-field">
                    <label htmlFor="st-description">Description *</label>
                    <textarea
                      id="st-description"
                      value={form.description}
                      required
                      onChange={(event) =>
                        setForm({ ...form, description: event.target.value })
                      }
                    />
                  </div>

                  <div className="st-grid">
                    <div className="st-field">
                      <label htmlFor="st-unit">Unit *</label>
                      <input
                        id="st-unit"
                        list="st-unit-options"
                        value={form.unit}
                        required
                        onChange={(event) =>
                          setForm({ ...form, unit: event.target.value })
                        }
                      />
                      <datalist id="st-unit-options">
                        <option value="CUM" />
                        <option value="SQM" />
                        <option value="RM" />
                        <option value="KM" />
                        <option value="KG" />
                        <option value="MT" />
                        <option value="Number" />
                        <option value="Litre" />
                        <option value="Hectare" />
                        <option value="Hours" />
                      </datalist>
                    </div>

                    <div className="st-field">
                      <label htmlFor="st-rate">Rate</label>
                      <input
                        id="st-rate"
                        type="text"
                        inputMode="decimal"
                        value={form.rate}
                        placeholder="Not entered"
                        onChange={(event) =>
                          setForm({ ...form, rate: event.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="st-field">
                    <label htmlFor="st-remark">Remark</label>
                    <textarea
                      id="st-remark"
                      value={form.remark}
                      onChange={(event) =>
                        setForm({ ...form, remark: event.target.value })
                      }
                    />
                  </div>

                  <p className="st-note">
                    Leave Rate empty if it is not entered yet. Enter 0
                    only when the actual rate is zero.
                  </p>

                  <div className="st-actions">
                    <button type="submit" className="st-button">
                      {saving
                        ? 'Saving...'
                        : editingId
                          ? 'Save Changes'
                          : 'Save Task'}
                    </button>
                    <button
                      type="button"
                      className="st-button st-secondary"
                      onClick={() => {
                        clearForm()
                        clearNotice()
                      }}
                    >
                      {editingId ? 'Cancel Edit' : 'Clear'}
                    </button>
                  </div>
                </fieldset>

                {error && (
                  <p role="alert" className="form-alert">
                    {error}
                  </p>
                )}
                <p role="status" className="form-ok">
                  {message}
                </p>
              </div>
            </form>

            <section className="st-panel" aria-labelledby="st-records-title">
              <h2 id="st-records-title" className="st-heading">
                Saved Tasks
              </h2>

              <div className="st-records">
                {loadingTasks ? (
                  <p className="st-body">Loading Tasks...</p>
                ) : filtered.length === 0 ? (
                  <p className="st-body">
                    {taskError
                      ? 'Tasks could not be loaded.'
                      : records.length === 0
                        ? 'No tasks added to this SOR yet.'
                        : 'No matching tasks.'}
                  </p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Task No.</th>
                        <th scope="col">Description</th>
                        <th scope="col">Unit</th>
                        <th scope="col">Rate</th>
                        <th scope="col">Edit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((record) => (
                        <tr
                          key={record.id}
                          className={
                            editingId === record.id
                              ? 'st-selected'
                              : undefined
                          }
                        >
                          <td>{record.taskNumber}</td>
                          <td style={{ whiteSpace: 'pre-wrap' }}>
                            {record.description}
                          </td>
                          <td>{record.unit}</td>
                          <td>
                            {record.rate === null
                              ? 'Not entered'
                              : record.rate}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="st-button st-secondary"
                              disabled={busy || Boolean(taskError)}
                              onClick={() => editTask(record)}
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="st-search">
                <div className="st-grid">
                  <div className="st-field">
                    <label htmlFor="st-search-number">
                      Search Task Number
                    </label>
                    <input
                      id="st-search-number"
                      type="search"
                      value={searchNumber}
                      onChange={(event) =>
                        setSearchNumber(event.target.value)
                      }
                    />
                  </div>
                  <div className="st-field">
                    <label htmlFor="st-search-description">
                      Search Description
                    </label>
                    <input
                      id="st-search-description"
                      type="search"
                      value={searchDescription}
                      onChange={(event) =>
                        setSearchDescription(event.target.value)
                      }
                    />
                  </div>
                </div>
                <p className="st-note">
                  Showing {filtered.length} of {records.length} tasks.
                </p>
              </div>
            </section>
          </div>
        </>
      )}
    </section>
  )
}