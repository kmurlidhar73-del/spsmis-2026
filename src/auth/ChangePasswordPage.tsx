import { useState } from 'react'
import { authStyles, postJson } from './authApi'

// A person changes his OWN password. Shown by force after an admin has
// created the login or reset the password.
export default function ChangePasswordPage({
  forced,
  onDone,
  onCancel,
}: {
  forced: boolean
  onDone: () => void
  onCancel: () => void
}) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function save() {
    if (busy) return

    if (next.length < 8) {
      setMessage('The new password must have at least 8 characters.')
      return
    }

    if (next !== again) {
      setMessage('The two new passwords are not the same.')
      return
    }

    setBusy(true)
    setMessage('')

    try {
      await postJson('/api/auth/change-password', {
        currentPassword: current,
        newPassword: next,
      })
      onDone()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Change failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={authStyles.page}>
      <main style={authStyles.card}>
        <h1 style={{ margin: '0 0 8px' }}>Change password</h1>

        {forced && (
          <p style={{ color: '#8A4B00' }}>
            Your password was set by an admin. Please choose your own
            password before you continue.
          </p>
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
          style={{ display: 'grid', gap: '18px' }}
        >
          <label>
            Current password
            <input
              type="password"
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
              autoComplete="current-password"
              style={authStyles.field}
            />
          </label>

          <label>
            New password (at least 8 characters)
            <input
              type="password"
              value={next}
              onChange={(event) => setNext(event.target.value)}
              autoComplete="new-password"
              style={authStyles.field}
            />
          </label>

          <label>
            Type the new password again
            <input
              type="password"
              value={again}
              onChange={(event) => setAgain(event.target.value)}
              autoComplete="new-password"
              style={authStyles.field}
            />
          </label>

          <button type="submit" disabled={busy} style={authStyles.button}>
            {busy ? 'Please wait...' : 'Save new password'}
          </button>

          <p role="alert" style={{ margin: 0, color: '#9B1C1C' }}>
            {message}
          </p>
        </form>

        {!forced && (
          <button
            type="button"
            style={authStyles.linkButton}
            onClick={onCancel}
          >
            Cancel
          </button>
        )}
      </main>
    </div>
  )
}
