import { useState } from 'react'

export default function LoginPage() {
  const [message, setMessage] = useState('')

  return (
    <div style={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      background: '#F5F7F4',
      padding: '24px',
      boxSizing: 'border-box',
      fontFamily: 'Arial, sans-serif',
      color: '#173A32',
    }}>
      <main style={{
        width: '100%',
        maxWidth: '400px',
        background: '#FFFFFF',
        padding: '32px',
        border: '1px solid #DFE6DF',
        borderRadius: '16px',
        boxSizing: 'border-box',
      }}>
        <h1 style={{ margin: '0 0 8px' }}>SPS MIS</h1>
        <p style={{ color: '#52665C', marginBottom: '32px' }}>
          Integrated Management Information System
        </p>

        <h2>Sign in</h2>
        <p>Enter your details and select your location.</p>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            setMessage(
              'The login screen is ready. Account verification will be connected next.'
            )
          }}
          style={{ display: 'grid', gap: '18px' }}
        >
          <label>
            Username
            <input
              name="username"
              type="text"
              autoComplete="username"
              required
              style={fieldStyle}
            />
          </label>

          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              style={fieldStyle}
            />
          </label>

          <label>
            Location / Cluster
            <select
              name="location"
              defaultValue=""
              required
              style={fieldStyle}
            >
              <option value="" disabled>Select a location</option>
              <option value="demo">Sample Cluster — Demo only</option>
            </select>
          </label>

          <button
            type="submit"
            style={{
              background: '#226C50',
              color: '#FFFFFF',
              border: 0,
              borderRadius: '8px',
              padding: '14px',
              fontSize: '16px',
              cursor: 'pointer',
            }}
          >
            Sign in
          </button>

          <p role="status" style={{ margin: 0, lineHeight: 1.5 }}>
            {message}
          </p>
        </form>

        <p style={{ color: '#52665C', fontSize: '12px', marginTop: '24px' }}>
          Preview only. Use sample details while testing.
        </p>
      </main>
    </div>
  )
}

const fieldStyle = {
  display: 'block',
  width: '100%',
  marginTop: '8px',
  padding: '12px',
  border: '1px solid #AAB9B0',
  borderRadius: '8px',
  fontSize: '16px',
  background: '#FFFFFF',
  color: '#173A32',
  boxSizing: 'border-box' as const,
  color: '#173A32',
  boxSizing: 'border-box' as const,
}