// Small helpers shared by the login screens.

export type Me = {
  id: string
  fullName: string
  email: string
  roleCode: string
  roleName: string
  levelCode: string
  locationId: string | null
  validUntil: string | null
  mustChangePassword: boolean
  programs: { id: string; code: string; name: string }[]
  locations: string[] | 'all'
  devQuickLogin: boolean
}

export type AuthStatus = {
  setupNeeded: boolean
  setupKeyRequired: boolean
  devQuickLogin: boolean
}

export type DevUser = {
  id: string
  fullName: string
  email: string
  roleName: string
}

export async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text()
  let data: unknown = null

  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }

  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'message' in data
        ? String((data as { message: unknown }).message)
        : 'The request failed. Check that the server is running.'

    throw new Error(message)
  }

  return data as T
}

export function postJson<T>(url: string, body: unknown): Promise<T> {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then((response) => readJson<T>(response))
}

export const authStyles = {
  page: {
    minHeight: 'calc(100vh - 60px)',
    display: 'grid',
    placeItems: 'center',
    background: '#F5F7F4',
    padding: '24px',
    boxSizing: 'border-box',
    fontFamily: 'Arial, sans-serif',
    color: '#173A32',
  },
  card: {
    width: '100%',
    maxWidth: '420px',
    background: '#FFFFFF',
    padding: '32px',
    border: '1px solid #DFE6DF',
    borderRadius: '16px',
    boxSizing: 'border-box',
  },
  field: {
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
  },
  button: {
    background: '#226C50',
    color: '#FFFFFF',
    border: 0,
    borderRadius: '8px',
    padding: '14px',
    fontSize: '16px',
    cursor: 'pointer',
  },
  linkButton: {
    background: 'none',
    border: 0,
    padding: 0,
    color: '#226C50',
    textDecoration: 'underline',
    cursor: 'pointer',
    font: 'inherit',
  },
} as const
