import { useEffect, useState } from 'react'
import {
  authStyles,
  postJson,
  readJson,
  type AuthStatus,
  type Me,
} from './authApi'

type StaffChoice = {
  id: string
  staffName: string
  email: string
  designation: string
}

// One-time page that creates the first Super Admin. It works only while
// no Super Admin exists, and locks itself afterwards.
export default function SetupPage({
  status,
  onDone,
  onBack,
}: {
  status: AuthStatus
  onDone: (me: Me) => void
  onBack: () => void
}) {
  const [staff, setStaff] = useState<StaffChoice[]>([])
  const [staffId, setStaffId] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [setupKey, setSetupKey] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetch('/api/auth/setup-staff')
      .then((response) => readJson<StaffChoice[]>(response))
      .then(setStaff)
      .catch((error) =>
        setMessage(error instanceof Error ? error.message : 'Load failed.')
      )
  }, [])

  async function create() {
    if (busy) return

    if (!staffId) {
      setMessage('Select your Staff record.')
      return
    }

    if (password.length < 8) {
      setMessage('The password must have at least 8 characters.')
      return
    }

    if (password !== again) {
      setMessage('The two passwords are not the same.')
      return
    }

    setBusy(true)
    setMessage('')

    try {
      const me = await postJson<Me>('/api/auth/setup', {
        staffId,
        password,
        setupKey,
      })
      onDone(me)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Setup failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={authStyles.page}>
      <main style={authStyles.card}>
        <h1 style={{ margin: '0 0 8px' }}>First-time setup</h1>
        <p style={{ color: '#52665C' }}>
          Create the first Super Admin. This page works only once and then
          locks itself. Your Email comes from your Staff record (add it in
          Staff Master first).
        </p>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            void create()
          }}
          style={{ display: 'grid', gap: '18px' }}
        >
          <label>
            Your Staff record
            <select
              value={staffId}
              onChange={(event) => setStaffId(event.target.value)}
              style={authStyles.field}
            >
              <option value="">Select...</option>
              {staff.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.staffName} - {item.email}
                </option>
              ))}
            </select>
          </label>

          {status.setupKeyRequired && (
            <label>
              Setup key (from server/.env)
              <input
                type="password"
                value={setupKey}
                onChange={(event) => setSetupKey(event.target.value)}
                autoComplete="off"
                style={authStyles.field}
              />
            </label>
          )}

          <label>
            Choose your password (at least 8 characters)
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              style={authStyles.field}
            />
          </label>

          <label>
            Type the password again
            <input
              type="password"
              value={again}
              onChange={(event) => setAgain(event.target.value)}
              autoComplete="new-password"
              style={authStyles.field}
            />
          </label>

          <button type="submit" disabled={busy} style={authStyles.button}>
            {busy ? 'Please wait...' : 'Create Super Admin'}
          </button>

          <p role="alert" style={{ margin: 0, color: '#9B1C1C' }}>
            {message}
          </p>
        </form>

        <button type="button" style={authStyles.linkButton} onClick={onBack}>
          Back to sign in
        </button>
      </main>
    </div>
  )
}
