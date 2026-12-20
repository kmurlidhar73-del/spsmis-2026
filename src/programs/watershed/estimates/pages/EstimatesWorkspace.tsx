import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import EarthenFarmBundingInputSheet from '../activities/earthen-farm-bunding/EarthenFarmBundingInputSheet'
import EarthenFarmBundingQuantitySheet from '../activities/earthen-farm-bunding/EarthenFarmBundingQuantitySheet'
import EarthenFarmBundingAbstract from '../activities/earthen-farm-bunding/EarthenFarmBundingAbstract'
import EarthenFarmBundingBasicDetail from '../activities/earthen-farm-bunding/EarthenFarmBundingBasicDetail'
import EarthenFarmBundingDrawing from '../activities/earthen-farm-bunding/EarthenFarmBundingDrawing'
import EarthenFarmBundingPrintView from '../activities/earthen-farm-bunding/EarthenFarmBundingPrintView'
import { computeFarmBundingTotal } from '../activities/earthen-farm-bunding/farmBundingTotal'
import { emptyFarmBundingInputs } from '../activities/earthen-farm-bunding/farmBundingInputs'
import type { FarmBundingInputs } from '../activities/earthen-farm-bunding/farmBundingInputs'
import ContourBundInputSheet from '../activities/contour-bund/ContourBundInputSheet'
import ContourBundQuantitySheet from '../activities/contour-bund/ContourBundQuantitySheet'
import ContourBundAbstractSheet from '../activities/contour-bund/ContourBundAbstractSheet'
import ContourBundBasicDetail from '../activities/contour-bund/ContourBundBasicDetail'
import ContourBundDrawing from '../activities/contour-bund/ContourBundDrawing'
import ContourBundPrintView from '../activities/contour-bund/ContourBundPrintView'
import { computeContourBundTotal } from '../activities/contour-bund/contourBundTotal'
import EarthenDamInputSheet from '../activities/earthen-dam/EarthenDamInputSheet'
import EarthenDamQuantitySheet from '../activities/earthen-dam/EarthenDamQuantitySheet'
import EarthenDamAbstractSheet from '../activities/earthen-dam/EarthenDamAbstractSheet'
import EarthenDamBasicDetail from '../activities/earthen-dam/EarthenDamBasicDetail'
import EarthenDamDrawing from '../activities/earthen-dam/EarthenDamDrawing'
import EarthenDamPrintView from '../activities/earthen-dam/EarthenDamPrintView'
import NaalaTrainingInputSheet from '../activities/naala-training/NaalaTrainingInputSheet'
import NaalaTrainingQuantitySheet from '../activities/naala-training/NaalaTrainingQuantitySheet'
import NaalaTrainingAbstractSheet from '../activities/naala-training/NaalaTrainingAbstractSheet'
import NaalaTrainingBasicDetail from '../activities/naala-training/NaalaTrainingBasicDetail'
import NaalaTrainingPrintView from '../activities/naala-training/NaalaTrainingPrintView'
import { computeNaalaTrainingTotal } from '../activities/naala-training/naalaTrainingTotal'
import { emptyNaalaTrainingInputs } from '../activities/naala-training/naalaTrainingInputs'
import type { NaalaTrainingInputs } from '../activities/naala-training/naalaTrainingInputs'
import StopDamInputSheet from '../activities/stop-dam/StopDamInputSheet'
import StopDamQuantitySheet from '../activities/stop-dam/StopDamQuantitySheet'
import StopDamAbstractSheet from '../activities/stop-dam/StopDamAbstractSheet'
import StopDamBasicDetail from '../activities/stop-dam/StopDamBasicDetail'
import StopDamDesign from '../activities/stop-dam/StopDamDesign'
import StopDamDrawing from '../activities/stop-dam/StopDamDrawing'
import StopDamPrintView from '../activities/stop-dam/StopDamPrintView'
import { computeStopDamTotal } from '../activities/stop-dam/stopDamTotal'
import { emptyStopDamInputs } from '../activities/stop-dam/stopDamInputs'
import type { StopDamInputs } from '../activities/stop-dam/stopDamInputs'
import { computeEarthenDamTotal } from '../activities/earthen-dam/earthenDamTotal'
import { emptyEarthenDamInputs, emptyLevelRow } from '../activities/earthen-dam/earthenDamInputs'
import type { EarthenDamInputs } from '../activities/earthen-dam/earthenDamInputs'
import FarmPondInputSheet from '../activities/farm-pond/FarmPondInputSheet'
import FarmPondQuantitySheet from '../activities/farm-pond/FarmPondQuantitySheet'
import FarmPondAbstractSheet from '../activities/farm-pond/FarmPondAbstractSheet'
import FarmPondBasicDetail from '../activities/farm-pond/FarmPondBasicDetail'
import FarmPondDrawing from '../activities/farm-pond/FarmPondDrawing'
import FarmPondPrintView from '../activities/farm-pond/FarmPondPrintView'
import { computeFarmPondTotal } from '../activities/farm-pond/farmPondTotal'
import { emptyFarmPondInputs } from '../activities/farm-pond/farmPondInputs'
import type { FarmPondInputs } from '../activities/farm-pond/farmPondInputs'
import GabionInputSheet from '../activities/gabion/GabionInputSheet'
import GabionQuantitySheet from '../activities/gabion/GabionQuantitySheet'
import GabionAbstractSheet from '../activities/gabion/GabionAbstractSheet'
import GabionBasicDetail from '../activities/gabion/GabionBasicDetail'
import GabionDrawing from '../activities/gabion/GabionDrawing'
import GabionPrintView from '../activities/gabion/GabionPrintView'
import { computeGabionTotal } from '../activities/gabion/gabionTotal'
import { emptyGabionInputs } from '../activities/gabion/gabionInputs'
import type { GabionInputs } from '../activities/gabion/gabionInputs'
import BoulderCheckInputSheet from '../activities/boulder-check/BoulderCheckInputSheet'
import BoulderCheckQuantitySheet from '../activities/boulder-check/BoulderCheckQuantitySheet'
import BoulderCheckAbstractSheet from '../activities/boulder-check/BoulderCheckAbstractSheet'
import BoulderCheckBasicDetail from '../activities/boulder-check/BoulderCheckBasicDetail'
import BoulderCheckDrawing from '../activities/boulder-check/BoulderCheckDrawing'
import BoulderCheckPrintView from '../activities/boulder-check/BoulderCheckPrintView'
import { computeBoulderCheckTotal } from '../activities/boulder-check/boulderCheckTotal'
import { emptyBoulderCheckInputs, emptyReadingRow } from '../activities/boulder-check/boulderCheckInputs'
import type { BoulderCheckInputs } from '../activities/boulder-check/boulderCheckInputs'
import ContourTrenchInputSheet from '../activities/contour-trench/ContourTrenchInputSheet'
import ContourTrenchQuantitySheet from '../activities/contour-trench/ContourTrenchQuantitySheet'
import ContourTrenchAbstractSheet from '../activities/contour-trench/ContourTrenchAbstractSheet'
import ContourTrenchBasicDetail from '../activities/contour-trench/ContourTrenchBasicDetail'
import ContourTrenchDrawing from '../activities/contour-trench/ContourTrenchDrawing'
import ContourTrenchPrintView from '../activities/contour-trench/ContourTrenchPrintView'
import { computeContourTrenchTotal } from '../activities/contour-trench/contourTrenchTotal'
import { emptyContourTrenchInputs } from '../activities/contour-trench/contourTrenchInputs'
import type { ContourTrenchInputs } from '../activities/contour-trench/contourTrenchInputs'
import DiversionDrainInputSheet from '../activities/diversion-drain/DiversionDrainInputSheet'
import DiversionDrainQuantitySheet from '../activities/diversion-drain/DiversionDrainQuantitySheet'
import DiversionDrainAbstract from '../activities/diversion-drain/DiversionDrainAbstractSheet'
import DiversionDrainBasicDetail from '../activities/diversion-drain/DiversionDrainBasicDetail'
import DiversionDrainDrawing from '../activities/diversion-drain/DiversionDrainDrawing'
import DiversionDrainPrintView from '../activities/diversion-drain/DiversionDrainPrintView'
import { computeDiversionDrainTotal } from '../activities/diversion-drain/diversionDrainTotal'
import { emptyDiversionDrainInputs } from '../activities/diversion-drain/diversionDrainInputs'
import type { DiversionDrainInputs } from '../activities/diversion-drain/diversionDrainInputs'
import StoneFarmBundingInputSheet from '../activities/stone-farm-bunding/StoneFarmBundingInputSheet'
import StoneFarmBundingQuantitySheet from '../activities/stone-farm-bunding/StoneFarmBundingQuantitySheet'
import StoneFarmBundingAbstractSheet from '../activities/stone-farm-bunding/StoneFarmBundingAbstractSheet'
import StoneFarmBundingBasicDetail from '../activities/stone-farm-bunding/StoneFarmBundingBasicDetail'
import StoneFarmBundingDrawing from '../activities/stone-farm-bunding/StoneFarmBundingDrawing'
import StoneFarmBundingPrintView from '../activities/stone-farm-bunding/StoneFarmBundingPrintView'
import { computeStoneFarmBundingTotal } from '../activities/stone-farm-bunding/stoneFarmBundingTotal'
import { emptyStoneFarmBundingInputs } from '../activities/stone-farm-bunding/stoneFarmBundingInputs'
import type { StoneFarmBundingInputs } from '../activities/stone-farm-bunding/stoneFarmBundingInputs'
import ParticipantsEditor from '../components/ParticipantsEditor'
import {
  ParticipantLengthContext,
  isLandDevelopmentCategory,
} from '../components/participants'
import ParticipantListSheet from '../components/ParticipantListSheet'
import { emptyParticipantRow } from '../components/participants'
import type { ParticipantRow } from '../components/participants'

