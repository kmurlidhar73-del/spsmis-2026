import { useContext, useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { CommonInputs } from './commonInputs'
import {
  SanctionContext,
  coFundLine,
  coFunderLine,
  estimatedCostLine,
  fundingShown,
  projectCostLine,
} from './SanctionContext'
import {
  labourNumbers,
  personDaysText,
  rupeeText,
} from './labourCost'
import {
  NumberField,
  ReadOnly,
  SelectField,
  TextField,
  errorStyle,
  gridStyle,
  legendStyle,
  problemListStyle,
  sectionStyle,
} from './InputFields'

// =====================================================================
// Input Sheet sub-tab: Basic Information (common table).
//
// ONE screen shared by every structure that is on its own tables: the
// boxes are the same for all structures. Each structure has a thin file
// that passes its own Inputs and a short `idPrefix` (used in the box ids),
// for example StoneFarmBundingBasicInformation.tsx. If one structure ever
// needs an extra basic box, add it in that structure's own file.
//
// Village, Khasra, Funding Agency and SOR are chosen from the masters.
// Panchayat, Block and Landowner fill in automatically and cannot be
// edited. These values are saved in the common table watershed_estimates.
//
//   1. Types and helpers
//   2. Loading the master lists
//   3. Choosing village and SOR
//   4. Checks shown while typing
//   5. Screen
// =====================================================================

// ---- Sanction rows (read only) --------------------------------------
function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString('en-IN') : ''
}

// Technical and Administrative Sanction share ONE number; the date is not
// shown here (it stays in the sanction letters).
function sanctionText(
  date: string | null,
  sanction: { sanctionNumber: string }
) {
  if (!date || !sanction.sanctionNumber) return 'Not given yet'

  return sanction.sanctionNumber
}

// ---- 1. Types and helpers -------------------------------------------

type Village = {
  id: string
  name: string
  panchayatId: string
}

type Panchayat = {
  id: string
  name: string
  districtId: string
  districtName: string
  blockName: string
}

type LandRecord = {
  id: string
  villageId: string
  landType: string
  khasraNo: string | null
  landOwner: string
}

type Funder = {
  id: string
  name: string
}

type ProjectOption = {
  id: string
  spsCode: string
  name: string
  funderId: string
  funderName: string
  villageIds: string[]
}

type Sor = {
  id: string
  spsCode: string
  appliedDate: string
  districtId: string
  taskCount: number
}

