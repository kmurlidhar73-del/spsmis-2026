import ApprovalPanel from './ApprovalPanel'
import {
  SanctionContext,
  emptySanction,
  fundingRows,
  sanctionLine,
  type SanctionInfo,
} from '../components/SanctionContext'
import { useEffect, useRef, useState } from 'react'
import type { ComponentType, CSSProperties } from 'react'
import EarthenFarmBundingInputSheet from '../activities/earthen-farm-bunding/EarthenFarmBundingInputSheet'
import EarthenFarmBundingQuantitySheet from '../activities/earthen-farm-bunding/EarthenFarmBundingQuantitySheet'
import EarthenFarmBundingAbstract from '../activities/earthen-farm-bunding/EarthenFarmBundingAbstract'
import EarthenFarmBundingBasicDetail from '../activities/earthen-farm-bunding/EarthenFarmBundingBasicDetail'
import EarthenFarmBundingDrawing from '../activities/earthen-farm-bunding/EarthenFarmBundingDrawing'
import {
  StandardFilterBar,
  emptyStandardFilters,
  matchesStandardFilters,
  type StandardFilters,
} from '../../common/FindStructure'
import {
  downloadSanctionLetters,
  type LetterType,
} from '../../common/SanctionLetters'
import EarthenFarmBundingPrintView from '../activities/earthen-farm-bunding/EarthenFarmBundingPrintView'
import { computeFarmBundingTotal } from '../activities/earthen-farm-bunding/farmBundingTotal'
import { emptyContourBundInputs } from '../activities/contour-bund/contourBundInputs'
import type { ContourBundInputs } from '../activities/contour-bund/contourBundInputs'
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
import PlantationInputSheet from '../activities/plantation/PlantationInputSheet'
import GrassDevelopmentInputSheet from '../activities/grass-development/GrassDevelopmentInputSheet'
import { emptyGrassDevelopmentInputs } from '../activities/grass-development/grassDevelopmentInputs'
import type { GrassDevelopmentInputs } from '../activities/grass-development/grassDevelopmentInputs'
import VegetablesInputSheet from '../activities/vegetables/VegetablesInputSheet'
import { emptyVegetablesInputs } from '../activities/vegetables/vegetablesInputs'
import type { VegetablesInputs } from '../activities/vegetables/vegetablesInputs'
import UndergroundDykeInputSheet from '../activities/underground-dyke/UndergroundDykeInputSheet'
import { emptyUndergroundDykeInputs } from '../activities/underground-dyke/undergroundDykeInputs'
import type { UndergroundDykeInputs } from '../activities/underground-dyke/undergroundDykeInputs'
import DohaInputSheet from '../activities/doha/DohaInputSheet'
import { emptyDohaInputs } from '../activities/doha/dohaInputs'
import type { DohaInputs } from '../activities/doha/dohaInputs'
import CentralExitInputSheet from '../activities/central-exit/CentralExitInputSheet'
import { emptyCentralExitInputs } from '../activities/central-exit/centralExitInputs'
import type { CentralExitInputs } from '../activities/central-exit/centralExitInputs'
import GroundWaterManagementInputSheet from '../activities/ground-water-management/GroundWaterManagementInputSheet'
import { emptyGroundWaterManagementInputs } from '../activities/ground-water-management/groundWaterManagementInputs'
import type { GroundWaterManagementInputs } from '../activities/ground-water-management/groundWaterManagementInputs'
import RenovationInputSheet from '../activities/renovation/RenovationInputSheet'
import OtherStructureInputSheet from '../activities/other-structure/OtherStructureInputSheet'
import IrrigationManagementInputSheet from '../activities/irrigation-management/IrrigationManagementInputSheet'
import { emptyIrrigationManagementInputs } from '../activities/irrigation-management/irrigationManagementInputs'
import type { IrrigationManagementInputs } from '../activities/irrigation-management/irrigationManagementInputs'
import { emptyPlantationInputs } from '../activities/plantation/plantationInputs'
import type { PlantationInputs } from '../activities/plantation/plantationInputs'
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
//   2. Choose a structure (for example Earthen Farm Bunding). The saved
//      estimates of THAT structure are listed (nothing is listed at
//      category level); Open edits one, Add New starts a new one.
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
  ContourBundInputs &
  GabionInputs &
  FarmPondInputs &
  EarthenDamInputs &
  StopDamInputs &
  NaalaTrainingInputs &
  BoulderCheckInputs &
  ContourTrenchInputs &
  DiversionDrainInputs &
  StoneFarmBundingInputs &
  PlantationInputs &
  GrassDevelopmentInputs &
  VegetablesInputs &
  UndergroundDykeInputs &
  CentralExitInputs &
  DohaInputs &
  GroundWaterManagementInputs &
  IrrigationManagementInputs &
  {
    // Participant List rows (every structure).
    participants: ParticipantRow[]
  }

