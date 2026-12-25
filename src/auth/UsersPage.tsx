import { useCallback, useEffect, useMemo, useState } from 'react'
import { readJson } from './authApi'

type Role = { id: string; code: string; name: string; levelCode: string }
type Program = { id: string; code: string; name: string }
type LocationOption = {
  id: string
  spsCode: string
  name: string
  programIds: string[]
}
type StaffOption = {
  id: string
  staffName: string
  email: string
  designation: string
  locationId: string
  locationName: string
}
type Options = {
  roles: Role[]
  programs: Program[]
  locations: LocationOption[]
  staff: StaffOption[]
  callerIsSuper: boolean
}
type UserRow = {
  id: string
  fullName: string
  email: string
  staffId: string | null
  roleId: string
  roleCode: string
  roleName: string
  levelCode: string
  locationId: string | null
  locationName: string | null
  isActive: boolean
  validUntil: string | null
  isLocked: boolean
  mustChangePassword: boolean
  isTest: boolean
  lastLoginAt: string | null
  programIds: string[]
  programNames: string[]
  guestLocationIds: string[]
}

const green = '#226C50'

const button = {
  padding: '7px 14px',
  background: green,
  color: '#FFFFFF',
  border: `1px solid ${green}`,
  borderRadius: '6px',
  cursor: 'pointer',
  font: 'inherit',
} as const

const ghost = { ...button, background: '#FFFFFF', color: green } as const

const input = {
  display: 'block',
  width: '100%',
  padding: '9px 10px',
  border: '1px solid #AAB9B0',
  borderRadius: '6px',
  font: 'inherit',
  boxSizing: 'border-box',
  background: '#FFFFFF',
  color: '#173A32',
} as const

const box = {
  background: '#FFFFFF',
  border: '1px solid #B8D3C2',
  borderRadius: '10px',
  padding: '16px',
  marginBottom: '16px',
} as const

const th = {
  textAlign: 'left',
  padding: '8px',
  background: '#E8F2EB',
  borderBottom: '1px solid #B8D3C2',
} as const

const td = { padding: '8px', borderBottom: '1px solid #E1ECE7', verticalAlign: 'top' } as const

function randomPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint32Array(12)
  crypto.getRandomValues(bytes)

  return Array.from(bytes, (n) => letters[n % letters.length]).join('')
}

