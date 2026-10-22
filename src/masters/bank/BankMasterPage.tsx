import { useEffect, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'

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
  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.message || 'Unable to complete the request.')
  }

  return data
}

export default function BankMasterPage() {
  const [banks, setBanks] = useState<Bank[]>([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState('')
  const [editingCode, setEditingCode] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadBanks() {
      try {
        const response = await fetch('/api/banks', {
          signal: controller.signal,
        })

        const data: Bank[] = await readResponse(response)

        if (!controller.signal.aborted) {
          setBanks(data)
        }
      } catch (error) {
        if (controller.signal.aborted) return

        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to load banks.'
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadBanks()

    return () => controller.abort()
  }, [])

  function resetForm() {
    setForm(emptyForm)
    setEditingId('')
    setEditingCode('')
  }

  function editBank(bank: Bank) {
    setEditingId(bank.id)
    setEditingCode(bank.bankCode)
    setForm({
      name: bank.name,
      ifscCode: bank.ifscCode,
      branchName: bank.branchName,
      remark: bank.remark,
    })
    setError('')
    setMessage('')
  }

  async function saveBank(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        editingId
          ? `/api/banks/${encodeURIComponent(editingId)}`
          : '/api/banks',
        {
          method: editingId ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        }
      )

      const saved: Bank = await readResponse(response)

      setBanks((current) =>
        [
          ...current.filter((bank) => bank.id !== saved.id),
          saved,
        ].sort(
          (a, b) =>
            a.name.localeCompare(b.name) ||
            a.branchName.localeCompare(b.branchName)
        )
      )

      resetForm()
      setMessage(`Bank saved successfully. Bank ID: ${saved.bankCode}`)
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Unable to save bank.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#F5F7F4',
        color: '#173A32',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <header
        style={{
          padding: '24px',
          background: '#173A32',
          color: '#FFFFFF',
        }}
      >
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          <h1 style={{ margin: 0 }}>SPS MIS</h1>
          <p>Integrated Management Information System</p>
        </div>
      </header>

      <div
        style={{
          maxWidth: '1100px',
          margin: '0 auto',
          padding: '32px 24px',
        }}
      >
        <p>Administration / Shared masters / Bank Master</p>
        <h2>Bank Master</h2>
        <p>Maintain bank and branch records shared across SPS Locations.</p>

        {loading && <p role="status">Loading banks...</p>}

        {loadError && (
          <p role="alert" style={{ color: '#A12222' }}>
            {loadError} Check the backend and refresh this page.
          </p>
        )}

        {error && (
          <p role="alert" style={{ color: '#A12222' }}>
            {error}
          </p>
        )}

        {message && <p role="status">{message}</p>}

        <form onSubmit={saveBank} style={panelStyle}>
          <fieldset
            disabled={loading || saving || Boolean(loadError)}
            style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}
          >
            <div style={gridStyle}>
              <label>
                Bank ID
                <input
                  readOnly
                  value={editingCode || 'Generated automatically on save'}
                  style={fieldStyle}
                />
              </label>

              <label>
                Bank Name *
                <input
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  style={fieldStyle}
                />
              </label>

              <label>
                IFSC Code *
                <input
                  required
                  maxLength={11}
                  pattern="[A-Z]{4}0[A-Z0-9]{6}"
                  title="11 characters: four letters, zero, then six letters or digits."
                  value={form.ifscCode}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      ifscCode: event.target.value.toUpperCase(),
                    })
                  }
                  style={fieldStyle}
                />
              </label>

              <label>
                Branch Name *
                <input
                  required
                  value={form.branchName}
                  onChange={(event) =>
                    setForm({ ...form, branchName: event.target.value })
                  }
                  style={fieldStyle}
                />
              </label>
            </div>

            <label style={{ display: 'block', marginTop: '20px' }}>
              Remark
              <textarea
                rows={3}
                value={form.remark}
                onChange={(event) =>
                  setForm({ ...form, remark: event.target.value })
                }
                style={fieldStyle}
              />
            </label>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '12px',
                marginTop: '20px',
              }}
            >
              <button type="submit" style={buttonStyle}>
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Save Changes'
                    : 'Save Bank'}
              </button>

              <button
                type="button"
                onClick={() => {
                  resetForm()
                  setError('')
                  setMessage('')
                }}
                style={buttonStyle}
              >
                {editingId ? 'Cancel Edit' : 'Clear'}
              </button>
            </div>
          </fieldset>
        </form>

        <h2 style={{ marginTop: '32px' }}>Saved Banks</h2>

        {!loading && !loadError && banks.length === 0 && (
          <p>No banks have been added yet.</p>
        )}

        {banks.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                background: '#FFFFFF',
              }}
            >
              <thead>
                <tr>
                  <th style={cellStyle}>Bank ID</th>
                  <th style={cellStyle}>Bank Name</th>
                  <th style={cellStyle}>IFSC Code</th>
                  <th style={cellStyle}>Branch Name</th>
                  <th style={cellStyle}>Remark</th>
                  <th style={cellStyle}>Action</th>
                </tr>
              </thead>

              <tbody>
                {banks.map((bank) => (
                  <tr key={bank.id}>
                    <td style={cellStyle}>{bank.bankCode}</td>
                    <td style={cellStyle}>{bank.name}</td>
                    <td style={cellStyle}>{bank.ifscCode}</td>
                    <td style={cellStyle}>{bank.branchName}</td>
                    <td style={cellStyle}>{bank.remark}</td>
                    <td style={cellStyle}>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => editBank(bank)}
                        style={buttonStyle}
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
      </div>
    </main>
  )
}

const panelStyle: CSSProperties = {
  padding: '24px',
  background: '#FFFFFF',
  border: '1px solid #DFE6DF',
  borderRadius: '12px',
}

const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: '20px',
}

const fieldStyle: CSSProperties = {
  display: 'block',
  width: '100%',
  marginTop: '8px',
  padding: '12px',
  border: '1px solid #AAB9B0',
  borderRadius: '8px',
  fontSize: '16px',
  background: '#FFFFFF',
  color: '#173A32',
  boxSizing: 'border-box',
}

const buttonStyle: CSSProperties = {
  padding: '10px 16px',
  background: '#226C50',
  color: '#FFFFFF',
  border: 0,
  borderRadius: '8px',
  cursor: 'pointer',
}

const cellStyle: CSSProperties = {
  padding: '12px',
  borderBottom: '1px solid #DFE6DF',
  textAlign: 'left',
}