const emptyInputs: AllInputs = {
  ...emptyFarmBundingInputs,
  ...emptyContourBundInputs,
  ...emptyDiversionDrainInputs,
  ...emptyStoneFarmBundingInputs,
  ...emptyContourTrenchInputs,
  ...emptyBoulderCheckInputs,
  ...emptyGabionInputs,
  ...emptyFarmPondInputs,
  ...emptyEarthenDamInputs,
  ...emptyStopDamInputs,
  ...emptyNaalaTrainingInputs,
  ...emptyPlantationInputs,
  ...emptyGrassDevelopmentInputs,
  ...emptyVegetablesInputs,
  ...emptyUndergroundDykeInputs,
  ...emptyCentralExitInputs,
  ...emptyDohaInputs,
  ...emptyGroundWaterManagementInputs,
  ...emptyIrrigationManagementInputs,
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

// Simple structures: no calculation sheets. The person types the Estimated
// Amount; it is saved as the Grand Total. Add the next simple structure's
// code here (and its own folder under activities/).
const PLANTATION_CODE = '206'
const GRASS_DEVELOPMENT_CODE = '207'
const VEGETABLES_CODE = '208'
const UNDERGROUND_DYKE_CODE = '102'
const CENTRAL_EXIT_CODE = '104'
const DOHA_CODE = '212'
const GROUND_WATER_CODE = '401'
const IRRIGATION_MGMT_CODE = '402'
const RENOVATION_CODE = '701'
const OTHER_STRUCTURE_CODE = '301'
const SIMPLE_CODES = new Set([
  PLANTATION_CODE,
  GRASS_DEVELOPMENT_CODE,
  VEGETABLES_CODE,
  UNDERGROUND_DYKE_CODE,
  CENTRAL_EXIT_CODE,
  DOHA_CODE,
  GROUND_WATER_CODE,
  IRRIGATION_MGMT_CODE,
  RENOVATION_CODE,
  OTHER_STRUCTURE_CODE,
])

type SimpleSheetProps = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: AllInputs
  onChange: (next: Partial<AllInputs>) => void
  participants: ParticipantRow[]
  onParticipantsChange: (rows: ParticipantRow[]) => void
}

