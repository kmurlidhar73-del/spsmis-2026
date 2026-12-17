import { useEffect, useState } from 'react'

// Participants of an estimate (the Participant List).
// Each row stores only IDs and typed numbers. Village, Khasra, Land owner,
// Area, Ownership, Participant name, Category, Family ID and SSSM ID are
// looked up from the Land Record Master and the Household and Member master.

export type ParticipantRow = {
  landRecordId: string
  memberId: string
  length: string
  latitude: string
  longitude: string
}

export const emptyParticipantRow: ParticipantRow = {
  landRecordId: '',
  memberId: '',
  length: '',
  latitude: '',
  longitude: '',
}

export const MAX_PARTICIPANT_ROWS = 50

export type LandRecordLite = {
  id: string
  code: string
  compartmentNo: string | null
  villageId: string
  villageName: string
  landType: string
  khasraNo: string | null
  landOwner: string
  areaHa: string | number
}

export type MemberLite = {
  id: string
  name: string
  fatherHusbandName: string
  villageName: string
  category: string
  familySssmId: string | null
  memberSssmId: string | null
  accountNumber: string | null
}

export function ownershipText(landType: string): string {
  if (landType === 'private') return 'Private'
  if (landType === 'revenue') return 'Revenue'
  if (landType === 'forest') return 'Forest'

  return landType
}

export function areaText(value: string | number | undefined): string {
  if (value === undefined || value === '') return ''

  const number = Number(value)

  if (!Number.isFinite(number)) return ''

  return String(Number(number.toFixed(4)))
}

export function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

// Sum of the typed lengths (rows with no length count as zero).
export function totalLengthOf(rows: ParticipantRow[]): number {
  return rows.reduce((sum, row) => sum + (toNumber(row.length) ?? 0), 0)
}

export function lengthText(value: number): string {
  return String(Number(value.toFixed(3)))
}

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(body?.message || 'Request failed. Please try again.')
  }

  if (body === null) {
    throw new Error('The server returned an invalid response.')
  }

  return body as T
}

// Land records (all villages) and members of this Location.
export function useParticipantMasters(locationId: string) {
  const [lists, setLists] = useState<{
    landRecords: LandRecordLite[]
    members: MemberLite[]
  } | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const location = encodeURIComponent(locationId)

    Promise.all([
      fetch(`/api/watershed/land-records?locationId=${location}`, {
        signal: controller.signal,
      }).then((response) => readResponse<LandRecordLite[]>(response)),
      fetch(`/api/locations/${location}/households/member-records`, {
        signal: controller.signal,
      }).then((response) => readResponse<MemberLite[]>(response)),
    ])
      .then(([landRecords, members]) => {
        if (controller.signal.aborted) return

        setLists({ landRecords, members })
        setError('')
      })
      .catch((loadError) => {
        if (controller.signal.aborted) return

        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load the Land Records and Participants.'
        )
      })

    return () => controller.abort()
  }, [locationId])

  return {
    landRecords: lists?.landRecords ?? [],
    members: lists?.members ?? [],
    loading: lists === null && error === '',
    error,
  }
}
