import { useState } from 'react'

type StateRecord = {
  code: string
  name: string
  censusCode: string
}

export default function StateMasterPage() {
  const [records, setRecords] = useState<StateRecord[]>([])
  const [name, setName] = useState('')
  const [censusCode, setCensusCode] = useState('')
  const [editingCode, setEditingCode] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  function clearForm() {
    setName('')
    setCensusCode('')
    setEditingCode(null)
  }

  function saveRecord() {
    const cleanName = name.trim()
    const cleanCensusCode = censusCode.trim()

    if (!cleanName || !cleanCensusCode) {
      setMessage('Enter both State Name and Census Code.')
      return
    }

    if (!/^\d+$/.test(cleanCensusCode)) {
      setMessage('Census Code must contain digits only.')
      return
    }

    const duplicate = records.some(
      (record) =>
        record.code !== editingCode &&
        (
          record.name.toLowerCase() === cleanName.toLowerCase() ||
          record.censusCode === cleanCensusCode
        )
    )

    if (duplicate) {
      setMessage('This State Name or Census Code already exists.')
      return
    }

    if (editingCode) {
      setRecords(records.map((record) =>
        record.code === editingCode
          ? { ...record, name: cleanName, censusCode: cleanCensusCode }
          : record
      ))
      setMessage('State updated in this preview.')
    } else {
      const code = `ST-${String(records.length + 1).padStart(3, '0')}`

      setRecords([
        ...records,
        { code, name: cleanName, censusCode: cleanCensusCode },
      ])

      setMessage('State added to this preview.')
    }

    clearForm()
  }

  return (
    <main style={{
      minHeight: '100vh',
      padding: '32px 20px',
      background: '#F5F7F4',
      color: '#173A32',
      fontFamily: 'Arial, sans-serif',
    }}>
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        <p>SPS MIS / Administration / Shared Masters</p>
        <h1>State Master</h1>

        <p style={{ lineHeight: 1.6 }}>
          Preview only: records clear when you refresh.
          The ST code format is provisional.
        </p>

        <section style={panelStyle}>
          <h2 style={{ marginTop: 0 }}>
            {editingCode ? 'Edit state' : 'Add state'}
          </h2>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              saveRecord()
            }}
            style={{ display: 'grid', gap: '18px' }}
          >
            <label>
              Auto-generated Code
              <input
                value={editingCode ?? 'Generated when saved'}
                readOnly
                style={fieldStyle}
              />
            </label>

            <label>
              State Name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                style={fieldStyle}
              />
            </label>

            <label>
              Census Code
              <input
                value={censusCode}
                onChange={(event) => setCensusCode(event.target.value)}
                inputMode="numeric"
                required
                style={fieldStyle}
              />
            </label>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button type="submit" style={buttonStyle}>
                {editingCode ? 'Save changes' : 'Save'}
              </button>

              <button
                type="button"
                style={buttonStyle}
                onClick={() => {
                  clearForm()
                  setMessage('')
                }}
              >
                {editingCode ? 'Cancel edit' : 'Clear'}
              </button>
            </div>

            <p role="status" style={{ margin: 0 }}>
              {message}
            </p>
          </form>
        </section>

        <section style={{ ...panelStyle, marginTop: '24px' }}>
          <h2 style={{ marginTop: 0 }}>States ({records.length})</h2>

          {records.length === 0 ? (
            <p>No states added yet.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
              }}>
                <thead>
                  <tr>
                    <th style={cellStyle}>Code</th>
                    <th style={cellStyle}>State Name</th>
                    <th style={cellStyle}>Census Code</th>
                    <th style={cellStyle}>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {records.map((record) => (
                    <tr key={record.code}>
                      <td style={cellStyle}>{record.code}</td>
                      <td style={cellStyle}>{record.name}</td>
                      <td style={cellStyle}>{record.censusCode}</td>
                      <td style={cellStyle}>
                        <button
                          type="button"
                          style={buttonStyle}
                          onClick={() => {
                            setEditingCode(record.code)
                            setName(record.name)
                            setCensusCode(record.censusCode)
                            setMessage('')
                          }}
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

const panelStyle = {
  background: '#FFFFFF',
  padding: '24px',
  border: '1px solid #DFE6DF',
  borderRadius: '12px',
}

const fieldStyle = {
  display: 'block',
  width: '100%',
  padding: '12px',
  marginTop: '8px',
  border: '1px solid #AAB9B0',
  borderRadius: '8px',
  background: '#FFFFFF',
  color: '#173A32',
}

const buttonStyle = {
  padding: '10px 16px',
  background: '#226C50',
  color: '#FFFFFF',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
}

const cellStyle = {
  padding: '12px',
  borderBottom: '1px solid #DFE6DF',
}