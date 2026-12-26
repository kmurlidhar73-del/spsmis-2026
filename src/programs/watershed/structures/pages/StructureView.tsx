import { useCallback, useEffect, useState } from 'react'
import EstimatesWorkspace from '../../estimates/pages/EstimatesWorkspace'
import { statusLabels } from '../../common/FindStructure'
import PageHeader from '../../common/PageHeader'
import type { ParticipantRow } from '../../estimates/components/participants'
import MeasurementBook from '../measurement-book/MeasurementBook'
import StructureBasicDetails from './StructureBasicDetails'
import StructureComparison from './StructureComparison'
import StructureOverview from './StructureOverview'
import StructureLabour from './StructureLabour'
import StructureParticipants from './StructureParticipants'
import StructureTechnical from '../activities/contour-bund/ContourBundTechnical'
import {
  buttonStyle,
  chipStyle,
  errorBoxStyle,
  pageStyle,
  smallLabelStyle,
  tabActiveStyle,
  tabRowStyle,
  tabStyle,
} from '../components/structureStyles'
import { dateText } from '../components/structureTypes'
import type {
  LabourMember,
  StructureData,
  TechnicalNumbers,
} from '../components/structureTypes'

// One open structure: the header (always shown) and its tabs.

export type StructureTab =
  | 'overview'
  | 'basic'
  | 'technical'
  | 'participants'
  | 'labour'
  | 'comparison'
  | 'mb'

const tabs: { id: StructureTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'basic', label: 'Basic Details' },
  { id: 'technical', label: 'Technical Details' },
  { id: 'participants', label: 'Participants' },
  { id: 'labour', label: 'Labour' },
  { id: 'comparison', label: 'Comparison' },
  { id: 'mb', label: 'Measurement Book' },
]

type Message = { ok: boolean; text: string } | null

async function readJson(response: Response) {
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(body?.message ?? 'Request failed. Please try again.')
  }

  return body
}

function StripItem({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
      <span style={smallLabelStyle}>{label}</span>
      <span style={{ fontSize: bold ? '14px' : '13px', fontWeight: bold ? 700 : 400, color: '#173A32' }}>
        {value || '—'}
      </span>
    </div>
  )
}

const barBtn = {
  padding: '5px 14px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #FFFFFF',
  borderRadius: '6px',
  fontFamily: 'inherit',
  fontSize: '13px',
  fontWeight: 600,
  cursor: 'pointer',
} as const

const stripBoxStyle = {
  display: 'flex',
  gap: '24px',
  flexWrap: 'wrap',
  alignItems: 'flex-end',
  padding: '8px 14px',
  background: '#FFFFFF',
  border: '1px solid #B8D3C2',
  borderRadius: '8px',
} as const