type Props<T extends CommonInputs> = {
  idPrefix: string
  // Values that must be emptied when the village or the SOR is changed,
  // because they depend on the SOR (for example the transportation task:
  // `{ transportTaskId: '' }`).
  resetWhenSorChanges?: Partial<T>
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: T
  onChange: (next: T) => void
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

function toNumber(value: string): number | null {
  if (value.trim() === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

export default function BasicInformation<T extends CommonInputs>({
  idPrefix,
  resetWhenSorChanges,
  locationId,
  locationName,
  locationSpsCode,
  inputs,
  onChange,
}: Props<T>) {
  const [villages, setVillages] = useState<Village[]>([])
  const [panchayats, setPanchayats] = useState<Panchayat[]>([])
  const [landRecords, setLandRecords] = useState<LandRecord[]>([])
  const [funders, setFunders] = useState<Funder[]>([])
  const [sors, setSors] = useState<Sor[]>([])
  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [pickingProject, setPickingProject] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // ---- 2. Loading the master lists -----------------------------------
  useEffect(() => {
    const controller = new AbortController()
    const location = encodeURIComponent(locationId)

    async function load() {
      const get = <T,>(url: string) =>
        fetch(url, { signal: controller.signal }).then((response) =>
          readResponse<T>(response)
        )

      try {
        const [
          villageRows,
          panchayatRows,
          landRows,
          funderRows,
          sorRows,
          projectRows,
        ] = await Promise.all([
          get<Village[]>(`/api/locations/${location}/villages`),
          get<Panchayat[]>(`/api/locations/${location}/panchayats`),
          get<LandRecord[]>(
            `/api/watershed/land-records?locationId=${location}`
          ),
          get<Funder[]>('/api/funders'),
          get<Sor[]>('/api/watershed/sor-entries'),
          get<ProjectOption[]>(
            `/api/watershed/projects/for-location/${location}`
          ),
        ])

        if (controller.signal.aborted) return

        setVillages(villageRows)
        setPanchayats(panchayatRows)
        setLandRecords(landRows)
        setFunders(funderRows)
        setSors(sorRows)
        setProjects(projectRows)
      } catch (loadError) {
        if (controller.signal.aborted) return

        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load the Basic Information lists.'
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()

    return () => controller.abort()
  }, [locationId])

  const sanction = useContext(SanctionContext)
  const project = projects.find((item) => item.id === inputs.projectId)

  // With a Project chosen, only the villages chosen for it are offered.
  const villageChoices = project
    ? villages.filter((item) => project.villageIds.includes(item.id))
    : villages

  const village = villages.find((item) => item.id === inputs.villageId)
  const panchayat = village
    ? panchayats.find((item) => item.id === village.panchayatId)
    : undefined

  const khasraList = landRecords.filter(
    (item) =>
      item.villageId === inputs.villageId &&
      item.landType !== 'forest' &&
      item.khasraNo
  )

  const landRecord = khasraList.find(
    (item) => item.id === inputs.landRecordId
  )

  // SORs are per District: show only the District of the chosen village.
  const districtSors = panchayat
    ? sors.filter((item) => item.districtId === panchayat.districtId)
    : []

  function set(key: keyof CommonInputs, value: string) {
    onChange({ ...inputs, [key]: value })
  }

  // ---- 3. Choosing village and SOR -----------------------------------
  function chooseVillage(villageId: string) {
    const chosen = villages.find((item) => item.id === villageId)
    const chosenPanchayat = chosen
      ? panchayats.find((item) => item.id === chosen.panchayatId)
      : undefined

    // Default SOR: the latest one already applied for this District.
    const today = new Date().toLocaleDateString('en-CA')
    const options = chosenPanchayat
      ? sors.filter((item) => item.districtId === chosenPanchayat.districtId)
      : []
    const defaultSor =
      options.find((item) => item.appliedDate <= today) ?? options[0]

    onChange({
      ...inputs,
      villageId,
      landRecordId: '',
      sorId: defaultSor?.id ?? '',
      ...resetWhenSorChanges,
    })
  }

  // The Funder and the project name come from the Project. A village that
  // is not one of the Project's villages is cleared.
  function chooseProject(chosen: ProjectOption | null) {
    setPickingProject(false)

    if (!chosen) {
      onChange({ ...inputs, projectId: '' })
      return
    }

    const keepVillage = chosen.villageIds.includes(inputs.villageId)

    onChange({
      ...inputs,
      projectId: chosen.id,
      projectName: chosen.name,
      funderId: chosen.funderId,
      ...(keepVillage
        ? {}
        : { villageId: '', landRecordId: '', sorId: '', ...resetWhenSorChanges }),
    })
  }

  function chooseSor(sorId: string) {
    onChange({ ...inputs, sorId, ...resetWhenSorChanges })
  }

  // ---- 4. Checks shown while typing ----------------------------------
  const problems: string[] = []

  const latitude = toNumber(inputs.latitude)
  const longitude = toNumber(inputs.longitude)

  if (latitude !== null && (latitude < -90 || latitude > 90)) {
    problems.push('Latitude must be between -90 and 90 (decimal degrees).')
  }

  if (longitude !== null && (longitude < -180 || longitude > 180)) {
    problems.push('Longitude must be between -180 and 180 (decimal degrees).')
  }

  // Material cost and Person days are calculated here, never typed.
  const estimated = sanction.grandTotal ? Number(sanction.grandTotal) : null
  const labourResult = labourNumbers(
    inputs.labourCost,
    inputs.wageRate,
    estimated,
    inputs.skilledLabourCost,
    inputs.skilledWageRate
  )

  if (
    labourResult.labour !== null &&
    estimated !== null &&
    labourResult.labour > estimated
  ) {
    problems.push('Labour cost cannot be more than the Estimated cost.')
  }

  if (
    labourResult.skilled !== null &&
    estimated !== null &&
    (labourResult.labour ?? 0) + labourResult.skilled > estimated
  ) {
    problems.push(
      'Labour cost and Skilled labour cost together cannot be more than the Estimated cost.'
    )
  }

  if (labourResult.skilledWage !== null && labourResult.skilledWage <= 0) {
    problems.push('Skilled wage rate must be more than 0.')
  }

  const community = toNumber(inputs.communityContribution)

  if (community !== null && estimated !== null && community >= estimated) {
    problems.push('Community contribution must be less than the Estimated cost.')
  }

  if (labourResult.wage !== null && labourResult.wage <= 0) {
    problems.push('Wage rate must be more than 0.')
  }

  // ---- 5. Screen -----------------------------------------------------
  if (loading) return <p role="status">Loading Basic Information…</p>

  return (
    <div>
      {error && (
        <p role="alert" style={errorStyle}>
          {error}
        </p>
      )}

      <fieldset style={sectionStyle}>
        <legend style={legendStyle}>Basic Information</legend>
        <div style={gridStyle}>
          <TextField
            id={`${idPrefix}-work`}
            label="Name of work"
            value={inputs.workName}
            onChange={(value) => set('workName', value)}
          />
          {projects.length > 0 || inputs.projectId ? (
            <div>
              <label style={projectLabelStyle}>Project</label>
              <button
                type="button"
                id={`${idPrefix}-project`}
                style={projectButtonStyle}
                onClick={() => setPickingProject(true)}
              >
                {project
                  ? `${project.spsCode} — ${project.name}`
                  : inputs.projectName
                    ? `${inputs.projectName} (not linked)`
                    : 'Select Project…'}
              </button>
            </div>
          ) : (
            <TextField
              id={`${idPrefix}-project`}
              label="Project"
              value={inputs.projectName}
              onChange={(value) => set('projectName', value)}
            />
          )}
          {project ? (
            <ReadOnly label="Funding agency" value={project.funderName} />
          ) : (
            <SelectField
              id={`${idPrefix}-funder`}
              label="Funding agency"
              value={inputs.funderId}
              onChange={(value) => set('funderId', value)}
              placeholder="Select funding agency"
              options={funders.map((item) => ({
                value: item.id,
                label: item.name,
              }))}
            />
          )}

          <ReadOnly
            label="Location"
            value={`${locationName} (${locationSpsCode})`}
          />

          <SelectField
            id={`${idPrefix}-village`}
            label="Village"
            value={inputs.villageId}
            onChange={chooseVillage}
            placeholder="Select village"
            options={villageChoices.map((item) => ({
              value: item.id,
              label: item.name,
            }))}
            hint={
              villages.length === 0
                ? 'No villages yet. Add them in Location → Masters → Village Master.'
                : project && villageChoices.length === 0
                  ? 'No villages are chosen for this Project at this Location. The Program Admin adds them in Project Entry.'
                  : undefined
            }
          />
          <ReadOnly label="Panchayat" value={panchayat?.name ?? ''} />
          <ReadOnly label="Block" value={panchayat?.blockName ?? ''} />

          <SelectField
            id={`${idPrefix}-khasra`}
            label="Khasra No."
            value={inputs.landRecordId}
            onChange={(value) => set('landRecordId', value)}
            placeholder={
              inputs.villageId ? 'Select Khasra' : 'Select village first'
            }
            disabled={!inputs.villageId}
            options={khasraList.map((item) => ({
              value: item.id,
              label: item.khasraNo ?? '',
            }))}
            hint={
              inputs.villageId && khasraList.length === 0
                ? 'No Khasra for this village. Add it in Land Record Master.'
                : undefined
            }
          />
          <ReadOnly
            label="Landowner"
            value={landRecord?.landOwner ?? ''}
          />

          <NumberField
            id={`${idPrefix}-lat`}
            label="Latitude"
            unit="decimal degrees"
            value={inputs.latitude}
            onChange={(value) => set('latitude', value)}
            allowNegative
          />
          <NumberField
            id={`${idPrefix}-lng`}
            label="Longitude"
            unit="decimal degrees"
            value={inputs.longitude}
            onChange={(value) => set('longitude', value)}
            allowNegative
          />

          <SelectField
            id={`${idPrefix}-sor`}
            label="SOR"
            value={inputs.sorId}
            onChange={chooseSor}
            placeholder={
              inputs.villageId ? 'Select SOR' : 'Select village first'
            }
            disabled={!inputs.villageId}
            options={districtSors.map((item) => ({
              value: item.id,
              label: `${item.spsCode} — applied ${item.appliedDate}`,
            }))}
            hint={
              inputs.villageId && districtSors.length === 0
                ? `No SOR for ${panchayat?.districtName ?? 'this district'}. Add it in SOR Master (Admin View → Watershed).`
                : undefined
            }
          />

          <ReadOnly
            label="Estimated cost"
            value={estimatedCostLine(sanction)}
          />
          {/* Group 1: Estimated cost = Co-fund + Community contribution
              + Project share. */}
          {fundingShown(sanction) && (
            <>
              <ReadOnly
                label="Co-funder"
                value={coFunderLine(sanction)}
              />
              <ReadOnly label="Co-fund" value={coFundLine(sanction)} />
            </>
          )}
          <NumberField
            id={`${idPrefix}-community`}
            label="Community contribution"
            unit="₹"
            value={inputs.communityContribution}
            onChange={(value) => set('communityContribution', value)}
          />
          {fundingShown(sanction) && (
            <ReadOnly label="Project share" value={projectCostLine(sanction)} />
          )}
          {/* Group 2: Estimated cost = Labour cost + Skilled labour cost
              + Material cost. */}
          <NumberField
            id={`${idPrefix}-labour`}
            label="Labour cost"
            unit="₹"
            value={inputs.labourCost}
            onChange={(value) => set('labourCost', value)}
          />
          <NumberField
            id={`${idPrefix}-wage`}
            label="Wage rate"
            unit="₹ per day"
            value={inputs.wageRate}
            onChange={(value) => set('wageRate', value)}
          />
          <ReadOnly
            label="Person days"
            value={personDaysText(labourResult.personDays)}
          />
          <NumberField
            id={`${idPrefix}-skilled`}
            label="Skilled labour cost"
            unit="₹"
            value={inputs.skilledLabourCost}
            onChange={(value) => set('skilledLabourCost', value)}
          />
          <NumberField
            id={`${idPrefix}-skilled-wage`}
            label="Skilled wage rate"
            unit="₹ per day"
            value={inputs.skilledWageRate}
            onChange={(value) => set('skilledWageRate', value)}
          />
          <ReadOnly
            label="Skilled labour days"
            value={personDaysText(labourResult.skilledDays)}
          />
          <ReadOnly
            label="Material cost"
            value={
              labourResult.material === null
                ? estimated === null
                  ? 'Calculated after the estimate is saved'
                  : ''
                : `₹ ${rupeeText(labourResult.material)}`
            }
          />
          <ReadOnly
            label="Estimate No."
            value={sanction.estimateCode || 'Given when first saved'}
          />
          <ReadOnly
            label="TS Number"
            value={sanctionText(sanction.technicalSanctionAt, sanction)}
          />
          <ReadOnly
            label="AS Number"
            value={sanctionText(sanction.administrativeSanctionAt, sanction)}
          />
          {sanction.competentApprovalAt && (
            <ReadOnly
              label="Approval date"
              value={formatDate(sanction.competentApprovalAt)}
            />
          )}
        </div>
      </fieldset>

      {pickingProject && (
        <div style={overlayStyle}>
          <div style={windowStyle}>
            <div style={windowBarStyle}>
              <strong>Project Entry (Projects of {locationName})</strong>
              <button
                type="button"
                style={projectButtonStyle}
                onClick={() => setPickingProject(false)}
              >
                Close
              </button>
            </div>
            <div style={{ flex: 1, overflow: 'auto', padding: '12px' }}>
              {projects.length === 0 ? (
                <p>
                  No Project includes this Location yet. The Program Admin
                  adds it in Project Entry.
                </p>
              ) : (
                <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                  <thead>
                    <tr>
                      <th style={cellStyle}>Code</th>
                      <th style={cellStyle}>Name of Project</th>
                      <th style={cellStyle}>Funder</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projects.map((item) => (
                      <tr key={item.id}>
                        <td style={cellStyle}>{item.spsCode}</td>
                        <td style={cellStyle}>
                          <button
                            type="button"
                            style={projectLinkStyle}
                            onClick={() => chooseProject(item)}
                          >
                            {item.name}
                          </button>
                        </td>
                        <td style={cellStyle}>{item.funderName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {problems.length > 0 && (
        <ul role="alert" style={problemListStyle}>
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

const projectLabelStyle: CSSProperties = {
  display: 'block',
  fontWeight: 600,
  fontSize: '14px',
  marginBottom: '4px',
}

const projectButtonStyle: CSSProperties = {
  padding: '7px 9px',
  border: '1px solid #B8D3C2',
  borderRadius: '6px',
  background: '#FFFFFF',
  fontFamily: 'inherit',
  fontSize: '14px',
  textAlign: 'left',
  cursor: 'pointer',
  width: '100%',
  boxSizing: 'border-box',
}

const projectLinkStyle: CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#0B5A8A',
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: '14px',
  padding: 0,
  textDecoration: 'underline',
}

const cellStyle: CSSProperties = {
  textAlign: 'left',
  padding: '6px 8px',
  border: '1px solid #D5E4DA',
}

const overlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(23, 58, 50, 0.45)',
  zIndex: 1000,
  display: 'flex',
}

const windowStyle: CSSProperties = {
  background: '#FFFFFF',
  margin: '24px',
  borderRadius: '10px',
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
}

const windowBarStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '10px 12px',
  borderBottom: '1px solid #B8D3C2',
  background: '#E4EFE7',
}
