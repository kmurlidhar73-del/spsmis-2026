import { useEffect, useState } from 'react'
import {
  authStyles,
  postJson,
  readJson,
  type AuthStatus,
  type DevUser,
  type Me,
} from './authApi'

// The plain sign-in screen. User ID = the person's email.
export default function SignInPage({
  status,
  notice,
  onSignedIn,
  onOpenSetup,
}: {
  status: AuthStatus
  notice: string
  onSignedIn: (me: Me) => void
  onOpenSetup: () => void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [devUsers, setDevUsers] = useState<DevUser[]>([])

  useEffect(() => {
    if (!status.devQuickLogin) return

    fetch('/api/auth/dev/users')
      .then((response) => readJson<DevUser[]>(response))
      .then(setDevUsers)
      .catch(() => setDevUsers([]))
  }, [status.devQuickLogin])

  async function signIn() {
    if (busy) return

    setBusy(true)
    setMessage('')

    try {
      const me = await postJson<Me>('/api/auth/login', { email, password })
      onSignedIn(me)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Sign in failed.')
      setPassword('')
    } finally {
      setBusy(false)
    }
  }

  async function quickSignIn(userId: string) {
    if (busy) return

    setBusy(true)
    setMessage('')

    try {
      const me = await postJson<Me>('/api/auth/dev/login', { userId })
      onSignedIn(me)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Sign in failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={authStyles.page}>
      <main style={authStyles.card}>
        <h1 style={{ margin: '0 0 8px' }}>SPS MIS</h1>
        <p style={{ color: '#52665C', marginBottom: '24px' }}>
          Integrated Management Information System
        </p>

        <h2>Sign in</h2>

        {notice && <p role="status" style={{ color: '#8A4B00' }}>{notice}</p>}

        <form
          onSubmit={(event) => {
            event.preventDefault()
            void signIn()
          }}
          style={{ display: 'grid', gap: '18px' }}
        >
          <label>
            Email (User ID)
            <input
              type="email"
              name="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              style={authStyles.field}
            />
          </label>

          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              style={authStyles.field}
            />
          </label>

          <button type="submit" disabled={busy} style={authStyles.button}>
            {busy ? 'Please wait...' : 'Sign in'}
          </button>

          <p role="alert" style={{ margin: 0, color: '#9B1C1C' }}>
            {message}
          </p>
        </form>

        <p style={{ color: '#52665C', fontSize: '13px' }}>
          Forgot your password? Ask your Program Admin to reset it.
        </p>

        {status.setupNeeded && (
          <p style={{ fontSize: '14px' }}>
            First time using this system?{' '}
            <button
              type="button"
              style={authStyles.linkButton}
              onClick={onOpenSetup}
            >
              Create the first Super Admin
            </button>
          </p>
        )}

        {status.devQuickLogin && (
          <section
            style={{
              marginTop: '24px',
              padding: '14px',
              border: '2px dashed #B42318',
              borderRadius: '10px',
            }}
          >
            <strong style={{ color: '#B42318' }}>
              DEVELOPMENT quick sign-in (no password)
            </strong>

            {devUsers.length === 0 ? (
              <p style={{ fontSize: '14px' }}>
                No test people yet. Run: node server/dev-seed-users.cjs
              </p>
            ) : (
              <div style={{ display: 'grid', gap: '8px', marginTop: '10px' }}>
                {devUsers.map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    disabled={busy}
                    onClick={() => void quickSignIn(user.id)}
                    style={{
                      ...authStyles.button,
                      padding: '10px',
                      background: '#FFFFFF',
                      color: '#173A32',
                      border: '1px solid #226C50',
                      textAlign: 'left',
                    }}
                  >
                    {user.roleName}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
