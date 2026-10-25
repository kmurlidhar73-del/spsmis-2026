import { useEffect, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'

type Category = {
  id: string
  spsCode: string
  name: string
}

const apiUrl = '/api/watershed/structure-categories'

export default function StructureCategoryMasterPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [editing, setEditing] = useState<Category | null>(null)
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadCategories() {
      try {
        const response = await fetch(apiUrl, {
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error('Unable to load categories. Check the backend.')
        }

        const data: Category[] = await response.json()

        if (!controller.signal.aborted) {
          setCategories(data)
        }
      } catch (error) {
        if (controller.signal.aborted) return

        setError(
          error instanceof Error
            ? error.message
            : 'Unable to load categories.'
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadCategories()

    return () => controller.abort()
  }, [])

  function clearForm() {
    setEditing(null)
    setName('')
    setError('')
    setMessage('')
  }

  function editCategory(category: Category) {
    setEditing(category)
    setName(category.name)
    setError('')
    setMessage('')
  }

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (saving || loading) return

    const trimmedName = name.trim()

    if (!trimmedName) {
      setError('Enter Category Name.')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        editing ? `${apiUrl}/${editing.id}` : apiUrl,
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: trimmedName }),
        }
      )

      if (!response.ok) {
        const failure = await response.json().catch(() => null)

        throw new Error(
          typeof failure?.message === 'string'
            ? failure.message
            : 'Unable to save the category.'
        )
      }

      const saved: Category = await response.json()

      setCategories((current) =>
        current.some((category) => category.id === saved.id)
          ? current.map((category) =>
              category.id === saved.id ? saved : category
            )
          : [...current, saved]
      )

      setEditing(null)
      setName('')
      setMessage('Category saved successfully.')
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to save the category.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main style={pageStyle}>
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        <p>SPS MIS / Admin / Watershed / Masters</p>
        <h1>Structure Category Master</h1>
        <p>Maintain categories used by Watershed structures.</p>

        <form onSubmit={saveCategory} style={panelStyle}>
          <h2 style={{ marginTop: 0 }}>
            {editing ? 'Edit Category' : 'Add Category'}
          </h2>

          <label htmlFor="category-code">SPS Code</label>
          <input
            id="category-code"
            value={editing?.spsCode ?? ''}
            placeholder="Automatically generated when saved"
            readOnly
            style={fieldStyle}
          />

          <label
            htmlFor="category-name"
            style={{ display: 'block', marginTop: '20px' }}
          >
            Category Name *
          </label>
          <input
            id="category-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            disabled={loading || saving}
            style={fieldStyle}
          />

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              marginTop: '24px',
            }}
          >
            <button
              type="submit"
              disabled={loading || saving}
              style={buttonStyle}
            >
              {saving ? 'Saving...' : 'Save'}
            </button>

            <button
              type="button"
              onClick={clearForm}
              disabled={saving}
              style={secondaryButtonStyle}
            >
              {editing ? 'Cancel Edit' : 'Clear'}
            </button>
          </div>
        </form>

        {error && (
          <p role="alert" style={{ color: '#A12622' }}>
            {error}
          </p>
        )}

        <p role="status">{message}</p>

        <section style={panelStyle} aria-labelledby="category-list-heading">
          <h2 id="category-list-heading" style={{ marginTop: 0 }}>
            Saved Categories
          </h2>

          {loading ? (
            <p>Loading categories...</p>
          ) : categories.length === 0 ? (
            <p>No categories loaded.</p>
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
                    <th scope="col" style={cellStyle}>SPS Code</th>
                    <th scope="col" style={cellStyle}>Category Name</th>
                    <th scope="col" style={cellStyle}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((category) => (
                    <tr key={category.id}>
                      <td style={cellStyle}>{category.spsCode}</td>
                      <td style={cellStyle}>{category.name}</td>
                      <td style={cellStyle}>
                        <button
                          type="button"
                          onClick={() => editCategory(category)}
                          disabled={saving}
                          style={secondaryButtonStyle}
                          aria-label={`Edit ${category.name}`}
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
      </div>
    </main>
  )
}

const pageStyle: CSSProperties = {
  minHeight: '100vh',
  padding: '32px 24px',
  boxSizing: 'border-box',
  background: '#F5F7F4',
  color: '#173A32',
  fontFamily: 'Arial, sans-serif',
  lineHeight: 1.5,
}

const panelStyle: CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid #DFE6DF',
  borderRadius: '12px',
  padding: '24px',
  marginTop: '24px',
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