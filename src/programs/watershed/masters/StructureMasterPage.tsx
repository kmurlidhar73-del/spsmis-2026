import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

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
  shortName: string | null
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
  const [shortName, setShortName] = useState('')
  const [remark, setRemark] = useState('')
  const [searchName, setSearchName] = useState('')
  const [searchCategory, setSearchCategory] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const busy = loading || saving || Boolean(loadError)

  const visibleStructures = structures
    .filter((structure) =>
      structure.name
        .toLowerCase()
        .includes(searchName.trim().toLowerCase())
    )
    .filter((structure) => {
      const categoryName =
        categories.find((category) => category.id === structure.categoryId)?.name ?? ''
      return categoryName
        .toLowerCase()
        .includes(searchCategory.trim().toLowerCase())
    })
    .sort((first, second) =>
      first.code.localeCompare(second.code, undefined, {
        numeric: true,
      })
    )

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
    setShortName('')
    setRemark('')
  }

  function clearForm() {
    resetFields()
    setError('')
    setMessage('')
  }

  function editStructure(structure: Structure) {
    if (busy) return

    setEditing(structure)
    setCode(structure.code)
    setCategoryId(structure.categoryId)
    setName(structure.name)
    setShortName(structure.shortName ?? '')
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
      shortName: shortName.trim().toUpperCase(),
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

    if (!/^[A-Z0-9]{2,6}$/.test(values.shortName)) {
      setError('Enter a Short Name of 2 to 6 letters or digits (for example NB).')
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

      setStructures((current) =>
        current.some((item) => item.id === saved.id)
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [...current, saved]
      )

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
    <section className="structure-master">
      <style>{`
        .structure-master {
          color: #173A32;
          font-family: Arial, sans-serif;
          line-height: 1.5;
        }
        .structure-master * {
          box-sizing: border-box;
        }
        .structure-master .sm-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
          gap: 20px;
          align-items: start;
        }
        .structure-master .sm-panel {
          min-width: 0;
          background: #FFFFFF;
          border: 1px solid #B8D3C2;
          border-radius: 12px;
          overflow: hidden;
        }
        .structure-master .sm-panel-heading {
          margin: 0;
          padding: 16px 20px;
          background: #E8F2EB;
          border-bottom: 1px solid #B8D3C2;
          font-size: 20px;
        }
        .structure-master .sm-form-body {
          padding: 20px;
        }
        .structure-master fieldset {
          min-width: 0;
          border: 0;
          padding: 0;
          margin: 0;
        }
        .structure-master .sm-field {
          margin-bottom: 18px;
        }
        .structure-master label {
          display: block;
          margin-bottom: 6px;
          font-weight: bold;
        }
        .structure-master input,
        .structure-master select,
        .structure-master textarea {
          display: block;
          width: 100%;
          padding: 11px 12px;
          background: #FFFFFF;
          color: #173A32;
          border: 1px solid #AAB9B0;
          border-radius: 7px;
          font: inherit;
        }
        .structure-master textarea {
          resize: vertical;
        }
        .structure-master .sm-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }
        .structure-master .sm-button {
          padding: 10px 18px;
          background: #226C50;
          color: #FFFFFF;
          border: 1px solid #226C50;
          border-radius: 7px;
          cursor: pointer;
          font: inherit;
        }
        .structure-master .sm-secondary {
          background: #FFFFFF;
          color: #173A32;
        }
        .structure-master button:disabled {
          cursor: wait;
          opacity: 0.6;
        }
        .structure-master .sm-record-window {
          height: 420px;
          overflow: auto;
        }
        .structure-master table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          text-align: left;
        }
        .structure-master th {
          position: sticky;
          top: 0;
          z-index: 1;
          background: #F0F5F1;
        }
        .structure-master th,
        .structure-master td {
          padding: 11px 16px;
          border-bottom: 1px solid #DFE6DF;
          vertical-align: top;
          overflow-wrap: anywhere;
        }
        .structure-master .sm-selected td {
          background: #E8F2EB;
        }
        .structure-master .sm-record-button {
          display: block;
          width: 100%;
          padding: 0;
          background: transparent;
          color: #173A32;
          border: 0;
          text-align: left;
          cursor: pointer;
          font: inherit;
        }
        .structure-master .sm-record-button:hover {
          text-decoration: underline;
        }
        .structure-master .sm-search {
          padding: 16px 20px;
          border-top: 1px solid #B8D3C2;
          background: #F5F7F4;
        }
        .structure-master .sm-search-controls {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          gap: 12px;
          align-items: end;
        }
        .structure-master .sm-search-field {
          min-width: 0;
        }
        .structure-master .sm-search-field label {
          margin-bottom: 6px;
        }
        @media (max-width: 520px) {
          .structure-master .sm-search-controls {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        .structure-master .sm-note {
          margin: 8px 0 0;
          color: #52665C;
          font-size: 14px;
        }
        .structure-master .sm-empty {
          padding: 20px;
        }
        .structure-master .sm-error {
          color: #A12622;
        }
        .structure-master :is(button, input, select, textarea):focus-visible {
          outline: 3px solid #8BBBA2;
          outline-offset: 2px;
        }
        @media (max-width: 850px) {
          .structure-master .sm-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <p>SPS MIS / Admin / Watershed / Masters</p>
      <h1>Structure Master</h1>

      {loadError && (
        <p role="alert" className="sm-error">{loadError}</p>
      )}

      <div className="sm-layout">
        <form onSubmit={saveStructure} className="sm-panel">
          <h2 className="sm-panel-heading">
            {editing ? 'Edit Structure' : 'Add Structure'}
          </h2>

          <div className="sm-form-body">
            <fieldset disabled={busy}>
              <div className="sm-field">
                <label htmlFor="structure-code">Structure Code *</label>
                <input
                  id="structure-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  inputMode="numeric"
                  pattern="[0-9]+"
                  required
                />
              </div>

              <div className="sm-field">
                <label htmlFor="structure-category">Category *</label>
                <select
                  id="structure-category"
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
                  required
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
              </div>

              <div className="sm-field">
                <label htmlFor="structure-name">Structure Name *</label>
                <input
                  id="structure-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                />
              </div>

              <div className="sm-field">
                <label htmlFor="structure-short-name">Short Name *</label>
                <input
                  id="structure-short-name"
                  value={shortName}
                  onChange={(event) =>
                    setShortName(event.target.value.toUpperCase())
                  }
                  maxLength={6}
                  placeholder="Example: NB"
                  required
                />
                <p className="sm-note">
                  2 to 6 letters or digits. Used in Sanction numbers.
                </p>
              </div>

              <div className="sm-field">
                <label htmlFor="structure-remark">Remark</label>
                <textarea
                  id="structure-remark"
                  value={remark}
                  onChange={(event) => setRemark(event.target.value)}
                  rows={3}
                />
              </div>

              <div className="sm-actions">
                <button type="submit" className="sm-button">
                  {saving ? 'Saving...' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={clearForm}
                  className="sm-button sm-secondary"
                >
                  {editing ? 'Cancel Edit' : 'Clear'}
                </button>
              </div>
            </fieldset>

            {error && (
              <p role="alert" className="sm-error">{error}</p>
            )}
            <p role="status">{message}</p>
          </div>
        </form>

        <section
          className="sm-panel"
          aria-labelledby="structure-records-heading"
        >
          <h2 id="structure-records-heading" className="sm-panel-heading">
            Saved Structures
          </h2>

          <div
            className="sm-record-window"
            role="region"
            aria-label="Saved Structure records"
            tabIndex={0}
          >
            {loading ? (
              <p className="sm-empty">Loading Structures...</p>
            ) : loadError ? (
              <p className="sm-empty">
                Check the backend and refresh the page.
              </p>
            ) : visibleStructures.length === 0 ? (
              <p className="sm-empty">
                {structures.length === 0
                  ? 'No Structures added yet.'
                  : 'No Structures match your search.'}
              </p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Code</th>
                    <th scope="col">Structure Name</th>
                    <th scope="col">Short Name</th>
                    <th scope="col">Category</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleStructures.map((structure) => (
                    <tr
                      key={structure.id}
                      className={
                        editing?.id === structure.id ? 'sm-selected' : ''
                      }
                    >
                      <td>{structure.code}</td>
                      <td>
                        <button
                          type="button"
                          className="sm-record-button"
                          disabled={busy}
                          onClick={() => editStructure(structure)}
                          aria-label={`Edit ${structure.name}, Code ${structure.code}`}
                          aria-pressed={editing?.id === structure.id}
                        >
                          {structure.name}
                        </button>
                      </td>
                      <td>{structure.shortName ?? '—'}</td>
                      <td>
                        {categories.find(
                          (category) => category.id === structure.categoryId
                        )?.name ?? 'Category not found'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="sm-search">
            <div className="sm-search-controls">
              <div className="sm-search-field">
                <label htmlFor="structure-search">Search Structure Name</label>
                <input
                  id="structure-search"
                  type="search"
                  value={searchName}
                  onChange={(event) => setSearchName(event.target.value)}
                  placeholder="Type a Structure Name..."
                  disabled={loading || Boolean(loadError)}
                />
              </div>

              <div className="sm-search-field">
                <label htmlFor="structure-category-search">Search Category</label>
                <input
                  id="structure-category-search"
                  type="search"
                  value={searchCategory}
                  onChange={(event) => setSearchCategory(event.target.value)}
                  placeholder="Type a Category Name..."
                  disabled={loading || Boolean(loadError)}
                />
              </div>
            </div>

            <p className="sm-note" role="status">
              Showing {visibleStructures.length} of {structures.length} records.
            </p>
            <p className="sm-note">
              Click a Structure Name to edit its details.
            </p>
          </div>
        </section>
      </div>
    </section>
  )
}