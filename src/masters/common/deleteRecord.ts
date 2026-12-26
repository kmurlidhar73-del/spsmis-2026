// Shared by every master form: ask "are you sure?", call DELETE, and give
// back a plain result. The server refuses a record that is in use.

export type DeleteResult =
  | { status: 'cancelled' }
  | { status: 'done'; message: string }
  | { status: 'failed'; message: string }

export async function deleteRecord(
  url: string,
  what: string
): Promise<DeleteResult> {
  if (!window.confirm(`Delete ${what}? This cannot be undone.`)) {
    return { status: 'cancelled' }
  }

  try {
    const response = await fetch(url, { method: 'DELETE' })
    const data = await response.json().catch(() => null)

    if (!response.ok) {
      return {
        status: 'failed',
        message:
          typeof data?.message === 'string'
            ? data.message
            : 'Unable to delete the record.',
      }
    }

    return { status: 'done', message: data?.message ?? 'Deleted.' }
  } catch {
    return {
      status: 'failed',
      message: 'Unable to reach the server. Nothing was deleted.',
    }
  }
}