// Estimation inside Location View > Watershed workspace.
//
// Flow:
//   1. Choose a category button (for example Land Development).
//   2. Choose a structure (for example Earthen Farm Bunding).
//   3. The estimate opens with its tabs. Staff fill in the Input Sheet
//      only; Basic Detail, Quantity Sheet, Abstract and Drawing are
//      generated from it.
//
// Categories and structures come from the Structure Category Master and
// Structure Master. An estimate is saved as a Draft; only a draft can be
// changed. Approvals (technical and administrative sanction) come later.

type Category = {
  id: string
  name: string
}

type Structure = {
  id: string
  code: string
  categoryId: string
  name: string
}

// All Input Sheet values of every estimate type held together. Each type
// uses only its own fields (the others stay empty and are not saved).
type AllInputs = FarmBundingInputs &
  GabionInputs &
  FarmPondInputs &
  EarthenDamInputs &
  StopDamInputs &
  NaalaTrainingInputs &
  BoulderCheckInputs &
  ContourTrenchInputs &
  DiversionDrainInputs &
  StoneFarmBundingInputs & {
    // Participant List rows (every structure).
    participants: ParticipantRow[]
  }

const emptyInputs: AllInputs = {
  ...emptyFarmBundingInputs,
  ...emptyDiversionDrainInputs,
  ...emptyStoneFarmBundingInputs,
  ...emptyContourTrenchInputs,
  ...emptyBoulderCheckInputs,
  ...emptyGabionInputs,
  ...emptyFarmPondInputs,
  ...emptyEarthenDamInputs,
  ...emptyStopDamInputs,
  ...emptyNaalaTrainingInputs,
  participants: [],
}

// Structure codes (from Structure Master).
const CONTOUR_TRENCH_CODE = '201'
const CONTOUR_BUND_CODE = '202'
const FARM_BUNDING_CODE = '203'
const BOULDER_CHECK_CODE = '204'
const GABION_CODE = '205'
const FARM_POND_CODE = '103'
const EARTHEN_DAM_CODE = '101'
const STOP_DAM_CODE = '105'
const NAALA_TRAINING_CODE = '209'
const DIVERSION_DRAIN_CODE = '210'
const STONE_FARM_BUNDING_CODE = '211'

// A saved estimate as the server returns it: the Input Sheet values plus
// the saved code, status and the names of the chosen village, Khasra, SOR.
type SavedEstimate = AllInputs & {
  id: string
  spsCode: string
  status: string
  structureCode: string
  structureName: string
  villageName: string
  panchayatName: string
  khasraNo: string | null
  landOwner: string | null
  sorCode: string
  grandTotal: string | null
  updatedAt: string
}

// Village and Panchayat of the location, used for the estimate heading.
type VillageRow = {
  id: string
  name: string
  panchayatId: string
}

type PanchayatRow = {
  id: string
  districtName: string
}

type SavedMeta = {
  id: string
  spsCode: string
  status: string
}

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  onClose: () => void
}