export default function StructureView({
  estimateId,
  locationId,
  locationName,
  locationSpsCode,
  onChangeStructure,
  tab: shownTab,
  onTabChange,
  onDirtyChange,
}: {
  // When several structures are open at once, the page above keeps ONE tab
  // for all of them (so switching structure keeps the chosen tab).
  tab?: StructureTab
  onTabChange?: (tab: StructureTab) => void
  onDirtyChange?: (dirty: boolean) => void
  estimateId: string
  locationId: string
  locationName: string
  locationSpsCode: string
  onChangeStructure: (removed?: boolean) => void
}) {
  const [data, setData] = useState<StructureData | null>(null)
  const [error, setError] = useState('')
  const [ownTab, setOwnTab] = useState<StructureTab>('overview')
  const [roleCode, setRoleCode] = useState('')
  const [actual, setActual] = useState<TechnicalNumbers | null>(null)
  const [participants, setParticipants] = useState<ParticipantRow[]>([])
  const [labour, setLabour] = useState<LabourMember[]>([])
  const [labourMessage, setLabourMessage] = useState<Message>(null)
  const [saving, setSaving] = useState<'technical' | 'participants' | 'labour' | ''>('')
  const [techMessage, setTechMessage] = useState<Message>(null)
  const [peopleMessage, setPeopleMessage] = useState<Message>(null)
  const [showEstimate, setShowEstimate] = useState(false)

  useEffect(() => {
    fetch('/api/auth/me')
      .then((response) => (response.ok ? response.json() : null))
      .then((me) => setRoleCode(me?.roleCode ?? ''))
      .catch(() => setRoleCode(''))
  }, [])

  const apply = useCallback((next: StructureData) => {
    setData(next)
    setActual(next.actual)
    setParticipants(next.participants)
    setLabour(next.labour)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    fetch(`/api/watershed/structure-entry/${encodeURIComponent(estimateId)}`, {
      signal: controller.signal,
    })
      .then(readJson)
      .then((body) => {
        if (controller.signal.aborted) return
        apply(body as StructureData)
        setError('')
      })
      .catch((loadError) => {
        if (controller.signal.aborted) return
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to open this structure.'
        )
      })

    return () => controller.abort()
  }, [estimateId, apply])

  const setTab = onTabChange ?? setOwnTab
  const wantedTab = shownTab ?? ownTab
  // Technical Details exists only for some structures.
  const tab: StructureTab =
    wantedTab === 'technical' && data && !data.hasTechnical ? 'overview' : wantedTab

  const canEdit = roleCode === 'PROGRAM_OFFICER' || roleCode === 'DATA_ENTRY'

  const techDirty =
    data !== null &&
    actual !== null &&
    JSON.stringify(actual) !== JSON.stringify(data.actual)
  const peopleDirty =
    data !== null &&
    JSON.stringify(participants) !== JSON.stringify(data.participants)

  const labourDirty =
    data !== null &&
    JSON.stringify(labour.map((item) => item.memberId)) !==
      JSON.stringify(data.labour.map((item) => item.memberId))

  const dirtyNow = techDirty || peopleDirty || labourDirty

  useEffect(() => {
    onDirtyChange?.(dirtyNow)
  }, [dirtyNow, onDirtyChange])

  async function save(kind: 'technical' | 'participants' | 'labour') {
    if (!data || !actual) return

    setSaving(kind)
    const setMessage =
      kind === 'technical'
        ? setTechMessage
        : kind === 'labour'
          ? setLabourMessage
          : setPeopleMessage

    setMessage(null)

    try {
      const response = await fetch(
        `/api/watershed/structure-entry/${encodeURIComponent(data.estimateId)}/${kind}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            kind === 'technical'
              ? actual
              : kind === 'labour'
                ? { labour: labour.map((item) => ({ memberId: item.memberId })) }
                : { participants }
          ),
        }
      )
      const body = (await readJson(response)) as StructureData

      // Keep what the person typed on the other tab.
      setData(body)

      if (kind === 'technical') setActual(body.actual)
      else if (kind === 'labour') setLabour(body.labour)
      else setParticipants(body.participants)

      setMessage({ ok: true, text: 'Saved.' })
    } catch (saveError) {
      setMessage({
        ok: false,
        text:
          saveError instanceof Error ? saveError.message : 'Could not save.',
      })
    } finally {
      setSaving('')
    }
  }

  function leave() {
    if (
      (techDirty || peopleDirty || labourDirty) &&
      !window.confirm(
        'There are unsaved changes. Change the structure without saving them?'
      )
    ) {
      return
    }

    onChangeStructure()
  }

  async function removeStructure() {
    if (
      !window.confirm(
        'Remove this structure from Structure Entry? The estimate stays as it is and can be added again.'
      )
    ) {
      return
    }

    const response = await fetch(
      `/api/watershed/structure-entry/${encodeURIComponent(estimateId)}`,
      { method: 'DELETE' }
    )

    if (!response.ok) {
      const body = await response.json().catch(() => null)
      window.alert(body?.message ?? 'Unable to remove the structure.')
      return
    }

    onChangeStructure(true)
  }

  if (error) {
    return (
      <div style={pageStyle}>
        <p role="alert" style={errorBoxStyle}>
          {error}
        </p>
        <div>
          <button type="button" style={buttonStyle} onClick={() => onChangeStructure()}>
            ← Back
          </button>
        </div>
      </div>
    )
  }

  if (!data || !actual) return <p role="status">Opening the structure…</p>

  // View Estimate opens the estimate read only. The structure screen stays
  // alive behind it (only hidden), so an open Measurement Book, its task rows
  // and any unsaved typing are exactly as they were when Close is pressed.
  return (
    <>
      {showEstimate && (
        <EstimatesWorkspace
          key={`view-${data.estimateId}`}
          locationId={locationId}
          locationName={locationName}
          locationSpsCode={locationSpsCode}
          openEstimateId={data.estimateId}
          viewOnly
          onClose={() => setShowEstimate(false)}
        />
      )}
    <div style={showEstimate ? { ...pageStyle, display: 'none' } : pageStyle}>
      <PageHeader
        trail={[
          'Watershed',
          'Structure Entry',
          data.structureName,
          tabs.find((item) => item.id === tab)?.label ?? '',
        ]}
        title={`Structure Entry - ${data.workName || data.structureName}`}
        locationName={locationName}
        onBack={leave}
        right={
          <>
            <button type="button" style={barBtn} onClick={() => setShowEstimate(true)}>
              View Estimate
            </button>
            {roleCode === 'PROGRAM_ADMIN' && data.canRemove && (
              <button type="button" style={barBtn} onClick={removeStructure}>
                Remove structure
              </button>
            )}
          </>
        }
      />

      <div style={stripBoxStyle}>
        <StripItem label="Structure" value={data.workName || data.structureName} bold />
        <StripItem label="Village" value={data.villageName} />
        <StripItem
          label="Administrative sanction"
          value={
            data.administrativeSanctionAt
              ? `${data.sanctionNumber ?? ''} · ${dateText(data.administrativeSanctionAt)}`
              : ''
          }
        />
        <StripItem label="Project" value={data.projectName ?? ''} />
        <StripItem label="Structure ID" value={data.spsCode} />
        <span style={{ ...chipStyle, alignSelf: 'center' }}>
          {statusLabels[data.status] ?? data.status}
        </span>
        <span style={{ ...chipStyle, alignSelf: 'center' }}>
          {data.workStatus === 'completed' ? 'Completed' : 'Ongoing'}
        </span>
      </div>

      <div style={tabRowStyle} role="tablist">
        {tabs
          .filter((item) => item.id !== 'technical' || data.hasTechnical)
          .map((item) => {
          const unsaved =
            (item.id === 'technical' && techDirty) ||
            (item.id === 'participants' && peopleDirty) ||
            (item.id === 'labour' && labourDirty)

          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              style={tab === item.id ? tabActiveStyle : tabStyle}
              onClick={() => setTab(item.id)}
            >
              {item.label}
              {unsaved ? ' •' : ''}
            </button>
          )
        })}
      </div>

      {tab === 'overview' && (
        <StructureOverview
          data={data}
          actual={actual}
          participants={participants}
          onOpen={setTab}
          onViewEstimate={() => setShowEstimate(true)}
        />
      )}

      {tab === 'basic' && <StructureBasicDetails data={data} />}

      {tab === 'technical' && (
        <StructureTechnical
          data={data}
          actual={actual}
          participants={participants}
          canEdit={canEdit}
          dirty={techDirty}
          saving={saving === 'technical'}
          message={techMessage}
          onChange={(next) => {
            setTechMessage(null)
            setActual(next)
          }}
          onSave={() => void save('technical')}
          onReset={() => setActual(data.actual)}
        />
      )}

      {tab === 'participants' && (
        <StructureParticipants
          data={data}
          rows={participants}
          canEdit={canEdit}
          dirty={peopleDirty}
          saving={saving === 'participants'}
          message={peopleMessage}
          onChange={(rows) => {
            setPeopleMessage(null)
            setParticipants(rows)
          }}
          onSave={() => void save('participants')}
          onReset={() => setParticipants(data.participants)}
        />
      )}

      {tab === 'labour' && (
        <StructureLabour
          data={data}
          labour={labour}
          canEdit={canEdit}
          dirty={labourDirty}
          saving={saving === 'labour'}
          message={labourMessage}
          onChange={(next) => {
            setLabourMessage(null)
            setLabour(next)
          }}
          onSave={() => void save('labour')}
          onReset={() => {
            setLabourMessage(null)
            setLabour(data.labour)
          }}
          onBack={() => setTab('overview')}
        />
      )}

      {tab === 'mb' && (
        <MeasurementBook
          data={data}
          roleCode={roleCode}
          onStatusChange={() => {
            fetch(`/api/watershed/structure-entry/${encodeURIComponent(estimateId)}`)
              .then((response) => (response.ok ? response.json() : null))
              .then((next) => {
                if (next) setData((old) => (old ? { ...old, workStatus: next.workStatus, canRemove: next.canRemove } : old))
              })
              .catch(() => undefined)
          }}
        />
      )}

      {tab === 'comparison' && (
        <StructureComparison
          data={data}
          hasUnsaved={techDirty || peopleDirty}
          onViewEstimate={() => setShowEstimate(true)}
        />
      )}
    </div>
    </>
  )
}
