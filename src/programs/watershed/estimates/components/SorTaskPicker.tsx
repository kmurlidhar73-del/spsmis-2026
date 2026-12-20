import { useEffect, useState } from 'react'
import { SelectField, TextField, errorStyle } from './InputFields'

// =====================================================================
// A transportation task chosen from the tasks of the estimate's SOR.
//
// Shared by every structure that has a transportation task. It shows a
// "type to filter" box and a drop-down; put it inside a grid of boxes.
// The estimate saves only the id of the chosen task (a real link to
// watershed_sor_tasks); the task's description, unit and rate stay in the
// SOR Master. When the SOR changes, the structure's Basic Information
// empties the task (see `resetWhenSorChanges` in BasicInformation.tsx).
// =====================================================================

type SorTask = {
  id: string
  taskNumber: string
  description: string
  unit: string
  rate: string | null
}

type Props = {
  idPrefix: string
  label: string
  sorId: string
  value: string
  onChange: (taskId: string) => void
}

export default function SorTaskPicker({
  idPrefix,
  label,
  sorId,
  value,
  onChange,
}: Props) {
  const [taskList, setTaskList] = useState<{
    sorId: string
    rows: SorTask[]
  }>({ sorId: '', rows: [] })
  const [filter, setFilter] = useState('')
  const [error, setError] = useState('')

  // Load the tasks of the chosen SOR.
  useEffect(() => {
    if (!sorId) return

    const controller = new AbortController()

    fetch(`/api/watershed/sor-entries/${encodeURIComponent(sorId)}/tasks`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json().catch(() => null)

        if (!response.ok || body === null) {
          throw new Error(body?.message || 'Unable to load SOR tasks.')
        }

        return body as SorTask[]
      })
      .then((rows) => {
        if (!controller.signal.aborted) {
          setTaskList({ sorId, rows })
          setError('')
        }
      })
      .catch((taskError) => {
        if (controller.signal.aborted) return

        setError(
          taskError instanceof Error
            ? taskError.message
            : 'Unable to load SOR tasks.'
        )
      })

    return () => controller.abort()
  }, [sorId])

  const tasks = taskList.sorId === sorId ? taskList.rows : []
  const filterText = filter.trim().toLowerCase()
  const visibleTasks = tasks.filter(
    (task) =>
      task.id === value ||
      filterText === '' ||
      `${task.taskNumber} ${task.description}`
        .toLowerCase()
        .includes(filterText)
  )

  return (
    <>
      <TextField
        id={`${idPrefix}-task-filter`}
        label="Find transportation task (type to filter)"
        value={filter}
        onChange={setFilter}
        disabled={!sorId}
      />
      <SelectField
        id={`${idPrefix}-task`}
        label={label}
        value={value}
        onChange={onChange}
        placeholder={sorId ? 'Select task' : 'Select SOR first'}
        disabled={!sorId}
        options={visibleTasks.map((task) => ({
          value: task.id,
          label: `${task.taskNumber} — ${task.description.slice(0, 80)}${
            task.description.length > 80 ? '…' : ''
          } (${task.unit})${task.rate === null ? ' — rate not filled' : ''}`,
        }))}
        hint={
          sorId && tasks.length === 0 && !error
            ? 'This SOR has no tasks yet. Add them in SOR Task Master.'
            : undefined
        }
      />
      {error && (
        <p role="alert" style={{ ...errorStyle, gridColumn: '1 / -1' }}>
          {error}
        </p>
      )}
    </>
  )
}