// Structures that already have an estimate. Key = structure code.
const estimateReady = new Set([
  CONTOUR_TRENCH_CODE,
  CONTOUR_BUND_CODE,
  FARM_BUNDING_CODE,
  BOULDER_CHECK_CODE,
  GABION_CODE,
  FARM_POND_CODE,
  EARTHEN_DAM_CODE,
  STOP_DAM_CODE,
  NAALA_TRAINING_CODE,
  DIVERSION_DRAIN_CODE,
  STONE_FARM_BUNDING_CODE,
])

const estimateTabs = [
  'Input Sheet',
  'Basic Detail',
  'Design',
  'Quantity Sheet',
  'Abstract',
  'Drawing',
  'Participant List',
] as const

const statusLabels: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  technically_sanctioned: 'Technically sanctioned',
  administratively_sanctioned: 'Administratively sanctioned',
}

const categoryOrder = [
  'Water Harvesting',
  'Land Development',
  'Drainage Line Treatment',
  'Water Governance',
  'Renovation',
]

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

// A Grand Total is a whole rupee, shown without decimals.
function rupeeText(value: string | null): string {
  if (value === null || value === '') return '—'

  const number = Number(value)

  if (!Number.isFinite(number)) return '—'

  return number.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
}

function sortCategories(categories: Category[]): Category[] {
  const rank = (name: string) => {
    const index = categoryOrder.findIndex(
      (item) => item.toLowerCase() === name.trim().toLowerCase()
    )

    return index === -1 ? categoryOrder.length : index
  }

  return [...categories].sort(
    (a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name)
  )
}

// Copy the Input Sheet values out of a saved estimate.
function pickInputs(row: SavedEstimate): AllInputs {
  const next = { ...emptyInputs }

  for (const key of Object.keys(next) as (keyof AllInputs)[]) {
    if (key === 'participants' || key === 'readings' || key === 'levelRows') continue

    next[key] = row[key] ?? ''
  }

  next.readings = Array.isArray(row.readings)
    ? row.readings.map((item) => ({ ...emptyReadingRow, ...item }))
    : []

  next.levelRows = Array.isArray(row.levelRows)
    ? row.levelRows.map((item) => ({ ...emptyLevelRow, ...item }))
    : []

  next.participants = Array.isArray(row.participants)
    ? row.participants.map((item) => ({ ...emptyParticipantRow, ...item }))
    : []

  return next
}