// The Input Sheet of every simple structure, by structure code.
const SIMPLE_SHEETS = {
  [PLANTATION_CODE]: PlantationInputSheet,
  [GRASS_DEVELOPMENT_CODE]: GrassDevelopmentInputSheet,
  [VEGETABLES_CODE]: VegetablesInputSheet,
  [UNDERGROUND_DYKE_CODE]: UndergroundDykeInputSheet,
  [CENTRAL_EXIT_CODE]: CentralExitInputSheet,
  [DOHA_CODE]: DohaInputSheet,
  [GROUND_WATER_CODE]: GroundWaterManagementInputSheet,
  [IRRIGATION_MGMT_CODE]: IrrigationManagementInputSheet,
  [RENOVATION_CODE]: RenovationInputSheet,
  [OTHER_STRUCTURE_CODE]: OtherStructureInputSheet,
} as unknown as Record<string, ComponentType<SimpleSheetProps>>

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
  sanctionNumber: string | null
  superseded?: boolean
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
  // "Pending for me" opens this estimate straight away.
  openEstimateId?: string
  // Open that estimate and start its PDF (print window) as soon as it is
  // ready. Used by the Reports screen.
  autoPrint?: boolean
  // View only: the estimate opens read only (used by Structure Entry >
  // View Estimate). Save, Add New and the approval buttons are hidden; the
  // Download menu and the sheets still work. Closing returns to the caller.
  viewOnly?: boolean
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
  PLANTATION_CODE,
  GRASS_DEVELOPMENT_CODE,
  VEGETABLES_CODE,
  UNDERGROUND_DYKE_CODE,
  CENTRAL_EXIT_CODE,
  DOHA_CODE,
  GROUND_WATER_CODE,
  IRRIGATION_MGMT_CODE,
  RENOVATION_CODE,
  OTHER_STRUCTURE_CODE,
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
  pending_competent_authority: 'Sent to Competent Authority',
  approved_by_competent_authority: 'Approved by Competent Authority',
  cancelled: 'Cancelled',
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

  // Simple structures keep the Estimated Amount as the Grand Total.
  if (SIMPLE_CODES.has(row.structureCode)) {
    next.estimatedAmount = row.grandTotal ?? ''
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
  openEstimateId,
  autoPrint = false,
  viewOnly = false,
  onClose,
}: Props) {
  const [categories, setCategories] = useState<Category[]>([])
  const [structures, setStructures] = useState<Structure[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [categoryId, setCategoryId] = useState('')
  const [openStructure, setOpenStructure] = useState<Structure | null>(null)
  // The structure whose saved estimates are listed on the selection page.
  const [listStructure, setListStructure] = useState<Structure | null>(null)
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
  const [filters, setFilters] =
    useState<StandardFilters>(emptyStandardFilters)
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

  // Sanction number and dates of the open estimate (read only).
  const [sanction, setSanction] = useState<SanctionInfo>(emptySanction)

  useEffect(() => {
    if (!savedMeta) {
      setSanction(emptySanction)
      return
    }

    let cancelled = false

    fetch(`/api/watershed/estimates/${encodeURIComponent(savedMeta.id)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((row) => {
        if (cancelled || !row) return

        setSanction({
          estimateCode: row.spsCode ?? '',
          sanctionNumber: row.sanctionNumber ?? '',
          technicalSanctionAt: row.technicalSanctionAt ?? null,
          administrativeSanctionAt: row.administrativeSanctionAt ?? null,
          competentApprovalAt: row.competentApprovalAt ?? null,
          status: row.status ?? '',
          grandTotal: row.grandTotal ?? null,
          coProjectName: row.coProjectName ?? '',
          coFunderName: row.coFunderName ?? '',
          coFundAmount: row.coFundAmount ?? null,
          communityContribution: row.communityContribution || null,
        })
      })
      .catch(() => setSanction(emptySanction))

    return () => {
      cancelled = true
    }
  }, [savedMeta?.id, savedMeta?.status, savedSnapshot])

  // Who is signed in: only the Program Officer prepares estimates.
  const [roleCode, setRoleCode] = useState('')
  const autoOpened = useRef(false)
  const autoPrinted = useRef(false)

  useEffect(() => {
    fetch('/api/auth/me')
      .then((response) => (response.ok ? response.json() : null))
      .then((me) => setRoleCode(me?.roleCode ?? ''))
      .catch(() => setRoleCode(''))
  }, [])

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

  // View only: when the person closes the estimate, return to the caller.
  const viewOpened = useRef(false)

  useEffect(() => {
    if (!viewOnly) return

    if (openStructure) {
      viewOpened.current = true
    } else if (viewOpened.current) {
      viewOpened.current = false
      onClose()
    }
    // onClose only changes screens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewOnly, openStructure])

  // Open the estimate chosen in "Pending for me".
  useEffect(() => {
    if (!openEstimateId || autoOpened.current) return
    if (structures.length === 0 || estimates.length === 0) return

    const row = estimates.find((item) => item.id === openEstimateId)

    if (!row) return

    autoOpened.current = true
    openSavedEstimate(row)
    // openSavedEstimate only reads the values above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openEstimateId, structures, estimates])

  // Reports -> Estimate (PDF): once the estimate and its sanction details
  // are on the screen, open the print window ("Save as PDF" there).
  useEffect(() => {
    if (!autoPrint || autoPrinted.current) return
    if (!openStructure || !savedMeta || sanction.estimateCode === '') return

    autoPrinted.current = true

    if (SIMPLE_CODES.has(openStructure.code)) {
      setSaveMessage({
        ok: false,
        text: 'This structure has no estimate pages to print.',
      })
      return
    }

    // After the print window closes, go back to Reports.
    window.addEventListener('afterprint', () => onClose(), { once: true })
    window.setTimeout(() => window.print(), 700)
    // onClose only changes screens; it is read once, when printing starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrint, openStructure, savedMeta, sanction.estimateCode])

  const structuresInCategory = structures
    .filter((item) => item.categoryId === categoryId)
    .sort((a, b) => a.code.localeCompare(b.code))

  // The list belongs to ONE structure: nothing is listed until a structure is
  // chosen, and then only that structure's saved estimates are shown.
  // The search boxes narrow that list by part of a Panchayat or Village name.
  const baseEstimates = listStructure
    ? estimates.filter((row) => row.structureCode === listStructure.code)
    : []
  const shownEstimates = baseEstimates.filter((row) =>
    matchesStandardFilters(row, filters)
  )
  const panchayatOptions = [
    ...new Set(baseEstimates.map((row) => row.panchayatName)),
  ].sort((a, b) => a.localeCompare(b))
  const villageOptions = [
    ...new Set(baseEstimates.map((row) => row.villageName)),
  ].sort((a, b) => a.localeCompare(b))

  function chooseCategory(id: string) {
    setCategoryId(id)
    setListStructure(null)
    setFilters(emptyStandardFilters)
  }

  function chooseStructure(structure: Structure) {
    setListStructure(structure)
    setFilters(emptyStandardFilters)
  }

  // A new estimate starts with the Wage rate last used at this Location
  // (the person can change it).
  async function startNewEstimate(structure: Structure) {
    let wageRate = ''

    try {
      const response = await fetch(
        `/api/watershed/estimates/last-wage-rate?locationId=${encodeURIComponent(locationId)}`
      )

      if (response.ok) {
        const data = await response.json()
        wageRate = typeof data?.wageRate === 'string' ? data.wageRate : ''
      }
    } catch {
      wageRate = ''
    }

    const fresh = { ...emptyInputs, wageRate }

    setInputs(fresh)
    setSavedSnapshot(JSON.stringify(fresh))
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
        SIMPLE_CODES.has(openStructure.code)
          ? inputs.estimatedAmount.trim() === ''
            ? null
            : Number(inputs.estimatedAmount)
          : openStructure.code === NAALA_TRAINING_CODE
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

  // Program Officer: make "Revised N" of the open, fully approved estimate.
  // The revision starts as a copy of it (saved as a new Draft) and opens.
  async function reviseEstimate() {
    if (!savedMeta || !openStructure) return

    const response = await fetch(
      `/api/watershed/estimates/${encodeURIComponent(savedMeta.id)}`
    )
    const row = await readResponse<SavedEstimate>(response)

    const created = await readResponse<SavedEstimate>(
      await fetch('/api/watershed/estimates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structureCode: openStructure.code,
          locationId,
          ...pickInputs(row),
          grandTotal: row.grandTotal,
          revisionOf: savedMeta.id,
        }),
      })
    )

    const opened = pickInputs(created)

    setInputs(opened)
    setSavedSnapshot(JSON.stringify(opened))
    setSavedMeta({
      id: created.id,
      spsCode: created.spsCode,
      status: created.status,
    })
    setSaveMessage({
      ok: true,
      text: `${created.spsCode} created as a Draft. Make the changes, Save, then Submit for approval.`,
    })
    setActiveTab('Input Sheet')
    setReload((value) => value + 1)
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
        showParticipantLength,
        {
          technical: sanctionLine(sanction, 'technical'),
          administrative: sanctionLine(sanction, 'administrative'),
          funding: fundingRows(sanction),
        }
      )
      let bytes: Uint8Array

      if (SIMPLE_CODES.has(openStructure?.code ?? '')) {
        const simple = await import('../export/simpleExcel')

        bytes = await simple.buildSimpleExcel(inputs, data)
      } else if (openStructure?.code === NAALA_TRAINING_CODE) {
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

  async function downloadLetter(type: LetterType) {
    setDownloadOpen(false)

    if (!savedMeta) return

    setSaveMessage(null)
    setExporting(true)

    const result = await downloadSanctionLetters(type, [savedMeta.id])

    setExporting(false)
    setSaveMessage({ ok: result.ok, text: result.message })
  }

  const isOfficer = roleCode === 'PROGRAM_OFFICER'
  const canSave =
    !viewOnly &&
    isOfficer &&
    (!savedMeta ||
      savedMeta.status === 'draft' ||
      savedMeta.status === 'submitted')
  const hasUnsavedChanges = JSON.stringify(inputs) !== savedSnapshot

  // "Add New" in the header of an open estimate: a new blank estimate of the
  // same structure.
  function addNewOfSameStructure() {
    if (!openStructure) return

    if (
      hasUnsavedChanges &&
      !window.confirm(
        'This estimate has unsaved changes. Start a new estimate without saving them?'
      )
    ) {
      return
    }

    void startNewEstimate(openStructure)
  }

  const saveBar = (
    <div style={saveBarStyle}>
      {!viewOnly && (
        <button
          type="button"
          style={canSave && !saving ? primaryButtonStyle : primaryDisabledStyle}
          disabled={!canSave || saving}
          onClick={() => void saveDraft()}
        >
          {saving ? 'Saving…' : savedMeta ? 'Save changes' : 'Save Draft'}
        </button>
      )}

      {!viewOnly && (
        <button
          type="button"
          style={tabStyle}
          disabled={saving}
          onClick={addNewOfSameStructure}
        >
          + Add New
        </button>
      )}

      {(savedMeta || !SIMPLE_CODES.has(openStructure?.code ?? '')) && (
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
            {!SIMPLE_CODES.has(openStructure?.code ?? '') && (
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
            )}
            <button
              type="button"
              style={downloadItemStyle}
              onClick={() => void downloadExcel()}
            >
              Excel (.xlsx)
            </button>
            {savedMeta && sanction.technicalSanctionAt && (
              <button
                type="button"
                style={downloadItemStyle}
                onClick={() => void downloadLetter('ts')}
              >
                Technical Sanction (PDF)
              </button>
            )}
            {savedMeta && sanction.administrativeSanctionAt && (
              <button
                type="button"
                style={downloadItemStyle}
                onClick={() => void downloadLetter('as')}
              >
                Administrative Sanction (PDF)
              </button>
            )}
          </div>
        )}
      </div>
      )}

      <span style={badgeStyle}>
        {savedMeta
          ? `${savedMeta.spsCode} · ${statusLabels[savedMeta.status] ?? savedMeta.status}`
          : 'New estimate · not saved yet'}
      </span>

      {!canSave && (
        <span style={mutedStyle}>
          {viewOnly
            ? 'View only. Use Download for a copy.'
            : !isOfficer
            ? 'Only the Program Officer can change an estimate.'
            : 'This estimate is approved or cancelled, so it cannot be changed.'}
        </span>
      )}

      {canSave && savedMeta?.status === 'submitted' && (
        <span style={mutedStyle}>
          If you change a submitted estimate it goes back to Draft and must
          be sent again.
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

      {savedMeta && !viewOnly && (
        <ApprovalPanel
          key={savedMeta.id}
          estimateId={savedMeta.id}
          status={savedMeta.status}
          onRevise={reviseEstimate}
          onChanged={(newStatus) => {
            setReload((count) => count + 1)

            if (newStatus === null) {
              closeEstimate()
            } else {
              setSavedMeta({ ...savedMeta, status: newStatus })

              // Project / Funder may have changed with the AS: reload.
              fetch(`/api/watershed/estimates/${savedMeta.id}`)
                .then((response) => (response.ok ? response.json() : null))
                .then((row) => {
                  if (!row) return

                  const refreshed = pickInputs(row as SavedEstimate)

                  setInputs(refreshed)
                  setSavedSnapshot(JSON.stringify(refreshed))
                })
                .catch(() => null)
            }
          }}
        />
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
    const isSimple = SIMPLE_CODES.has(openStructure.code)
    const SimpleInputSheet = SIMPLE_SHEETS[openStructure.code]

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
      <SanctionContext.Provider value={sanction}>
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
            .filter(
              (tab) =>
                !isSimple || tab === 'Input Sheet' || tab === 'Participant List'
            )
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
          {isSimple ? (
            <SimpleInputSheet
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
          ) : isNaala ? (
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
          {!isSimple && !isStone && !isDrain && !isContour && !isFarmBunding && !isContourTrench && !isBoulder && !isGabion && !isFarmPond && !isEarthenDam && !isStopDam && !isNaala && (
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
        {isSimple ? null : isNaala ? (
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
      </SanctionContext.Provider>
      </ParticipantLengthContext.Provider>
    )
  }

  // ---- Category and structure selection -----------------------------
  return (
    <section aria-label="Estimation" style={containerStyle}>
      <div style={barStyle}>
        {listStructure && (
          <button
            type="button"
            style={secondaryButtonStyle}
            onClick={() => setListStructure(null)}
          >
            ← BACK
          </button>
        )}
        <strong>Estimation</strong>
        <span style={mutedStyle}>
          {locationName} ({locationSpsCode})
        </span>
        {listStructure && (
          <button
            type="button"
            style={primaryButtonStyle}
            onClick={() => void startNewEstimate(listStructure)}
          >
            + Add New
          </button>
        )}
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
                onClick={() => chooseCategory(category.id)}
              >
                {category.name}
              </button>
            ))}
          </div>

          <p style={labelStyle}>2. Select structure</p>
          {structuresInCategory.length === 0 && (
            <p style={mutedStyle}>
              No structures in this category. Add them in Structure Master
              (Admin View → Watershed).
            </p>
          )}

          <div style={rowStyle}>
            {structuresInCategory.map((item) => {
              const ready = estimateReady.has(item.code)
              const chosen = listStructure?.id === item.id

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!ready}
                  aria-pressed={chosen}
                  title={
                    ready
                      ? 'Show the saved estimates of this structure'
                      : 'The estimate for this structure is not available yet'
                  }
                  style={
                    !ready
                      ? structureDisabledStyle
                      : chosen
                        ? structureChosenStyle
                        : structureStyle
                  }
                  onClick={() => chooseStructure(item)}
                >
                  {item.name}
                  {!ready && <small> (not available yet)</small>}
                </button>
              )
            })}
          </div>

          {listStructure ? (
            <>
            <p style={labelStyle}>
              3. Saved estimates of {listStructure.name}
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
                    <th style={thStyle}>SANCTION NO.</th>
                    <th style={thStyle}>LAST SAVED</th>
                    <th style={thStyle}></th>
                  </tr>
                </thead>
                <tbody>
                  {shownEstimates.length === 0 && (
                    <tr>
                      <td style={emptyCellStyle} colSpan={12}>
                        {baseEstimates.length > 0
                          ? 'No estimates match this search.'
                          : 'No estimates saved yet for this structure.'}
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
                      <td style={tdStyle}>
                        {row.spsCode}
                        {row.superseded && (
                          <div style={{ color: '#64756D', fontSize: '12px' }}>
                            Replaced by a later revision
                          </div>
                        )}
                      </td>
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
                      <td style={tdStyle}>{row.sanctionNumber ?? ''}</td>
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
              <StandardFilterBar
                values={filters}
                onChange={setFilters}
                panchayatOptions={panchayatOptions}
                villageOptions={villageOptions}
              />

              <span style={mutedStyle}>
                Showing {shownEstimates.length} of {baseEstimates.length}
              </span>
            </div>
            </>
          ) : (
            structuresInCategory.length > 0 && (
              <p style={mutedStyle}>
                Select a structure to see its saved estimates.
              </p>
            )
          )}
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

const structureChosenStyle: CSSProperties = {
  ...structureStyle,
  background: '#226C50',
  color: '#FFFFFF',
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

const emptyCellStyle: CSSProperties = {
  padding: '20px',
  color: '#64756D',
  textAlign: 'center',
}

const openButtonStyle: CSSProperties = {
  ...tabStyle,
  padding: '6px 14px',
}