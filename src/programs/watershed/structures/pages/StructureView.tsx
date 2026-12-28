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
import ContourTrenchTechnical from '../activities/contour-trench/ContourTrenchTechnical'
import FarmBundingTechnical from '../activities/farm-bunding/FarmBundingTechnical'
import BoulderCheckTechnical from '../activities/boulder-check/BoulderCheckTechnical'
import NaalaTrainingTechnical from '../activities/naala-training/NaalaTrainingTechnical'
import PagesTechnical from '../components/PagesTechnical'
import { PAGES_CONFIG } from '../components/structurePages'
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
import { dateText, emptySimple } from '../components/structureTypes'
import type {
  BundRow,
  LabourMember,
  BoulderNumbers,
  BoulderRow,
  NaalaNumbers,
  NaalaRow,
  SimpleNumbers,
  StructureData,
  TechnicalNumbers,
  TrenchNumbers,
  TrenchRow,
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
  const [trenchNumbers, setTrenchNumbers] = useState<TrenchNumbers | null>(null)
  const [trenchRows, setTrenchRows] = useState<TrenchRow[]>([])
  const [simpleNumbers, setSimpleNumbers] = useState<SimpleNumbers | null>(null)
  const [simpleMessage, setSimpleMessage] = useState<Message>(null)
  const [boulderNumbers, setBoulderNumbers] = useState<BoulderNumbers | null>(null)
  const [boulderRows, setBoulderRows] = useState<BoulderRow[]>([])
  const [boulderNumbersMessage, setBoulderNumbersMessage] = useState<Message>(null)
  const [boulderRowsMessage, setBoulderRowsMessage] = useState<Message>(null)
  const [naalaNumbers, setNaalaNumbers] = useState<NaalaNumbers | null>(null)
  const [naalaRows, setNaalaRows] = useState<NaalaRow[]>([])
  const [naalaNumbersMessage, setNaalaNumbersMessage] = useState<Message>(null)
  const [naalaRowsMessage, setNaalaRowsMessage] = useState<Message>(null)
  const [pagesActual, setPagesActual] = useState<Record<string, string> | null>(null)
  const [pagesMessage, setPagesMessage] = useState<Message>(null)
  const [bundRows, setBundRows] = useState<BundRow[]>([])
  const [bundRowsMessage, setBundRowsMessage] = useState<Message>(null)
  const [trenchNumbersMessage, setTrenchNumbersMessage] = useState<Message>(null)
  const [trenchRowsMessage, setTrenchRowsMessage] = useState<Message>(null)
  const [saving, setSaving] = useState<
    'technical' | 'participants' | 'labour' | 'trench-numbers' | 'trench-rows' | 'bund-rows' | 'simple' | 'boulder-numbers' | 'boulder-rows' | 'naala-numbers' | 'naala-rows' | 'pages' | ''
  >('')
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
    setTrenchNumbers(next.trench?.actual ?? null)
    setTrenchRows(next.trench?.rows ?? [])
    setBundRows(next.bundRows)
    setSimpleNumbers(next.simple ? emptySimple(next.simple) : null)
    setBoulderNumbers(next.boulder?.actual ?? null)
    setBoulderRows(next.boulder?.rows ?? [])
    setNaalaNumbers(next.naala?.actual ?? null)
    setNaalaRows(next.naala?.rows ?? [])
    setPagesActual(next.pages?.actual ?? null)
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
  // Technical Details is not built yet for every structure: those show an
  // "under construction" message (see the technical tab below).
  const tab: StructureTab = wantedTab

  const canEdit = roleCode === 'PROGRAM_OFFICER' || roleCode === 'DATA_ENTRY'

  const techDirty =
    data !== null &&
    actual !== null &&
    JSON.stringify(actual) !== JSON.stringify(data.actual)
  const simpleDirty =
    data?.simple != null &&
    simpleNumbers !== null &&
    JSON.stringify(simpleNumbers) !== JSON.stringify(emptySimple(data.simple))
  const boulderNumbersDirty =
    data?.boulder != null &&
    boulderNumbers !== null &&
    JSON.stringify(boulderNumbers) !== JSON.stringify(data.boulder.actual)
  const boulderRowsDirty =
    data?.boulder != null &&
    JSON.stringify(boulderRows) !== JSON.stringify(data.boulder.rows)
  const naalaNumbersDirty =
    data?.naala != null &&
    naalaNumbers !== null &&
    JSON.stringify(naalaNumbers) !== JSON.stringify(data.naala.actual)
  const naalaRowsDirty =
    data?.naala != null &&
    JSON.stringify(naalaRows) !== JSON.stringify(data.naala.rows)
  const pagesDirty =
    data?.pages != null &&
    pagesActual !== null &&
    JSON.stringify(pagesActual) !== JSON.stringify(data.pages.actual)
  const bundRowsDirty =
    data !== null && JSON.stringify(bundRows) !== JSON.stringify(data.bundRows)
  const trenchNumbersDirty =
    data?.trench != null &&
    trenchNumbers !== null &&
    JSON.stringify(trenchNumbers) !== JSON.stringify(data.trench.actual)
  const trenchRowsDirty =
    data?.trench != null &&
    JSON.stringify(trenchRows) !== JSON.stringify(data.trench.rows)
  const peopleDirty =
    data !== null &&
    JSON.stringify(participants) !== JSON.stringify(data.participants)

  const labourDirty =
    data !== null &&
    JSON.stringify(labour.map((item) => item.memberId)) !==
      JSON.stringify(data.labour.map((item) => item.memberId))

  const dirtyNow =
    techDirty ||
    simpleDirty ||
    boulderNumbersDirty ||
    boulderRowsDirty ||
    naalaNumbersDirty ||
    naalaRowsDirty ||
    pagesDirty ||
    bundRowsDirty ||
    trenchNumbersDirty ||
    trenchRowsDirty ||
    peopleDirty ||
    labourDirty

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

  // Earthen Farm Bunding / Stone Farm Bunding: the one page of numbers.
  async function saveSimple() {
    if (!data || !simpleNumbers) return

    setSaving('simple')
    setSimpleMessage(null)

    try {
      const response = await fetch(
        `/api/watershed/structure-entry/${encodeURIComponent(data.estimateId)}/simple`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(simpleNumbers),
        }
      )
      const body = (await readJson(response)) as StructureData

      setData(body)
      setSimpleNumbers(body.simple ? emptySimple(body.simple) : null)
      setSimpleMessage({ ok: true, text: 'Saved.' })
    } catch (saveError) {
      setSimpleMessage({
        ok: false,
        text: saveError instanceof Error ? saveError.message : 'Could not save.',
      })
    } finally {
      setSaving('')
    }
  }

  // Contour Bund: page 2 (the bund rows). Page 1 uses save('technical').
  async function saveBundRows() {
    if (!data) return

    setSaving('bund-rows')
    setBundRowsMessage(null)

    try {
      const response = await fetch(
        `/api/watershed/structure-entry/${encodeURIComponent(data.estimateId)}/bund-rows`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rows: bundRows }),
        }
      )
      const body = (await readJson(response)) as StructureData

      // Keep what the person typed on page 1.
      setData(body)
      setBundRows(body.bundRows)
      setBundRowsMessage({ ok: true, text: 'Saved.' })
    } catch (saveError) {
      setBundRowsMessage({
        ok: false,
        text: saveError instanceof Error ? saveError.message : 'Could not save.',
      })
    } finally {
      setSaving('')
    }
  }

  // Boulder Check: page 1 (numbers) and page 2 (rows) are saved separately.
  async function saveBoulder(kind: 'numbers' | 'rows') {
    if (!data) return

    const setMessage = kind === 'numbers' ? setBoulderNumbersMessage : setBoulderRowsMessage

    setSaving(kind === 'numbers' ? 'boulder-numbers' : 'boulder-rows')
    setMessage(null)

    try {
      const response = await fetch(
        `/api/watershed/structure-entry/${encodeURIComponent(data.estimateId)}/${kind === 'numbers' ? 'boulder' : 'boulder-rows'}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(kind === 'numbers' ? boulderNumbers : { rows: boulderRows }),
        }
      )
      const body = (await readJson(response)) as StructureData

      // Keep what the person typed on the other page.
      setData(body)

      if (kind === 'numbers') setBoulderNumbers(body.boulder?.actual ?? null)
      else setBoulderRows(body.boulder?.rows ?? [])

      setMessage({ ok: true, text: 'Saved.' })
    } catch (saveError) {
      setMessage({
        ok: false,
        text: saveError instanceof Error ? saveError.message : 'Could not save.',
      })
    } finally {
      setSaving('')
    }
  }

  // Earthen Dam, Farm Pond, Stop Dam, Gabion: all pages are saved together.
  async function savePages() {
    if (!data) return

    setSaving('pages')
    setPagesMessage(null)

    try {
      const response = await fetch(
        `/api/watershed/structure-entry/${encodeURIComponent(data.estimateId)}/pages`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(pagesActual),
        }
      )
      const body = (await readJson(response)) as StructureData

      setData(body)
      setPagesActual(body.pages?.actual ?? null)
      setPagesMessage({ ok: true, text: 'Saved.' })
    } catch (saveError) {
      setPagesMessage({
        ok: false,
        text: saveError instanceof Error ? saveError.message : 'Could not save.',
      })
    } finally {
      setSaving('')
    }
  }

  // Naala Training: page 1 (numbers) and page 2 (rows) are saved separately.
  async function saveNaala(kind: 'numbers' | 'rows') {
    if (!data) return

    const setMessage = kind === 'numbers' ? setNaalaNumbersMessage : setNaalaRowsMessage

    setSaving(kind === 'numbers' ? 'naala-numbers' : 'naala-rows')
    setMessage(null)

    try {
      const response = await fetch(
        `/api/watershed/structure-entry/${encodeURIComponent(data.estimateId)}/${kind === 'numbers' ? 'naala' : 'naala-rows'}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(kind === 'numbers' ? naalaNumbers : { rows: naalaRows }),
        }
      )
      const body = (await readJson(response)) as StructureData

      setData(body)

      if (kind === 'numbers') setNaalaNumbers(body.naala?.actual ?? null)
      else setNaalaRows(body.naala?.rows ?? [])

      setMessage({ ok: true, text: 'Saved.' })
    } catch (saveError) {
      setMessage({
        ok: false,
        text: saveError instanceof Error ? saveError.message : 'Could not save.',
      })
    } finally {
      setSaving('')
    }
  }

  // Contour Trench: page 1 (typed measurements) and page 2 (trench rows)
  // are saved separately.
  async function saveTrench(kind: 'numbers' | 'rows') {
    if (!data || !trenchNumbers) return

    const setMessage = kind === 'numbers' ? setTrenchNumbersMessage : setTrenchRowsMessage

    setSaving(kind === 'numbers' ? 'trench-numbers' : 'trench-rows')
    setMessage(null)

    try {
      const response = await fetch(
        `/api/watershed/structure-entry/${encodeURIComponent(data.estimateId)}/${
          kind === 'numbers' ? 'trench' : 'trench-rows'
        }`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(kind === 'numbers' ? trenchNumbers : { rows: trenchRows }),
        }
      )
      const body = (await readJson(response)) as StructureData

      // Keep what the person typed on the other page.
      setData(body)

      if (kind === 'numbers') setTrenchNumbers(body.trench?.actual ?? null)
      else setTrenchRows(body.trench?.rows ?? [])

      setMessage({ ok: true, text: 'Saved.' })
    } catch (saveError) {
      setMessage({
        ok: false,
        text: saveError instanceof Error ? saveError.message : 'Could not save.',
      })
    } finally {
      setSaving('')
    }
  }

  function leave() {
    if (
      dirtyNow &&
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
  if (data.trench && !trenchNumbers) return <p role="status">Opening the structure…</p>
  if (data.simple && !simpleNumbers) return <p role="status">Opening the structure…</p>
  if (data.boulder && !boulderNumbers) return <p role="status">Opening the structure…</p>
  if (data.naala && !naalaNumbers) return <p role="status">Opening the structure…</p>
  if (data.pages && !pagesActual) return <p role="status">Opening the structure…</p>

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
          {data.workStatus === 'completed'
            ? `Completed${data.workCompletedDate ? ` on ${dateText(data.workCompletedDate)}` : ''}`
            : 'Ongoing'}
        </span>
      </div>

      <div style={tabRowStyle} role="tablist">
        {tabs
          .map((item) => {
          const unsaved =
            (item.id === 'technical' && (techDirty || simpleDirty || boulderNumbersDirty || boulderRowsDirty || naalaNumbersDirty || naalaRowsDirty || pagesDirty || bundRowsDirty || trenchNumbersDirty || trenchRowsDirty)) ||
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
          bundRows={bundRows}
          simpleActual={simpleNumbers}
          boulderActual={boulderNumbers}
          boulderRows={boulderRows}
          naalaActual={naalaNumbers}
          naalaRows={naalaRows}
          pagesActual={pagesActual}
          trenchActual={trenchNumbers}
          trenchRows={trenchRows}
          participants={participants}
          onOpen={setTab}
          onViewEstimate={() => setShowEstimate(true)}
        />
      )}

      {tab === 'basic' && <StructureBasicDetails data={data} />}

      {tab === 'technical' && data.trench && trenchNumbers && (
        <ContourTrenchTechnical
          data={data}
          numbers={trenchNumbers}
          rows={trenchRows}
          canEdit={canEdit}
          numbersDirty={trenchNumbersDirty}
          rowsDirty={trenchRowsDirty}
          saving={
            saving === 'trench-numbers' ? 'numbers' : saving === 'trench-rows' ? 'rows' : ''
          }
          numbersMessage={trenchNumbersMessage}
          rowsMessage={trenchRowsMessage}
          onNumbersChange={(next) => {
            setTrenchNumbersMessage(null)
            setTrenchNumbers(next)
          }}
          onRowsChange={(next) => {
            setTrenchRowsMessage(null)
            setTrenchRows(next)
          }}
          onSaveNumbers={() => void saveTrench('numbers')}
          onSaveRows={() => void saveTrench('rows')}
          onResetNumbers={() => setTrenchNumbers(data.trench?.actual ?? null)}
          onResetRows={() => setTrenchRows(data.trench?.rows ?? [])}
        />
      )}

      {tab === 'technical' && data.simple && simpleNumbers && (
        <FarmBundingTechnical
          data={data}
          numbers={simpleNumbers}
          participants={participants}
          canEdit={canEdit}
          dirty={simpleDirty}
          saving={saving === 'simple'}
          message={simpleMessage}
          onChange={(next) => {
            setSimpleMessage(null)
            setSimpleNumbers(next)
          }}
          onSave={() => void saveSimple()}
          onReset={() => setSimpleNumbers(data.simple ? emptySimple(data.simple) : null)}
        />
      )}

      {tab === 'technical' && data.boulder && boulderNumbers && (
        <BoulderCheckTechnical
          data={data}
          actual={boulderNumbers}
          rows={boulderRows}
          canEdit={canEdit}
          numbersDirty={boulderNumbersDirty}
          rowsDirty={boulderRowsDirty}
          saving={
            saving === 'boulder-numbers' ? 'numbers' : saving === 'boulder-rows' ? 'rows' : ''
          }
          numbersMessage={boulderNumbersMessage}
          rowsMessage={boulderRowsMessage}
          onNumbersChange={(next) => {
            setBoulderNumbersMessage(null)
            setBoulderNumbers(next)
          }}
          onRowsChange={(next) => {
            setBoulderRowsMessage(null)
            setBoulderRows(next)
          }}
          onSaveNumbers={() => void saveBoulder('numbers')}
          onSaveRows={() => void saveBoulder('rows')}
          onResetNumbers={() => setBoulderNumbers(data.boulder?.actual ?? null)}
          onResetRows={() => setBoulderRows(data.boulder?.rows ?? [])}
        />
      )}

      {tab === 'technical' && data.naala && naalaNumbers && (
        <NaalaTrainingTechnical
          data={data}
          actual={naalaNumbers}
          rows={naalaRows}
          canEdit={canEdit}
          numbersDirty={naalaNumbersDirty}
          rowsDirty={naalaRowsDirty}
          saving={
            saving === 'naala-numbers' ? 'numbers' : saving === 'naala-rows' ? 'rows' : ''
          }
          numbersMessage={naalaNumbersMessage}
          rowsMessage={naalaRowsMessage}
          onNumbersChange={(next) => {
            setNaalaNumbersMessage(null)
            setNaalaNumbers(next)
          }}
          onRowsChange={(next) => {
            setNaalaRowsMessage(null)
            setNaalaRows(next)
          }}
          onSaveNumbers={() => void saveNaala('numbers')}
          onSaveRows={() => void saveNaala('rows')}
          onResetNumbers={() => setNaalaNumbers(data.naala?.actual ?? null)}
          onResetRows={() => setNaalaRows(data.naala?.rows ?? [])}
        />
      )}

      {tab === 'technical' && data.pages && pagesActual && PAGES_CONFIG[data.structureCode] && (
        <PagesTechnical
          data={data}
          config={PAGES_CONFIG[data.structureCode]}
          actual={pagesActual}
          canEdit={canEdit}
          dirty={pagesDirty}
          saving={saving === 'pages'}
          message={pagesMessage}
          onChange={(next) => {
            setPagesMessage(null)
            setPagesActual(next)
          }}
          onSave={() => void savePages()}
          onReset={() => setPagesActual(data.pages?.actual ?? null)}
        />
      )}

      {tab === 'technical' && !data.hasTechnical && (
        <div
          style={{
            padding: '28px 24px',
            background: '#FFF8E6',
            border: '1px solid #E8D08A',
            borderRadius: '10px',
            color: '#6B5200',
            fontSize: '16px',
          }}
        >
          <strong>Technical Details for {data.structureName} is under construction.</strong>
          <div style={{ marginTop: '6px' }}>
            This structure has no technical measurements yet. The other tabs
            work as usual.
          </div>
        </div>
      )}

      {tab === 'technical' && data.hasTechnical && !data.trench && !data.simple && !data.boulder && !data.naala && !data.pages && (
        <StructureTechnical
          data={data}
          actual={actual}
          rows={bundRows}
          canEdit={canEdit}
          numbersDirty={techDirty}
          rowsDirty={bundRowsDirty}
          saving={
            saving === 'technical' ? 'numbers' : saving === 'bund-rows' ? 'rows' : ''
          }
          numbersMessage={techMessage}
          rowsMessage={bundRowsMessage}
          onNumbersChange={(next) => {
            setTechMessage(null)
            setActual(next)
          }}
          onRowsChange={(next) => {
            setBundRowsMessage(null)
            setBundRows(next)
          }}
          onSaveNumbers={() => void save('technical')}
          onSaveRows={() => void saveBundRows()}
          onResetNumbers={() => setActual(data.actual)}
          onResetRows={() => setBundRows(data.bundRows)}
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
          hasUnsaved={techDirty || simpleDirty || boulderNumbersDirty || boulderRowsDirty || naalaNumbersDirty || naalaRowsDirty || pagesDirty || bundRowsDirty || trenchNumbersDirty || trenchRowsDirty || peopleDirty}
          onViewEstimate={() => setShowEstimate(true)}
        />
      )}
    </div>
    </>
  )
}