// ---- Full-window picker (same idea as the other masters) ---------------
function Picker<T extends { id: string }>({
  title,
  rows,
  columns,
  onPick,
  onClose,
}: {
  title: string
  rows: T[]
  columns: { heading: string; value: (row: T) => string }[]
  onPick: (row: T) => void
  onClose: () => void
}) {
  const [search, setSearch] = useState('')
  const visible = rows.filter((row) =>
    columns.some((column) =>
      column.value(row).toLowerCase().includes(search.trim().toLowerCase())
    )
  )

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(23, 58, 50, 0.45)',
        zIndex: 1000,
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <div
        style={{
          width: 'min(760px, 94vw)',
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
          background: '#FFFFFF',
          border: `1px solid ${green}`,
          borderRadius: '10px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px',
            background: green,
            color: '#E1ECE7',
          }}
        >
          <strong>{title}</strong>
          <button type="button" style={ghost} onClick={onClose}>
            Close
          </button>
        </div>

        <div style={{ overflow: 'auto', padding: '12px', flex: 1 }}>
          {visible.length === 0 ? (
            <p>Nothing to show.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th key={column.heading} style={th}>
                      {column.heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id}>
                    {columns.map((column, index) => (
                      <td key={column.heading} style={td}>
                        {index === 0 ? (
                          <button
                            type="button"
                            onClick={() => onPick(row)}
                            style={{
                              background: 'none',
                              border: 0,
                              padding: 0,
                              color: green,
                              textDecoration: 'underline',
                              cursor: 'pointer',
                              font: 'inherit',
                            }}
                          >
                            {column.value(row)}
                          </button>
                        ) : (
                          column.value(row)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div style={{ padding: '12px', borderTop: '1px solid #B8D3C2' }}>
          <label>
            Search{' '}
            <input
              type="search"
              value={search}
              autoFocus
              onChange={(event) => setSearch(event.target.value)}
              style={{ ...input, display: 'inline-block', width: '260px' }}
            />
          </label>
        </div>
      </div>
    </div>
  )
}

// ---- The page -------------------------------------------------------------
export default function UsersPage({ onClose }: { onClose: () => void }) {
  const [options, setOptions] = useState<Options | null>(null)
  const [users, setUsers] = useState<UserRow[]>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [search, setSearch] = useState('')
  const [showTest, setShowTest] = useState(false)

  // null = list only; 'new' = add; otherwise the user being edited
  const [editing, setEditing] = useState<UserRow | 'new' | null>(null)
  const [resetFor, setResetFor] = useState<UserRow | null>(null)
  const [resetPassword, setResetPassword] = useState('')

  // form
  const [roleId, setRoleId] = useState('')
  const [staff, setStaff] = useState<StaffOption | null>(null)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [locationId, setLocationId] = useState('')
  const [programIds, setProgramIds] = useState<string[]>([])
  const [guestLocationIds, setGuestLocationIds] = useState<string[]>([])
  const [validUntil, setValidUntil] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [password, setPassword] = useState('')
  const [picker, setPicker] = useState<'staff' | 'location' | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const [nextOptions, nextUsers] = await Promise.all([
        fetch('/api/users/options').then((r) => readJson<Options>(r)),
        fetch('/api/users').then((r) => readJson<UserRow[]>(r)),
      ])

      setOptions(nextOptions)
      setUsers(nextUsers)
      setError('')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Load failed.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const role = options?.roles.find((item) => item.id === roleId) ?? null
  const level = role?.levelCode ?? ''
  const allPrograms = role
    ? !['SUPER_ADMIN', 'COMPETENT_AUTHORITY'].includes(role.code)
      ? false
      : true
    : false

  const chosenLocation =
    options?.locations.find((item) => item.id === locationId) ?? null

  // Programs offered: for Location level only those mapped to the Location.
  const programChoices = useMemo(() => {
    if (!options) return []

    if (level === 'LOCATION') {
      return options.programs.filter((program) =>
        chosenLocation?.programIds.includes(program.id)
      )
    }

    return options.programs
  }, [options, level, chosenLocation])

  // Locations offered to a Guest: those running one of the chosen Programs.
  const guestLocationChoices = useMemo(() => {
    if (!options) return []

    return options.locations.filter((location) =>
      location.programIds.some((id) => programIds.includes(id))
    )
  }, [options, programIds])

  function resetForm() {
    setRoleId('')
    setStaff(null)
    setFullName('')
    setEmail('')
    setLocationId('')
    setProgramIds([])
    setGuestLocationIds([])
    setValidUntil('')
    setIsActive(true)
    setPassword('')
  }

  function openNew() {
    resetForm()
    setPassword(randomPassword())
    setEditing('new')
    setResetFor(null)
    setMessage('')
    setError('')
  }

  function openEdit(user: UserRow) {
    resetForm()
    setRoleId(user.roleId)
    setFullName(user.fullName)
    setEmail(user.email)
    setLocationId(user.locationId ?? '')
    setProgramIds(user.programIds)
    setGuestLocationIds(user.guestLocationIds)
    setValidUntil(user.validUntil ?? '')
    setIsActive(user.isActive)
    setEditing(user)
    setResetFor(null)
    setMessage('')
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function toggle(list: string[], id: string, set: (next: string[]) => void) {
    set(list.includes(id) ? list.filter((item) => item !== id) : [...list, id])
  }

  async function save() {
    if (saving || !editing) return

    setSaving(true)
    setError('')
    setMessage('')

    const isNew = editing === 'new'

    const body: Record<string, unknown> = {
      roleId,
      programIds,
    }

    if (level === 'GUEST') {
      body.fullName = fullName
      body.email = email
      body.guestLocationIds = guestLocationIds
      body.validUntil = validUntil || null
    }

    if (level === 'LOCATION') body.locationId = locationId
    if (isNew && level !== 'GUEST') body.staffId = staff?.id ?? ''
    if (isNew) body.password = password
    if (!isNew) body.isActive = isActive

    try {
      const response = await fetch(
        isNew ? '/api/users' : `/api/users/${editing.id}`,
        {
          method: isNew ? 'POST' : 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      )
      const saved = await readJson<UserRow>(response)

      setMessage(
        isNew
          ? `Login created for ${saved.fullName}. Give this email and the ` +
              'password to the person. They must change the password at ' +
              `first login. Password: ${password}`
          : `${saved.fullName} saved.`
      )
      setEditing(null)
      await load()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Save failed.')
    } finally {
      setSaving(false)
    }
  }

  async function action(user: UserRow, kind: 'unlock' | 'reset') {
    setError('')
    setMessage('')

    try {
      if (kind === 'unlock') {
        await fetch(`/api/users/${user.id}/unlock`, { method: 'POST' }).then(
          (r) => readJson(r)
        )
        setMessage(`${user.fullName} is unlocked.`)
      } else {
        await fetch(`/api/users/${user.id}/reset-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: resetPassword }),
        }).then((r) => readJson(r))
        setMessage(
          `Password reset for ${user.fullName}. New password: ` +
            `${resetPassword} (they must change it at the next login).`
        )
        setResetFor(null)
      }

      await load()
    } catch (actionError) {
      setError(
        actionError instanceof Error ? actionError.message : 'Action failed.'
      )
    }
  }

  const visible = users.filter(
    (user) =>
      (showTest || !user.isTest) &&
      [user.fullName, user.email, user.roleName, ...user.programNames].some(
        (value) => value.toLowerCase().includes(search.trim().toLowerCase())
      )
  )

  function statusText(user: UserRow) {
    if (!user.isActive) return 'Switched off'
    if (user.validUntil && user.validUntil < new Date().toISOString().slice(0, 10)) {
      return 'Expired'
    }
    if (user.isLocked) return 'Locked'
    if (user.mustChangePassword) return 'Must change password'
    return 'Active'
  }

  return (
    <main
      style={{
        padding: '24px 20px',
        background: '#F5F7F4',
        minHeight: '100vh',
        fontFamily: 'Arial, sans-serif',
        color: '#173A32',
      }}
    >
      <div style={{ maxWidth: '1300px', margin: '0 auto' }}>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '8px' }}>
          <button type="button" style={ghost} onClick={onClose}>
            ← Back
          </button>
          <h1 style={{ margin: 0 }}>User Management</h1>
          <button
            type="button"
            style={{ ...button, marginLeft: 'auto' }}
            onClick={openNew}
            disabled={!options}
          >
            + Add User
          </button>
        </div>

        {error && (
          <p role="alert" style={{ color: '#9B1C1C' }}>
            {error}
          </p>
        )}
        {message && (
          <p role="status" style={{ ...box, background: '#E8F2EB' }}>
            {message}
          </p>
        )}

        {editing && options && (
          <section style={box}>
            <h2 style={{ marginTop: 0 }}>
              {editing === 'new' ? 'Add User' : `Edit ${editing.fullName}`}
            </h2>

            <div style={{ display: 'grid', gap: '14px', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
              <label>
                Role *
                <select
                  value={roleId}
                  onChange={(event) => {
                    setRoleId(event.target.value)
                    setProgramIds([])
                    setGuestLocationIds([])
                    setLocationId(staff?.locationId ?? '')
                  }}
                  style={input}
                >
                  <option value="">Select...</option>
                  {options.roles.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              {role && level !== 'GUEST' && (
                <div>
                  Staff person *
                  {editing === 'new' ? (
                    <button
                      type="button"
                      style={{ ...ghost, display: 'block', width: '100%', marginTop: '4px', textAlign: 'left' }}
                      onClick={() => setPicker('staff')}
                    >
                      {staff ? `${staff.staffName} (${staff.email})` : 'Select from Staff Master...'}
                    </button>
                  ) : (
                    <p style={{ margin: '4px 0' }}>
                      {fullName} ({email})
                    </p>
                  )}
                </div>
              )}

              {role && level === 'GUEST' && (
                <>
                  <label>
                    Guest name *
                    <input value={fullName} onChange={(e) => setFullName(e.target.value)} style={input} maxLength={150} />
                  </label>
                  <label>
                    Guest email (login ID) *
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={input} maxLength={254} />
                  </label>
                  <label>
                    Valid until (optional)
                    <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} style={input} />
                  </label>
                </>
              )}

              {role && level === 'LOCATION' && (
                <div>
                  Location *
                  <button
                    type="button"
                    style={{ ...ghost, display: 'block', width: '100%', marginTop: '4px', textAlign: 'left' }}
                    onClick={() => setPicker('location')}
                  >
                    {chosenLocation
                      ? `${chosenLocation.spsCode} - ${chosenLocation.name}`
                      : 'Select Location...'}
                  </button>
                </div>
              )}

              {editing === 'new' && role && (
                <div>
                  <label>
                    Password * (give it to the person)
                    <input
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={input}
                      autoComplete="off"
                    />
                  </label>
                  <button
                    type="button"
                    style={{ ...ghost, marginTop: '6px' }}
                    onClick={() => setPassword(randomPassword())}
                  >
                    Make another password
                  </button>
                </div>
              )}

              {editing !== 'new' && (
                <label style={{ alignSelf: 'end' }}>
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />{' '}
                  Account is switched ON
                </label>
              )}
            </div>

            {role && allPrograms && (
              <p>This role works in <strong>all Programs</strong>.</p>
            )}

            {role && !allPrograms && (
              <fieldset style={{ marginTop: '14px', border: '1px solid #B8D3C2', borderRadius: '8px' }}>
                <legend>Programs *</legend>
                {level === 'LOCATION' && !chosenLocation ? (
                  <p>Select the Location first.</p>
                ) : programChoices.length === 0 ? (
                  <p>No Program is mapped to this Location (Location Master).</p>
                ) : (
                  programChoices.map((program) => (
                    <label key={program.id} style={{ display: 'inline-block', marginRight: '18px' }}>
                      <input
                        type="checkbox"
                        checked={programIds.includes(program.id)}
                        onChange={() => toggle(programIds, program.id, setProgramIds)}
                      />{' '}
                      {program.name}
                    </label>
                  ))
                )}
              </fieldset>
            )}

            {role && level === 'GUEST' && (
              <fieldset style={{ marginTop: '14px', border: '1px solid #B8D3C2', borderRadius: '8px' }}>
                <legend>Locations this Guest can see *</legend>
                {guestLocationChoices.length === 0 ? (
                  <p>Select a Program first.</p>
                ) : (
                  guestLocationChoices.map((location) => (
                    <label key={location.id} style={{ display: 'inline-block', marginRight: '18px' }}>
                      <input
                        type="checkbox"
                        checked={guestLocationIds.includes(location.id)}
                        onChange={() => toggle(guestLocationIds, location.id, setGuestLocationIds)}
                      />{' '}
                      {location.spsCode} - {location.name}
                    </label>
                  ))
                )}
              </fieldset>
            )}

            <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
              <button type="button" style={button} disabled={saving || !role} onClick={() => void save()}>
                {saving ? 'Saving...' : editing === 'new' ? 'Create Login' : 'Save Changes'}
              </button>
              <button type="button" style={ghost} onClick={() => setEditing(null)}>
                Cancel
              </button>
            </div>
          </section>
        )}

        <section style={box}>
          <div style={{ display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '10px' }}>
            <input
              type="search"
              placeholder="Search name, email, role or Program"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ ...input, width: '340px' }}
            />
            <label>
              <input type="checkbox" checked={showTest} onChange={(e) => setShowTest(e.target.checked)} /> Show
              test people
            </label>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
              <thead>
                <tr>
                  <th style={th}>Name / Email</th>
                  <th style={th}>Role</th>
                  <th style={th}>Location / Programs</th>
                  <th style={th}>Status</th>
                  <th style={th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && (
                  <tr>
                    <td style={td} colSpan={5}>
                      No users yet. Use + Add User.
                    </td>
                  </tr>
                )}
                {visible.map((user) => (
                  <tr key={user.id}>
                    <td style={td}>
                      <strong>{user.fullName}</strong>
                      {user.isTest && ' (TEST)'}
                      <div>{user.email}</div>
                    </td>
                    <td style={td}>{user.roleName}</td>
                    <td style={td}>
                      {user.locationName && <div>{user.locationName}</div>}
                      <div>{user.programNames.join(', ') || 'All Programs'}</div>
                      {user.validUntil && <div>Valid until {user.validUntil}</div>}
                    </td>
                    <td style={td}>{statusText(user)}</td>
                    <td style={td}>
                      <button type="button" style={{ ...ghost, marginRight: '6px' }} onClick={() => openEdit(user)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        style={{ ...ghost, marginRight: '6px' }}
                        onClick={() => {
                          setResetFor(user)
                          setResetPassword(randomPassword())
                          setEditing(null)
                          setMessage('')
                        }}
                      >
                        Reset password
                      </button>
                      {user.isLocked && (
                        <button type="button" style={ghost} onClick={() => void action(user, 'unlock')}>
                          Unlock
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {resetFor && (
            <div style={{ ...box, marginTop: '14px', background: '#F5F7F4' }}>
              <strong>Reset password for {resetFor.fullName}</strong>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px', flexWrap: 'wrap' }}>
                <input
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  style={{ ...input, width: '260px' }}
                  autoComplete="off"
                />
                <button type="button" style={ghost} onClick={() => setResetPassword(randomPassword())}>
                  Make another
                </button>
                <button type="button" style={button} onClick={() => void action(resetFor, 'reset')}>
                  Save new password
                </button>
                <button type="button" style={ghost} onClick={() => setResetFor(null)}>
                  Cancel
                </button>
              </div>
              <p style={{ marginBottom: 0 }}>
                The person is signed out everywhere and must choose a new
                password at the next login.
              </p>
            </div>
          )}
        </section>
      </div>

      {picker === 'staff' && options && (
        <Picker
          title="Staff Master"
          rows={options.staff}
          columns={[
            { heading: 'Staff', value: (row) => row.staffName },
            { heading: 'Email', value: (row) => row.email },
            { heading: 'Designation', value: (row) => row.designation },
            { heading: 'Location', value: (row) => row.locationName },
          ]}
          onPick={(row) => {
            setStaff(row)
            setFullName(row.staffName)
            setEmail(row.email)
            if (level === 'LOCATION') {
              setLocationId(row.locationId)
              setProgramIds([])
            }
            setPicker(null)
          }}
          onClose={() => setPicker(null)}
        />
      )}

      {picker === 'location' && options && (
        <Picker
          title="Location Master"
          rows={options.locations}
          columns={[
            { heading: 'SPS Code', value: (row) => row.spsCode },
            { heading: 'Location', value: (row) => row.name },
          ]}
          onPick={(row) => {
            setLocationId(row.id)
            setProgramIds([])
            setPicker(null)
          }}
          onClose={() => setPicker(null)}
        />
      )}
    </main>
  )
}
