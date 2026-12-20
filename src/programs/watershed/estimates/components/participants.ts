import { createContext, useEffect, useState } from 'react'

// Participants of an estimate (the Participant List).
// Each row stores only IDs and typed numbers. Village, Khasra, Land owner,
// Area, Ownership, Participant name, Category, Family ID and SSSM ID are
// looked up from the Land Record Master and the Household and Member master.

// Direct or Indirect participant. '' = not chosen yet (a draft may be saved
// like that). Saved as 'direct' / 'indirect'.
export type ParticipantType = '' | 'direct' | 'indirect'

export const participantTypeOptions: { value: ParticipantType; label: string }[] =
  [
    { value: 'direct', label: 'Direct' },
    { value: 'indirect', label: 'Indirect' },
  ]

export function participantTypeText(value: string | undefined): string {
  if (value === 'direct') return 'Direct'
  if (value === 'indirect') return 'Indirect'

  return ''
}

// Length (m) of a participant is asked and shown only for the structures of
// the Land Development category. The estimate screen tells the Participant
// List (screen and print page) through this context; the default is to show it.
export const ParticipantLengthContext = createContext(true)

export function isLandDevelopmentCategory(name: string | undefined): boolean {
  return (name ?? '').trim().toLowerCase() === 'land development'
}

export type ParticipantRow = {
  landRecordId: string
  memberId: string
  // Older saved rows have no type; treat a missing value as ''.
  type?: ParticipantType
  length: string
  latitude: string
  longitude: string
}

export const emptyParticipantRow: ParticipantRow = {
  landRecordId: '',
  memberId: '',
  type: '',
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

// How many things are still to fill on the Participants sub-tab. No rows at
// all counts as 1; otherwise every row missing its Land Record, Participant,
// Type or (when the structure uses it) Length counts as 1. The same checks
// show as "Still to fill" under each row of the Participants box.
export function participantsToFill(
  rows: ParticipantRow[],
  hideLength: boolean
): number {
  if (rows.length === 0) return 1

  return rows.filter(
    (row) =>
      row.landRecordId === '' ||
      row.memberId === '' ||
      (row.type ?? '') === '' ||
      (!hideLength && toNumber(row.length) === null)
  ).length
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