export default function EstimatesWorkspace({
  locationId,
  locationName,
  locationSpsCode,
  onClose,
}: Props) {
  const [categories, setCategories] = useState<Category[]>([])
  const [structures, setStructures] = useState<Structure[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [categoryId, setCategoryId] = useState('')
  const [openStructure, setOpenStructure] = useState<Structure | null>(null)
  const [activeTab, setActiveTab] =
    useState<(typeof estimateTabs)[number]>('Input Sheet')
  const [inputs, setInputs] = useState<AllInputs>(emptyInputs)

  // Length (m) of the participants is asked and shown only for the
  // structures of the Land Development category.
  const showParticipantLength = isLandDevelopmentCategory(
    categories.find((item) => item.id === openStructure?.categoryId)?.name
  )

  const [estimates, setEstimates] = useState<SavedEstimate[]>([])
  const [listError, setListError] = useState('')
  const [reload, setReload] = useState(0)
  const [panchayatSearch, setPanchayatSearch] = useState('')
  const [villageSearch, setVillageSearch] = useState('')
  const [savedMeta, setSavedMeta] = useState<SavedMeta | null>(null)
  const [downloadOpen, setDownloadOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [villages, setVillages] = useState<VillageRow[]>([])
  const [panchayats, setPanchayats] = useState<PanchayatRow[]>([])
  const [saving, setSaving] = useState(false)
  // The inputs as last opened or saved (as text), to show "Unsaved changes".
  const [savedSnapshot, setSavedSnapshot] = useState('')
  const [saveMessage, setSaveMessage] = useState<{
    ok: boolean
    text: string
  } | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const [categoryRows, structureRows] = await Promise.all([
          fetch('/api/watershed/structure-categories', {
            signal: controller.signal,
          }).then((response) => readResponse<Category[]>(response)),
          fetch('/api/watershed/structures', {
            signal: controller.signal,
          }).then((response) => readResponse<Structure[]>(response)),
        ])

        if (controller.signal.aborted) return

        const sorted = sortCategories(categoryRows)

        setCategories(sorted)
        setStructures(structureRows)
        setCategoryId(sorted[0]?.id ?? '')
      } catch (loadError) {
        if (controller.signal.aborted) return

        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load categories and structures.'
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()

    return () => controller.abort()
  }, [])

  // Saved estimates of this Location.
  useEffect(() => {
    const controller = new AbortController()

    fetch(
      `/api/watershed/estimates?locationId=${encodeURIComponent(locationId)}`,
      { signal: controller.signal }
    )
      .then((response) => readResponse<SavedEstimate[]>(response))
      .then((rows) => {
        if (controller.signal.aborted) return
        setEstimates(rows)
        setListError('')
      })
      .catch((loadError) => {
        if (controller.signal.aborted) return

        setListError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load saved estimates.'
        )
      })

    return () => controller.abort()
  }, [locationId, reload])

  // Villages and Panchayats of this Location: the estimate heading shows
  // the village and its District.
  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      fetch(`/api/locations/${encodeURIComponent(locationId)}/villages`, {
        signal: controller.signal,
      }).then((response) => readResponse<VillageRow[]>(response)),
      fetch(`/api/locations/${encodeURIComponent(locationId)}/panchayats`, {
        signal: controller.signal,
      }).then((response) => readResponse<PanchayatRow[]>(response)),
    ])
      .then(([villageRows, panchayatRows]) => {
        if (controller.signal.aborted) return
        setVillages(villageRows)
        setPanchayats(panchayatRows)
      })
      .catch(() => {
        // The heading then shows the village and District blank.
      })

    return () => controller.abort()
  }, [locationId])

  const structuresInCategory = structures
    .filter((item) => item.categoryId === categoryId)
    .sort((a, b) => a.code.localeCompare(b.code))

  const codesInCategory = new Set(structuresInCategory.map((item) => item.code))
  const listedEstimates = estimates.filter((row) =>
    codesInCategory.has(row.structureCode)
  )

  // Search boxes under the list: part of a name is enough. While searching,
  // ALL saved estimates of this Location are searched (every category and
  // structure type), not only the selected category.
  const panchayatWord = panchayatSearch.trim().toLowerCase()
  const villageWord = villageSearch.trim().toLowerCase()
  const searching = panchayatWord !== '' || villageWord !== ''
  const baseEstimates = searching ? estimates : listedEstimates
  const shownEstimates = baseEstimates.filter(
    (row) =>
      row.panchayatName.toLowerCase().includes(panchayatWord) &&
      row.villageName.toLowerCase().includes(villageWord)
  )

  function startNewEstimate(structure: Structure) {
    setInputs(emptyInputs)
    setSavedSnapshot(JSON.stringify(emptyInputs))
    setSavedMeta(null)
    setSaveMessage(null)
    setActiveTab('Input Sheet')
    setOpenStructure(structure)
  }

  function openSavedEstimate(row: SavedEstimate) {
    const structure = structures.find((item) => item.code === row.structureCode)

    if (!structure || !estimateReady.has(row.structureCode)) return

    const opened = pickInputs(row)

    setInputs(opened)
    setSavedSnapshot(JSON.stringify(opened))
    setSavedMeta({ id: row.id, spsCode: row.spsCode, status: row.status })
    setSaveMessage(null)
    setActiveTab('Input Sheet')
    setOpenStructure(structure)
  }

  function closeEstimate() {
    setOpenStructure(null)
    setActiveTab('Input Sheet')
    setInputs(emptyInputs)
    setSavedMeta(null)
    setSaveMessage(null)
    setReload((value) => value + 1)
  }

  async function saveDraft() {
    if (!openStructure) return

    setSaving(true)
    setSaveMessage(null)

    try {
      // Cost at the SOR rates of this moment (null if not complete yet).
      const grandTotal =
        openStructure.code === NAALA_TRAINING_CODE
          ? await computeNaalaTrainingTotal(inputs)
          : openStructure.code === STOP_DAM_CODE
          ? await computeStopDamTotal(inputs)
          : openStructure.code === EARTHEN_DAM_CODE
          ? await computeEarthenDamTotal(inputs)
          : openStructure.code === FARM_POND_CODE
          ? await computeFarmPondTotal(inputs)
          : openStructure.code === GABION_CODE
          ? await computeGabionTotal(inputs)
          : openStructure.code === BOULDER_CHECK_CODE
          ? await computeBoulderCheckTotal(inputs)
          : openStructure.code === CONTOUR_TRENCH_CODE
          ? await computeContourTrenchTotal(inputs)
          : openStructure.code === DIVERSION_DRAIN_CODE
            ? await computeDiversionDrainTotal(inputs)
            : openStructure.code === STONE_FARM_BUNDING_CODE
            ? await computeStoneFarmBundingTotal(inputs)
            : openStructure.code === CONTOUR_BUND_CODE
              ? await computeContourBundTotal(inputs)
              : await computeFarmBundingTotal(inputs)

      const response = await fetch(
        savedMeta
          ? `/api/watershed/estimates/${savedMeta.id}`
          : '/api/watershed/estimates',
        {
          method: savedMeta ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            structureCode: openStructure.code,
            locationId,
            ...inputs,
            grandTotal,
          }),
        }
      )

      const saved = await readResponse<SavedEstimate>(response)

      setSavedMeta({
        id: saved.id,
        spsCode: saved.spsCode,
        status: saved.status,
      })
      setSavedSnapshot(JSON.stringify(inputs))
      setSaveMessage({
        ok: true,
        text: `Saved as ${saved.spsCode} (${statusLabels[saved.status] ?? saved.status}). ${
          saved.grandTotal
            ? `Grand Total ₹ ${rupeeText(saved.grandTotal)}.`
            : 'Grand Total not saved yet: complete the Input Sheet and the SOR rates.'
        }`,
      })
    } catch (saveError) {
      setSaveMessage({
        ok: false,
        text:
          saveError instanceof Error
            ? saveError.message
            : 'Unable to save the estimate.',
      })
    } finally {
      setSaving(false)
    }
  }

  // Close the Download menu when the person clicks anywhere else.
  useEffect(() => {
    if (!downloadOpen) return

    const close = () => setDownloadOpen(false)

    window.addEventListener('click', close)

    return () => window.removeEventListener('click', close)
  }, [downloadOpen])

  async function downloadExcel() {
    setDownloadOpen(false)

    setExporting(true)
    setSaveMessage(null)

    try {
      // Loaded only when needed, so the rest of the app stays light.
      const common = await import('../export/excelCommon')

      const data = await common.loadExportData(
        locationId,
        inputs,
        savedMeta?.spsCode ?? '',
        showParticipantLength
      )
      let bytes: Uint8Array

      if (openStructure?.code === NAALA_TRAINING_CODE) {
        const naalaTraining = await import('../export/naalaTrainingExcel')

        bytes = await naalaTraining.buildNaalaTrainingExcel(inputs, data)
      } else if (openStructure?.code === STOP_DAM_CODE) {
        const stopDam = await import('../export/stopDamExcel')

        bytes = await stopDam.buildStopDamExcel(inputs, data)
      } else if (openStructure?.code === EARTHEN_DAM_CODE) {
        const earthenDam = await import('../export/earthenDamExcel')

        bytes = await earthenDam.buildEarthenDamExcel(inputs, data)
      } else if (openStructure?.code === FARM_POND_CODE) {
        const farmPond = await import('../export/farmPondExcel')

        bytes = await farmPond.buildFarmPondExcel(inputs, data)
      } else if (openStructure?.code === GABION_CODE) {
        const gabion = await import('../export/gabionExcel')

        bytes = await gabion.buildGabionExcel(inputs, data)
      } else if (openStructure?.code === BOULDER_CHECK_CODE) {
        const boulderCheck = await import('../export/boulderCheckExcel')

        bytes = await boulderCheck.buildBoulderCheckExcel(inputs, data)
      } else if (openStructure?.code === CONTOUR_TRENCH_CODE) {
        const contourTrench = await import('../export/contourTrenchExcel')

        bytes = await contourTrench.buildContourTrenchExcel(inputs, data)
      } else if (openStructure?.code === DIVERSION_DRAIN_CODE) {
        const drain = await import('../export/diversionDrainExcel')

        bytes = await drain.buildDiversionDrainExcel(inputs, data)
      } else if (openStructure?.code === CONTOUR_BUND_CODE) {
        const contour = await import('../export/contourBundExcel')

        bytes = await contour.buildContourBundExcel(inputs, data)
      } else if (openStructure?.code === STONE_FARM_BUNDING_CODE) {
        const stone = await import('../export/stoneFarmBundingExcel')

        bytes = await stone.buildStoneFarmBundingExcel(inputs, data)
      } else {
        const earthen = await import('../export/earthenExcel')

        bytes = await earthen.buildEarthenFarmBundingExcel(inputs, data)
      }

      common.downloadBytes(
        bytes,
        `${common.safeFileName(`${savedMeta?.spsCode ?? 'Estimate'} ${inputs.workName}`)}.xlsx`
      )
      setSaveMessage({ ok: true, text: 'Excel file downloaded.' })
    } catch (downloadError) {
      setSaveMessage({
        ok: false,
        text:
          downloadError instanceof Error
            ? downloadError.message
            : 'Unable to make the Excel file.',
      })
    } finally {
      setExporting(false)
    }
  }

  const canSave = !savedMeta || savedMeta.status === 'draft'
  const hasUnsavedChanges = JSON.stringify(inputs) !== savedSnapshot

  const saveBar = (
    <div style={saveBarStyle}>
      <button
        type="button"
        style={canSave && !saving ? primaryButtonStyle : primaryDisabledStyle}
        disabled={!canSave || saving}
        onClick={() => void saveDraft()}
      >
        {saving ? 'Saving…' : savedMeta ? 'Save changes' : 'Save Draft'}
      </button>

      <div style={downloadWrapStyle}>
        <button
          type="button"
          style={tabStyle}
          disabled={exporting}
          onClick={(event) => {
            event.stopPropagation()
            setDownloadOpen((open) => !open)
          }}
        >
          {exporting ? 'Making Excel…' : 'Download ▾'}
        </button>

        {downloadOpen && (
          <div style={downloadMenuStyle}>
            <button
              type="button"
              style={downloadItemStyle}
              onClick={() => {
                setDownloadOpen(false)
                window.print()
              }}
            >
              PDF (Print)
            </button>
            <button
              type="button"
              style={downloadItemStyle}
              onClick={() => void downloadExcel()}
            >
              Excel (.xlsx)
            </button>
          </div>
        )}
      </div>

      <span style={badgeStyle}>
        {savedMeta
          ? `${savedMeta.spsCode} · ${statusLabels[savedMeta.status] ?? savedMeta.status}`
          : 'New estimate · not saved yet'}
      </span>

      {!canSave && (
        <span style={mutedStyle}>
          Only a draft can be changed.
        </span>
      )}

      {canSave && hasUnsavedChanges && (
        <span style={unsavedBadgeStyle}>Unsaved changes</span>
      )}

      {saveMessage && (
        <span
          role={saveMessage.ok ? 'status' : 'alert'}
          style={saveMessage.ok ? successTextStyle : errorTextStyle}
        >
          {saveMessage.text}
        </span>
      )}
    </div>
  )

  // ---- Estimate screen with its tabs --------------------------------
  if (openStructure) {
    const isBoulder = openStructure.code === BOULDER_CHECK_CODE
    const isGabion = openStructure.code === GABION_CODE
    const isFarmPond = openStructure.code === FARM_POND_CODE
    const isEarthenDam = openStructure.code === EARTHEN_DAM_CODE
    const isStopDam = openStructure.code === STOP_DAM_CODE
    const isNaala = openStructure.code === NAALA_TRAINING_CODE
    const isContourTrench = openStructure.code === CONTOUR_TRENCH_CODE
    const isDrain = openStructure.code === DIVERSION_DRAIN_CODE
    const isStone = openStructure.code === STONE_FARM_BUNDING_CODE
    const isContour = openStructure.code === CONTOUR_BUND_CODE
    const isFarmBunding = openStructure.code === FARM_BUNDING_CODE

    // Values for the four-line heading shown on every sheet.
    const headingVillage = villages.find(
      (item) => item.id === inputs.villageId
    )
    const headingPanchayat = headingVillage
      ? panchayats.find((item) => item.id === headingVillage.panchayatId)
      : undefined
    const headingProps = {
      estimateNumber: savedMeta?.spsCode ?? '',
      villageName: headingVillage?.name ?? '',
      districtName: headingPanchayat?.districtName ?? '',
    }

    // The print view also prints the Participant List as its last page.
    const printProps = { ...headingProps, participants: inputs.participants }

    // The Input Sheet hands back its own fields; keep the rest as they are.
    const changeInputs = (next: Partial<AllInputs>) =>
      setInputs((current) => ({ ...current, ...next }))

    return (
      <ParticipantLengthContext.Provider value={showParticipantLength}>
      <section aria-label="Estimate" style={containerStyle}>
        <div style={barStyle}>
          <button
            type="button"
            style={secondaryButtonStyle}
            onClick={closeEstimate}
          >
            ← Back to Estimation
          </button>
          <strong>{openStructure.name} Estimate</strong>
          <span style={mutedStyle}>
            {locationName} ({locationSpsCode})
          </span>
        </div>

        {saveBar}

        <nav aria-label="Estimate sheets" style={tabRowStyle}>
          {estimateTabs
            .filter((tab) => tab !== 'Design' || isStopDam)
            .filter((tab) => tab !== 'Drawing' || !isNaala)
            .map((tab) => (
            <button
              key={tab}
              type="button"
              aria-pressed={activeTab === tab}
              style={activeTab === tab ? tabActiveStyle : tabStyle}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
            ))}
        </nav>

        {/* Kept mounted (only hidden) so nothing typed is lost on tab change. */}
        <div hidden={activeTab !== 'Input Sheet'}>
          {isNaala ? (
            <NaalaTrainingInputSheet
              locationId={locationId}
              locationName={locationName}
              locationSpsCode={locationSpsCode}
              inputs={inputs}
              onChange={changeInputs}
              participants={inputs.participants}
              onParticipantsChange={(rows) =>
                changeInputs({ participants: rows })
              }
            />
          ) : isStopDam ? (
            <StopDamInputSheet
              locationId={locationId}
              locationName={locationName}
              locationSpsCode={locationSpsCode}
              inputs={inputs}
              onChange={changeInputs}
           
              participants={inputs.participants}
              onParticipantsChange={(rows) =>
                changeInputs({ participants: rows })
              }
            />
          ) : isEarthenDam ? (
            <EarthenDamInputSheet
              locationId={locationId}
              locationName={locationName}
              locationSpsCode={locationSpsCode}
              inputs={inputs}
              onChange={changeInputs}
           
              participants={inputs.participants}
              onParticipantsChange={(rows) =>
                changeInputs({ participants: rows })
              }
            />
          ) : isFarmPond ? (
            <FarmPondInputSheet
              locationId={locationId}
              locationName={locationName}
              locationSpsCode={locationSpsCode}
              inputs={inputs}
              onChange={changeInputs}
           
              participants={inputs.participants}
              onParticipantsChange={(rows) =>
                changeInputs({ participants: rows })
              }
            />
          ) : isGabion ? (
            <GabionInputSheet
              locationId={locationId}
              locationName={locationName}
              locationSpsCode={locationSpsCode}
              inputs={inputs}
              onChange={changeInputs}
           
              participants={inputs.participants}
              onParticipantsChange={(rows) =>
                changeInputs({ participants: rows })
              }
            />
          ) : isBoulder ? (
            <BoulderCheckInputSheet
              locationId={locationId}
              locationName={locationName}
              locationSpsCode={locationSpsCode}
              inputs={inputs}
              onChange={changeInputs}
           
              participants={inputs.participants}
              onParticipantsChange={(rows) =>
                changeInputs({ participants: rows })
              }
            />
          ) : isContourTrench ? (
            <ContourTrenchInputSheet
              locationId={locationId}
              locationName={locationName}
              locationSpsCode={locationSpsCode}
              inputs={inputs}
              onChange={changeInputs}
           
              participants={inputs.participants}
              onParticipantsChange={(rows) =>
                changeInputs({ participants: rows })
              }
            />
          ) : isDrain ? (
            <DiversionDrainInputSheet
              locationId={locationId}
              locationName={locationName}
              locationSpsCode={locationSpsCode}
              inputs={inputs}
              onChange={changeInputs}
              participants={inputs.participants}
              onParticipantsChange={(rows) =>
                changeInputs({ participants: rows })
              }
            />
          ) : isStone ? (
            <StoneFarmBundingInputSheet
              locationId={locationId}
              locationName={locationName}
              locationSpsCode={locationSpsCode}
              inputs={inputs}
              onChange={changeInputs}
              participants={inputs.participants}
              onParticipantsChange={(rows) =>
                changeInputs({ participants: rows })
              }
            />
          ) : isContour ? (
            <ContourBundInputSheet
              locationId={locationId}
              locationName={locationName}
              locationSpsCode={locationSpsCode}
              inputs={inputs}
              onChange={changeInputs}
              participants={inputs.participants}
              onParticipantsChange={(rows) =>
                changeInputs({ participants: rows })
              }
            />
          ) : (
            <EarthenFarmBundingInputSheet
              locationId={locationId}
              locationName={locationName}
              locationSpsCode={locationSpsCode}
              inputs={inputs}
              onChange={changeInputs}
              participants={inputs.participants}
              onParticipantsChange={(rows) =>
                changeInputs({ participants: rows })
              }
            />
          )}

          {/* Structures on their own tables show Participants as a sub-tab
              inside their own Input Sheet. */}
          {!isStone && !isDrain && !isContour && !isFarmBunding && !isContourTrench && !isBoulder && !isGabion && !isFarmPond && !isEarthenDam && !isStopDam && !isNaala && (
            <ParticipantsEditor
              locationId={locationId}
              rows={inputs.participants}
              totalLength={showParticipantLength ? inputs.totalLength : ''}
              hideLength={!showParticipantLength}
              onChange={(rows) => changeInputs({ participants: rows })}
            />
          )}
        </div>

        {activeTab === 'Input Sheet' && saveBar}

        {activeTab === 'Design' && isStopDam && (
          <StopDamDesign inputs={inputs} {...headingProps} />
        )}

        {activeTab === 'Quantity Sheet' &&
          (isNaala ? (
            <NaalaTrainingQuantitySheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isStopDam ? (
            <StopDamQuantitySheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isEarthenDam ? (
            <EarthenDamQuantitySheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isFarmPond ? (
            <FarmPondQuantitySheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isGabion ? (
            <GabionQuantitySheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isBoulder ? (
            <BoulderCheckQuantitySheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isContourTrench ? (
            <ContourTrenchQuantitySheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isDrain ? (
            <DiversionDrainQuantitySheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isStone ? (
            <StoneFarmBundingQuantitySheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isContour ? (
            <ContourBundQuantitySheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : (
            <EarthenFarmBundingQuantitySheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ))}

        {activeTab === 'Abstract' &&
          (isNaala ? (
            <NaalaTrainingAbstractSheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isStopDam ? (
            <StopDamAbstractSheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isEarthenDam ? (
            <EarthenDamAbstractSheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isFarmPond ? (
            <FarmPondAbstractSheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isGabion ? (
            <GabionAbstractSheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isBoulder ? (
            <BoulderCheckAbstractSheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isContourTrench ? (
            <ContourTrenchAbstractSheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isDrain ? (
            <DiversionDrainAbstract
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isStone ? (
            <StoneFarmBundingAbstractSheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isContour ? (
            <ContourBundAbstractSheet
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : (
            <EarthenFarmBundingAbstract
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ))}

        {activeTab === 'Basic Detail' &&
          (isNaala ? (
            <NaalaTrainingBasicDetail
              inputs={inputs}
              locationId={locationId}
              locationName={locationName}
              {...headingProps}
            />
          ) : isStopDam ? (
            <StopDamBasicDetail
              inputs={inputs}
              locationId={locationId}
              locationName={locationName}
              {...headingProps}
            />
          ) : isEarthenDam ? (
            <EarthenDamBasicDetail
              inputs={inputs}
              locationId={locationId}
              locationName={locationName}
              {...headingProps}
            />
          ) : isFarmPond ? (
            <FarmPondBasicDetail
              inputs={inputs}
              locationId={locationId}
              locationName={locationName}
              {...headingProps}
            />
          ) : isGabion ? (
            <GabionBasicDetail
              inputs={inputs}
              locationId={locationId}
              locationName={locationName}
              {...headingProps}
            />
          ) : isBoulder ? (
            <BoulderCheckBasicDetail
              inputs={inputs}
              locationId={locationId}
              locationName={locationName}
              {...headingProps}
            />
          ) : isContourTrench ? (
            <ContourTrenchBasicDetail
              inputs={inputs}
              locationId={locationId}
              locationName={locationName}
              {...headingProps}
            />
          ) : isDrain ? (
            <DiversionDrainBasicDetail
              inputs={inputs}
              locationId={locationId}
              locationName={locationName}
              {...headingProps}
            />
          ) : isStone ? (
            <StoneFarmBundingBasicDetail
              inputs={inputs}
              locationId={locationId}
              locationName={locationName}
              {...headingProps}
            />
          ) : isContour ? (
            <ContourBundBasicDetail
              inputs={inputs}
              locationId={locationId}
              locationName={locationName}
              {...headingProps}
            />
          ) : (
            <EarthenFarmBundingBasicDetail
              inputs={inputs}
              locationId={locationId}
              locationName={locationName}
              {...headingProps}
            />
          ))}

        {activeTab === 'Drawing' &&
          (isStopDam ? (
            <StopDamDrawing
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isEarthenDam ? (
            <EarthenDamDrawing
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isFarmPond ? (
            <FarmPondDrawing
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isGabion ? (
            <GabionDrawing
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isBoulder ? (
            <BoulderCheckDrawing
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isContourTrench ? (
            <ContourTrenchDrawing
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isDrain ? (
            <DiversionDrainDrawing
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isStone ? (
            <StoneFarmBundingDrawing
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : isContour ? (
            <ContourBundDrawing
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ) : (
            <EarthenFarmBundingDrawing
              inputs={inputs}
              locationName={locationName}
              {...headingProps}
            />
          ))}

        {activeTab === 'Participant List' && (
          <ParticipantListSheet
            locationId={locationId}
            participants={inputs.participants}
            projectName={inputs.projectName}
            workName={inputs.workName}
            {...headingProps}
          />
        )}

        {/* Print / PDF of the whole estimate (invisible on screen). */}
        {isNaala ? (
          <NaalaTrainingPrintView
            inputs={inputs}
            locationId={locationId}
            locationName={locationName}
            {...printProps}
          />
        ) : isStopDam ? (
          <StopDamPrintView
            inputs={inputs}
            locationId={locationId}
            locationName={locationName}
            {...printProps}
          />
        ) : isEarthenDam ? (
          <EarthenDamPrintView
            inputs={inputs}
            locationId={locationId}
            locationName={locationName}
            {...printProps}
          />
        ) : isFarmPond ? (
          <FarmPondPrintView
            inputs={inputs}
            locationId={locationId}
            locationName={locationName}
            {...printProps}
          />
        ) : isGabion ? (
          <GabionPrintView
            inputs={inputs}
            locationId={locationId}
            locationName={locationName}
            {...printProps}
          />
        ) : isBoulder ? (
          <BoulderCheckPrintView
            inputs={inputs}
            locationId={locationId}
            locationName={locationName}
            {...printProps}
          />
        ) : isContourTrench ? (
          <ContourTrenchPrintView
            inputs={inputs}
            locationId={locationId}
            locationName={locationName}
            {...printProps}
          />
        ) : isDrain ? (
          <DiversionDrainPrintView
            inputs={inputs}
            locationId={locationId}
            locationName={locationName}
            {...printProps}
          />
        ) : isStone ? (
          <StoneFarmBundingPrintView
            inputs={inputs}
            locationId={locationId}
            locationName={locationName}
            {...printProps}
          />
        ) : isContour ? (
          <ContourBundPrintView
            inputs={inputs}
            locationId={locationId}
            locationName={locationName}
            {...printProps}
          />
        ) : (
          <EarthenFarmBundingPrintView
            inputs={inputs}
            locationId={locationId}
            locationName={locationName}
            {...printProps}
          />
        )}
      </section>
      </ParticipantLengthContext.Provider>
    )
  }

  // ---- Category and structure selection -----------------------------
  return (
    <section aria-label="Estimation" style={containerStyle}>
      <div style={barStyle}>
        <strong>Estimation</strong>
        <span style={mutedStyle}>
          {locationName} ({locationSpsCode})
        </span>
        <button type="button" style={returnButtonStyle} onClick={onClose}>
          RETURN
        </button>
      </div>

      {loading && <p role="status">Loading…</p>}

      {error && (
        <p role="alert" style={errorStyle}>
          {error}
        </p>
      )}

      {!loading && !error && (
        <>
          <p style={labelStyle}>1. Select structure category</p>
          <div style={rowStyle}>
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-pressed={categoryId === category.id}
                style={
                  categoryId === category.id ? tabActiveStyle : tabStyle
                }
                onClick={() => setCategoryId(category.id)}
              >
                {category.name}
              </button>
            ))}
          </div>

          <p style={labelStyle}>2. Select structure to prepare an estimate</p>
          {structuresInCategory.length === 0 && (
            <p style={mutedStyle}>
              No structures in this category. Add them in Structure Master
              (Admin View → Watershed).
            </p>
          )}

          <div style={rowStyle}>
            {structuresInCategory.map((item) => {
              const ready = estimateReady.has(item.code)

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!ready}
                  title={
                    ready
                      ? 'Prepare an estimate'
                      : 'The estimate for this structure is not available yet'
                  }
                  style={ready ? structureStyle : structureDisabledStyle}
                  onClick={() => startNewEstimate(item)}
                >
                  {item.name}
                  {!ready && <small> (not available yet)</small>}
                </button>
              )
            })}
          </div>

          <p style={labelStyle}>
            {searching
              ? '3. Search results (all categories and structures)'
              : '3. Saved estimates in this category'}
          </p>

          {listError && (
            <p role="alert" style={errorStyle}>
              {listError}
            </p>
          )}

          <div style={tableWrapStyle}>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th style={thStyle}>EST. ID</th>
                  <th style={thStyle}>STRUCTURE</th>
                  <th style={thStyle}>NAME OF WORK</th>
                  <th style={thStyle}>VILLAGE</th>
                  <th style={thStyle}>PANCHAYAT</th>
                  <th style={thStyle}>KHASRA / LANDOWNER</th>
                  <th style={thStyle}>SOR</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>COST (₹)</th>
                  <th style={thStyle}>STATUS</th>
                  <th style={thStyle}>LAST SAVED</th>
                  <th style={thStyle}></th>
                </tr>
              </thead>
              <tbody>
                {shownEstimates.length === 0 && (
                  <tr>
                    <td style={emptyCellStyle} colSpan={11}>
                      {searching
                        ? 'No estimates match this search.'
                        : 'No estimates saved yet in this category.'}
                    </td>
                  </tr>
                )}

                {shownEstimates.map((row, index) => (
                  <tr
                    key={row.id}
                    style={{
                      background: index % 2 === 1 ? '#F1F4F2' : '#FFFFFF',
                    }}
                  >
                    <td style={tdStyle}>{row.spsCode}</td>
                    <td style={tdStyle}>{row.structureName}</td>
                    <td
                      style={{
                        ...tdStyle,
                        whiteSpace: 'normal',
                        minWidth: '200px',
                      }}
                    >
                      {row.workName}
                    </td>
                    <td style={tdStyle}>{row.villageName}</td>
                    <td style={tdStyle}>{row.panchayatName}</td>
                    <td style={tdStyle}>
                      {row.khasraNo
                        ? `${row.khasraNo} — ${row.landOwner ?? ''}`
                        : '—'}
                    </td>
                    <td style={tdStyle}>{row.sorCode}</td>
                    <td
                      style={{
                        ...tdStyle,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {rupeeText(row.grandTotal)}
                    </td>
                    <td style={tdStyle}>
                      {statusLabels[row.status] ?? row.status}
                    </td>
                    <td style={tdStyle}>
                      {new Date(row.updatedAt).toLocaleString('en-IN')}
                    </td>
                    <td style={tdStyle}>
                      <button
                        type="button"
                        style={openButtonStyle}
                        onClick={() => openSavedEstimate(row)}
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={searchRowStyle}>
            <label style={searchLabelStyle}>
              Search Panchayat
              <input
                type="search"
                value={panchayatSearch}
                placeholder="Type Panchayat name"
                onChange={(event) => setPanchayatSearch(event.target.value)}
                style={searchInputStyle}
              />
            </label>

            <label style={searchLabelStyle}>
              Search Village
              <input
                type="search"
                value={villageSearch}
                placeholder="Type Village name"
                onChange={(event) => setVillageSearch(event.target.value)}
                style={searchInputStyle}
              />
            </label>

            <span style={mutedStyle}>
              Showing {shownEstimates.length} of {baseEstimates.length}
            </span>
          </div>
        </>
      )}
    </section>
  )
}

const containerStyle: CSSProperties = {
  marginTop: '8px',
}

const barStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '16px',
  marginBottom: '16px',
}

const labelStyle: CSSProperties = {
  margin: '20px 0 8px',
  fontWeight: 700,
}

const rowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '10px',
}

const mutedStyle: CSSProperties = {
  color: '#64756D',
  fontSize: '14px',
}

const tabRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px',
  marginBottom: '16px',
}

const downloadWrapStyle: CSSProperties = {
  position: 'relative',
  display: 'inline-block',
}

const downloadMenuStyle: CSSProperties = {
  position: 'absolute',
  top: '100%',
  left: 0,
  zIndex: 20,
  marginTop: '4px',
  minWidth: '170px',
  background: '#FFFFFF',
  border: '1px solid #B8C4BE',
  borderRadius: '8px',
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
  overflow: 'hidden',
}

const downloadItemStyle: CSSProperties = {
  display: 'block',
  width: '100%',
  padding: '10px 14px',
  background: '#FFFFFF',
  color: '#173A32',
  border: 'none',
  borderBottom: '1px solid #E3E8E5',
  fontFamily: 'inherit',
  fontSize: '14px',
  textAlign: 'left',
  cursor: 'pointer',
}

const unsavedBadgeStyle: CSSProperties = {
  padding: '4px 10px',
  background: '#FFF1C9',
  color: '#6B4A00',
  border: '1px solid #E8C766',
  borderRadius: '12px',
  fontSize: '13px',
  fontWeight: 600,
}

const tabStyle: CSSProperties = {
  padding: '10px 16px',
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #226C50',
  borderRadius: '8px',
  fontFamily: 'inherit',
  fontSize: '14px',
  fontWeight: 600,
  cursor: 'pointer',
}

const tabActiveStyle: CSSProperties = {
  ...tabStyle,
  background: '#226C50',
  color: '#FFFFFF',
}

const secondaryButtonStyle: CSSProperties = {
  ...tabStyle,
}

const returnButtonStyle: CSSProperties = {
  ...tabStyle,
  background: '#F6C9C9',
  borderColor: '#B24545',
  color: '#10242B',
}

const structureStyle: CSSProperties = {
  ...tabStyle,
  padding: '14px 20px',
  fontSize: '15px',
}

const structureDisabledStyle: CSSProperties = {
  ...structureStyle,
  background: '#EEF1EF',
  color: '#8A968F',
  borderColor: '#C3CCC7',
  cursor: 'not-allowed',
}

const errorStyle: CSSProperties = {
  padding: '12px 14px',
  background: '#FDECEA',
  border: '1px solid #E5A5A0',
  borderRadius: '8px',
  color: '#8A1C14',
}

const saveBarStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '12px 16px',
  margin: '0 0 16px',
}

const primaryButtonStyle: CSSProperties = {
  ...tabActiveStyle,
  padding: '10px 22px',
}

const primaryDisabledStyle: CSSProperties = {
  ...primaryButtonStyle,
  background: '#9DB8AB',
  borderColor: '#9DB8AB',
  cursor: 'not-allowed',
}

const badgeStyle: CSSProperties = {
  padding: '6px 12px',
  background: '#E8F2EB',
  border: '1px solid #B8D3C2',
  borderRadius: '999px',
  fontSize: '13px',
  fontWeight: 700,
}

const successTextStyle: CSSProperties = {
  color: '#1D6B3F',
  fontSize: '14px',
  fontWeight: 700,
}

const errorTextStyle: CSSProperties = {
  color: '#8A1C14',
  fontSize: '14px',
  fontWeight: 700,
}

const tableWrapStyle: CSSProperties = {
  overflowX: 'auto',
  background: '#FFFFFF',
  border: '1px solid #B8C4BE',
}

const tableStyle: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '14px',
}

const thStyle: CSSProperties = {
  padding: '8px 10px',
  textAlign: 'left',
  background: '#E4EAE7',
  borderBottom: '1px solid #8C9A94',
  borderRight: '1px solid #C3CCC7',
  fontSize: '12px',
  whiteSpace: 'nowrap',
}

const tdStyle: CSSProperties = {
  padding: '8px 10px',
  borderBottom: '1px solid #E3E8E5',
  borderRight: '1px solid #E3E8E5',
  verticalAlign: 'top',
  whiteSpace: 'nowrap',
}

const searchRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'flex-end',
  gap: '12px 20px',
  marginTop: '12px',
}

const searchLabelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
  fontSize: '13px',
  fontWeight: 600,
}

const searchInputStyle: CSSProperties = {
  minWidth: '220px',
  padding: '9px 12px',
  border: '1px solid #B8C4BE',
  borderRadius: '8px',
  fontFamily: 'inherit',
  fontSize: '14px',
}

const emptyCellStyle: CSSProperties = {
  padding: '20px',
  color: '#64756D',
  textAlign: 'center',
}

const openButtonStyle: CSSProperties = {
  ...tabStyle,
  padding: '6px 14px',
}