import { useEffect, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'

type Category = {
  id: string
  spsCode: string
  name: string
}

type Structure = {
  id: string
  code: string
  categoryId: string
  name: string
  remark: string
}

const apiUrl = '/api/watershed/structures'

export default function StructureMasterPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [structures, setStructures] = useState<Structure[]>([])
  const [editing, setEditing] = useState<Structure | null>(null)

  const [code, setCode] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [name, setName] = useState('')
  const [remark, setRemark] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const busy = loading || saving || Boolean(loadError)

  useEffect(() => {
    const controller = new AbortController()

    async function loadRecords() {
      try {
        const [categoryResponse, structureResponse] = await Promise.all([
          fetch('/api/watershed/structure-categories', {
            signal: controller.signal,
          }),
          fetch(apiUrl, {
            signal: controller.signal,
          }),
        ])

        if (!categoryResponse.ok || !structureResponse.ok) {
          throw new Error(
            'Unable to load Structure Master. Check the backend and refresh.'
          )
        }

        const categoryData: Category[] = await categoryResponse.json()
        const structureData: Structure[] = await structureResponse.json()

        if (!controller.signal.aborted) {
          setCategories(categoryData)
          setStructures(structureData)
        }
      } catch (error) {
        if (controller.signal.aborted) return

        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to load Structure Master.'
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadRecords()

    return () => controller.abort()
  }, [])

  function resetFields() {
    setEditing(null)
    setCode('')
    setCategoryId('')
    setName('')
    setRemark('')
  }

  function clearForm() {
    resetFields()
    setError('')
    setMessage('')
  }

  function editStructure(structure: Structure) {
    setEditing(structure)
    setCode(structure.code)
    setCategoryId(structure.categoryId)
    setName(structure.name)
    setRemark(structure.remark)
    setError('')
    setMessage('')
  }

  async function saveStructure(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (busy) return

    const values = {
      code: code.trim(),
      categoryId,
      name: name.trim(),
      remark: remark.trim(),
    }

    setError('')
    setMessage('')

    if (!/^\d+$/.test(values.code)) {
      setError('Enter a digits-only Structure Code.')
      return
    }

    if (
      !values.name ||
      !categories.some((category) => category.id === values.categoryId)
    ) {
      setError('Select a Category and enter Structure Name.')
      return
    }

    setSaving(true)

    try {
      const response = await fetch(
        editing ? `${apiUrl}/${editing.id}` : apiUrl,
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(values),
        }
      )

      if (!response.ok) {
        const failure = await response.json().catch(() => null)

        throw new Error(
          typeof failure?.message === 'string'
            ? failure.message
            : 'Unable to save the Structure.'
        )
      }

      const saved: Structure = await response.json()

      setStructures((current) => {
        const updated = current.some((item) => item.id === saved.id)
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [...current, saved]

        return updated.sort((first, second) =>
          first.code.localeCompare(second.code, undefined, {
            numeric: true,
          })
        )
      })

      resetFields()
      setMessage('Structure saved successfully.')
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to save the Structure.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section style={pageStyle}>
      <p>SPS MIS / Admin / Watershed / Masters</p>
      <h1>Structure Master</h1>
      <p>Maintain Structure Codes, categories, names and remarks.</p>

      {loadError && (
        <p role="alert" style={{ color: '#A12622' }}>
          {loadError}
        </p>
      )}

      <form onSubmit={saveStructure} style={panelStyle}>
        <h2 style={{ marginTop: 0 }}>
          {editing ? 'Edit Structure' : 'Add Structure'}
        </h2>

        <fieldset
          disabled={busy}
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
          <label htmlFor="structure-code">Structure Code *</label>
          <input
            id="structure-code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            pattern="[0-9]+"
            required
            style={fieldStyle}
          />

          <label htmlFor="structure-category" style={labelStyle}>
            Category *
          </label>
          <select
            id="structure-category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            required
            style={fieldStyle}
          >
            <option value="">
              {loading ? 'Loading Categories...' : 'Select a Category'}
            </option>

            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>

          <label htmlFor="structure-name" style={labelStyle}>
            Structure Name *
          </label>
          <input
            id="structure-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            style={fieldStyle}
          />

          <label htmlFor="structure-remark" style={labelStyle}>
            Remark
          </label>
          <textarea
            id="structure-remark"
            value={remark}
            onChange={(event) => setRemark(event.target.value)}
            rows={3}
            style={{ ...fieldStyle, resize: 'vertical' }}
          />

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              marginTop: '24px',
            }}
          >
            <button type="submit" style={buttonStyle}>
              {saving ? 'Saving...' : 'Save'}
            </button>

            <button
              type="button"
              onClick={clearForm}
              style={secondaryButtonStyle}
            >
              {editing ? 'Cancel Edit' : 'Clear'}
            </button>
          </div>
        </fieldset>
      </form>

      {error && (
        <p role="alert" style={{ color: '#A12622' }}>
          {error}
        </p>
      )}

      <p role="status">{message}</p>

      <section style={panelStyle} aria-labelledby="structure-list-heading">
        <h2 id="structure-list-heading" style={{ marginTop: 0 }}>
          Saved Structures ({structures.length})
        </h2>

        {loading ? (
          <p>Loading Structures...</p>
        ) : loadError ? (
          <p>Refresh the page after checking the backend.</p>
        ) : structures.length === 0 ? (
          <p>No Structures added yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
              }}
            >
              <thead>
                <tr>
                  <th scope="col" style={cellStyle}>Code</th>
                  <th scope="col" style={cellStyle}>Category</th>
                  <th scope="col" style={cellStyle}>Structure Name</th>
                  <th scope="col" style={cellStyle}>Remark</th>
                  <th scope="col" style={cellStyle}>Action</th>
                </tr>
              </thead>

              <tbody>
                {structures.map((structure) => (
                  <tr key={structure.id}>
                    <td style={cellStyle}>{structure.code}</td>
                    <td style={cellStyle}>
                      {categories.find(
                        (category) => category.id === structure.categoryId
                      )?.name ?? 'Category unavailable'}
                    </td>
                    <td style={cellStyle}>{structure.name}</td>
                    <td style={cellStyle}>{structure.remark}</td>
                    <td style={cellStyle}>
                      <button
                        type="button"
                        onClick={() => editStructure(structure)}
                        disabled={busy}
                        style={secondaryButtonStyle}
                        aria-label={`Edit ${structure.name}`}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  )
}

const pageStyle: CSSProperties = {
  padding: '24px',
  background: '#F5F7F4',
  color: '#173A32',
  fontFamily: 'Arial, sans-serif',
  lineHeight: 1.5,
}

const panelStyle: CSSProperties = {
  padding: '24px',
  marginTop: '24px',
  background: '#FFFFFF',
  border: '1px solid #DFE6DF',
  borderRadius: '12px',
}

const labelStyle: CSSProperties = {
  display: 'block',
  marginTop: '20px',
}

const fieldStyle: CSSProperties = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  marginTop: '8px',
  padding: '12px',
  border: '1px solid #AAB9B0',
  borderRadius: '8px',
  background: '#FFFFFF',
  color: '#173A32',
  fontFamily: 'inherit',
  fontSize: '16px',
}

const buttonStyle: CSSProperties = {
  padding: '10px 18px',
  border: '1px solid #226C50',
  borderRadius: '8px',
  background: '#226C50',
  color: '#FFFFFF',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '15px',
}

const secondaryButtonStyle: CSSProperties = {
  ...buttonStyle,
  background: '#FFFFFF',
  color: '#173A32',
}

const cellStyle: CSSProperties = {
  padding: '12px',
  borderBottom: '1px solid #DFE6DF',
}