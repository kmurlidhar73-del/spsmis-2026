import { useCallback, useEffect, useState, type ReactNode } from 'react'
import ChangePasswordPage from './ChangePasswordPage'
import PendingEstimates from '../programs/watershed/estimates/pages/PendingEstimates'
import SetupPage from './SetupPage'
import SignInPage from './SignInPage'
import UsersPage from './UsersPage'
import {
  postJson,
  readJson,
  type AuthStatus,
  type DevUser,
  type Me,
} from './authApi'

// When the server says "please sign in" (401) in the middle of work, the
// screen goes back to sign in instead of showing strange errors.
const sessionEnded = 'sps-session-ended'

function watchSessions() {
  const marker = '__spsFetchPatched'
  const holder = window as unknown as Record<string, unknown>

  if (holder[marker]) return

  holder[marker] = true
  const original = window.fetch.bind(window)

  window.fetch = async (input, init) => {
    const response = await original(input, init)

    if (response.status === 401) {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url

      if (url.includes('/api/') && !url.includes('/api/auth/')) {
        window.dispatchEvent(new Event(sessionEnded))
      }
    }

    return response
  }
}

watchSessions()

const barButton = {
  padding: '6px 14px',
  background: 'transparent',
  color: '#E1ECE7',
  border: '1px solid #E1ECE7',
  borderRadius: '6px',
  cursor: 'pointer',
} as const

type Stage = 'loading' | 'signin' | 'setup' | 'app' | 'error'
type View = 'app' | 'users' | 'password' | 'pending'

export default function AuthGate({ children }: { children: ReactNode }) {
  const [stage, setStage] = useState<Stage>('loading')
  const [status, setStatus] = useState<AuthStatus | null>(null)
  const [me, setMe] = useState<Me | null>(null)
  const [notice, setNotice] = useState('')
  const [devUsers, setDevUsers] = useState<DevUser[]>([])
  const [error, setError] = useState('')
  const [view, setView] = useState<View>('app')
  const [pendingCount, setPendingCount] = useState(0)

  const load = useCallback(async () => {
    try {
      const nextStatus = await fetch('/api/auth/status').then((response) =>
        readJson<AuthStatus>(response)
      )
      setStatus(nextStatus)

      const meResponse = await fetch('/api/auth/me')

      if (meResponse.ok) {
        setMe(await readJson<Me>(meResponse))
        setStage('app')
      } else {
        setMe(null)
        setStage('signin')
      }
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'Unable to reach the server.'
      )
      setStage('error')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    function ended() {
      setMe(null)
      setNotice('Your session has ended. Please sign in again.')
      setStage('signin')
    }

    window.addEventListener(sessionEnded, ended)
    return () => window.removeEventListener(sessionEnded, ended)
  }, [])

  const hasPendingList =
    me?.roleCode === 'PROGRAM_OFFICER' ||
    me?.roleCode === 'PROGRAM_COORDINATOR' ||
    me?.roleCode === 'SPS_LEVEL' ||
    me?.roleCode === 'COMPETENT_AUTHORITY'

  const loadPending = useCallback(() => {
    if (!hasPendingList) return

    fetch('/api/watershed/estimates/pending/mine')
      .then((response) => (response.ok ? response.json() : []))
      .then((rows: unknown[]) => setPendingCount(rows.length))
      .catch(() => setPendingCount(0))
  }, [hasPendingList])

  useEffect(() => {
    if (stage === 'app' && !me?.mustChangePassword) loadPending()
  }, [stage, me?.mustChangePassword, view, loadPending])

  useEffect(() => {
    if (stage !== 'app' || !me?.devQuickLogin) return

    fetch('/api/auth/dev/users')
      .then((response) => readJson<DevUser[]>(response))
      .then(setDevUsers)
      .catch(() => setDevUsers([]))
  }, [stage, me?.devQuickLogin])

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null)
    setMe(null)
    setNotice('')
    await load()
  }

  async function switchUser(userId: string) {
    if (!userId) return

    try {
      await postJson<Me>('/api/auth/dev/login', { userId })
      // Reload so every screen starts fresh for the new person.
      window.location.reload()
    } catch (switchError) {
      window.alert(
        switchError instanceof Error ? switchError.message : 'Switch failed.'
      )
    }
  }

  if (stage === 'loading') {
    return <p style={{ padding: 24 }}>Loading...</p>
  }

  if (stage === 'error') {
    return (
      <div style={{ padding: 24, fontFamily: 'Arial, sans-serif' }}>
        <h2>Cannot reach the server</h2>
        <p>{error}</p>
        <p>
          Check that the server is running (node server/index.cjs) and then
          reload this page.
        </p>
      </div>
    )
  }

  if (stage === 'setup' && status) {
    return (
      <SetupPage
        status={status}
        onBack={() => setStage('signin')}
        onDone={(next) => {
          setMe(next)
          setStage('app')
        }}
      />
    )
  }

  if (stage === 'signin' && status) {
    return (
      <SignInPage
        status={status}
        notice={notice}
        onOpenSetup={() => setStage('setup')}
        onSignedIn={(next) => {
          setMe(next)
          setNotice('')
          setStage('app')
        }}
      />
    )
  }

  if (me?.mustChangePassword || view === 'password') {
    return (
      <ChangePasswordPage
        forced={Boolean(me?.mustChangePassword)}
        onCancel={() => setView('app')}
        onDone={() => {
          setView('app')
          void load()
        }}
      />
    )
  }

  const canManageUsers =
    me?.roleCode === 'SUPER_ADMIN' || me?.roleCode === 'PROGRAM_ADMIN'

  return (
    <>
      {me?.devQuickLogin && (
        <div
          style={{
            background: '#B42318',
            color: '#FFFFFF',
            padding: '6px 20px',
            fontFamily: 'Arial, sans-serif',
            fontSize: '13px',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
            alignItems: 'center',
          }}
        >
          <strong>DEV MODE</strong>
          <span>Quick sign-in is ON. Turn it off before going live.</span>
          <label style={{ marginLeft: 'auto' }}>
            Switch user:{' '}
            <select
              value=""
              onChange={(event) => void switchUser(event.target.value)}
            >
              <option value="">Choose...</option>
              {devUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.roleName}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <div
        style={{
          background: '#173A32',
          color: '#E1ECE7',
          padding: '8px 20px',
          fontFamily: 'Arial, sans-serif',
          fontSize: '14px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
          alignItems: 'center',
        }}
      >
        <span>
          Signed in: <strong>{me?.fullName}</strong> ({me?.roleName})
        </span>
        {hasPendingList && (
          <button
            type="button"
            onClick={() => setView(view === 'pending' ? 'app' : 'pending')}
            style={barButton}
          >
            {view === 'pending'
              ? 'Close Pending'
              : `Pending for me (${pendingCount})`}
          </button>
        )}
        {canManageUsers && (
          <button
            type="button"
            onClick={() => setView(view === 'users' ? 'app' : 'users')}
            style={barButton}
          >
            {view === 'users' ? 'Close Users' : 'Users'}
          </button>
        )}
        <button
          type="button"
          onClick={() => setView('password')}
          style={barButton}
        >
          Change password
        </button>
        <button
          type="button"
          onClick={() => void logout()}
          style={{
            marginLeft: 'auto',
            padding: '6px 14px',
            background: '#FFFFFF',
            color: '#173A32',
            border: 0,
            borderRadius: '6px',
            cursor: 'pointer',
          }}
        >
          Logout
        </button>
      </div>

      {view === 'users' && canManageUsers && (
        <UsersPage onClose={() => setView('app')} />
      )}

      {view === 'pending' && hasPendingList && (
        <PendingEstimates onChanged={loadPending} />
      )}

      <div
        style={{
          display: view === 'users' || view === 'pending' ? 'none' : 'block',
        }}
      >
        {children}
      </div>
    </>
  )
}
