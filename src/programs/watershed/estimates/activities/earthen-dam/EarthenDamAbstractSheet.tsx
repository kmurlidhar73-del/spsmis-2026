import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { calculateEarthenDam } from './earthenDamCalc'
import { buildEarthenDamAbstract } from './earthenDamAbstract'
import EstimateHeading from '../../components/EstimateHeading'
import type { SorTask } from './earthenDamAbstract'
import type { EarthenDamInputs } from './earthenDamInputs'

// Abstract: generated from the Input Sheet and the rates of the chosen SOR.
// Nothing is typed here.

type Sor = {
  id: string
  spsCode: string
  appliedDate: string
}

type Props = {
  inputs: EarthenDamInputs
  locationName: string
  estimateNumber: string
  villageName: string
  districtName: string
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

function quantityText(value: number): string {
  return value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function moneyText(value: number | null): string {
  if (value === null) return ''

  return value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

// The Grand Total is a whole rupee (no decimals).
function rupeeText(value: number): string {
  return value.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
}

export default function EarthenDamAbstractSheet({
  inputs,
  estimateNumber,
  villageName,
  districtName,
}: Props) {
  const [sor, setSor] = useState<Sor | null>(null)
  const [taskList, setTaskList] = useState<{
    sorId: string
    rows: SorTask[]
  }>({ sorId: '', rows: [] })
  const [error, setError] = useState('')

  useEffect(() => {
    if (!inputs.sorId) return

    const controller = new AbortController()
    const sorId = inputs.sorId

    Promise.all([
      fetch('/api/watershed/sor-entries', {
        signal: controller.signal,
      }).then((response) => readResponse<Sor[]>(response)),
      fetch(`/api/watershed/sor-entries/${encodeURIComponent(sorId)}/tasks`, {
        signal: controller.signal,
      }).then((response) => readResponse<SorTask[]>(response)),
    ])
      .then(([sorRows, taskRows]) => {
        if (controller.signal.aborted) return

        setSor(sorRows.find((item) => item.id === sorId) ?? null)
        setTaskList({ sorId, rows: taskRows })
        setError('')
      })
      .catch((loadError) => {
        if (controller.signal.aborted) return

        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load the SOR rates.'
        )
      })

    return () => controller.abort()
  }, [inputs.sorId])

  if (!inputs.sorId) {
    return (
      <p role="status" style={noticeStyle}>
        Choose the SOR in the Input Sheet to see the Abstract.
      </p>
    )
  }

  if (error) {
    return (
      <p role="alert" style={errorBoxStyle}>
        {error}
      </p>
    )
  }

  if (taskList.sorId !== inputs.sorId) {
    return <p role="status">Loading SOR rates…</p>
  }

  const quantities = calculateEarthenDam(inputs)
  const sorCode = sor?.spsCode ?? 'the selected SOR'
  const abstract = buildEarthenDamAbstract(
    quantities.quantities,
    {
      core: inputs.coreYes !== '0',
      pitch: inputs.pitchYes !== '0',
      grass: inputs.grassYes !== '0',
      rockToe: inputs.rockToeYes === '1',
    },
    taskList.rows,
    {
      clay: inputs.clayTaskId,
      lead: inputs.leadTaskId,
      stone: inputs.stoneTaskId,
    },
    sorCode
  )

  // The Grand Total is shown only when the Input Sheet is complete too.
  const totals = quantities.missing.length === 0 ? abstract.totals : null

  return (
    <div>
      {quantities.missing.length > 0 && (
        <p role="status" style={noticeStyle}>
          Fill these in the Input Sheet to complete the Abstract:{' '}
          {quantities.missing.join(', ')}.
        </p>
      )}

      {abstract.errors.length > 0 && (
        <ul role="alert" style={errorListStyle}>
          {abstract.errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}

      <EstimateHeading
        projectName={inputs.projectName}
        tabTitle="Abstract Sheet"
        workName={inputs.workName}
        estimateNumber={estimateNumber}
        villageName={villageName}
        districtName={districtName}
      />

      {sor && (
        <div style={headingStyle}>
          SOR: {sor.spsCode} (applied {sor.appliedDate})
        </div>
      )}

      <div style={tableWrapStyle}>
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={thStyle}>Sr. No.</th>
              <th style={thStyle}>SOR task no.</th>
              <th style={thStyle}>Item</th>
              <th style={{ ...thStyle, minWidth: '110px' }}>Unit</th>
              <th style={thStyleRight}>Quantity</th>
              <th style={thStyleRight}>Rate (₹)</th>
              <th style={thStyleRight}>Total Cost (₹)</th>
            </tr>
          </thead>
          <tbody>
            {abstract.rows.map((row) =>
              row.kind === 'heading' ? (
                <tr key={row.key} style={{ background: '#E4EAE7', fontWeight: 700 }}>
                  <td style={tdStyle}>{row.sr}</td>
                  <td style={tdStyle}></td>
                  <td style={{ ...tdStyle, whiteSpace: 'pre-line' }}>{row.item}</td>
                  <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>{row.unit}</td>
                  <td style={tdStyleRight}>
                    {row.quantity === null ? '' : quantityText(row.quantity)}
                  </td>
                  <td style={tdStyleRight}></td>
                  <td style={tdStyleRight}></td>
                </tr>
              ) : (
                <tr
                  key={row.key}
                  style={row.error ? { background: '#FDECEA' } : undefined}
                >
                  <td style={tdStyle}>{row.sr}</td>
                  <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                    {row.taskNumber}
                  </td>
                  <td style={{ ...tdStyle, whiteSpace: 'pre-line' }}>
                    {row.item}
                  </td>
                  <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                    {row.unit}
                  </td>
                  <td style={tdStyleRight}>
                    {quantityText(row.quantity ?? 0)}
                  </td>
                  <td style={tdStyleRight}>
                    {row.rate === null ? '—' : moneyText(row.rate)}
                  </td>
                  <td style={tdStyleRight}>{moneyText(row.cost)}</td>
                </tr>
              )
            )}

            <tr style={totalRowStyle}>
              <td style={tdStyle} colSpan={6}>
                Cost of Farm Pond
              </td>
              <td style={tdStyleRight}>{moneyText(totals?.costOfWork ?? null)}</td>
            </tr>
            <tr>
              <td style={tdStyle} colSpan={6}>
                Add @3% for Work site facility
              </td>
              <td style={tdStyleRight}>
                {moneyText(totals?.workSiteFacility ?? null)}
              </td>
            </tr>
            <tr style={totalRowStyle}>
              <td style={tdStyle} colSpan={6}>
                Sub Total
              </td>
              <td style={tdStyleRight}>{moneyText(totals?.subTotal ?? null)}</td>
            </tr>
            <tr>
              <td style={tdStyle} colSpan={6}>
                Add @2% for Supervision cost
              </td>
              <td style={tdStyleRight}>
                {moneyText(totals?.supervision ?? null)}
              </td>
            </tr>
            <tr>
              <td style={tdStyle} colSpan={6}>
                Cement exit cost
              </td>
              <td style={tdStyleRight}>{moneyText(totals?.exitCost ?? null)}</td>
            </tr>
            <tr style={grandRowStyle}>
              <td style={tdStyle} colSpan={6}>
                Grand Total Cost
              </td>
              <td style={tdStyleRight}>
                {totals ? `₹ ${rupeeText(totals.grandTotal)}` : ''}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}

const noticeStyle: CSSProperties = {
  margin: '0 0 12px',
  padding: '10px 14px',
  background: '#FFF8E1',
  border: '1px solid #E8D48A',
  borderRadius: '8px',
  fontSize: '14px',
}

const errorBoxStyle: CSSProperties = {
  padding: '12px 14px',
  background: '#FDECEA',
  border: '1px solid #E5A5A0',
  borderRadius: '8px',
  color: '#8A1C14',
}

const errorListStyle: CSSProperties = {
  ...errorBoxStyle,
  margin: '0 0 12px',
  paddingLeft: '32px',
  fontSize: '14px',
}

const headingStyle: CSSProperties = {
  margin: '0 0 12px',
  textAlign: 'center',
  fontWeight: 700,
  lineHeight: 1.6,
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
}

const thStyleRight: CSSProperties = {
  ...thStyle,
  textAlign: 'right',
}

const tdStyle: CSSProperties = {
  padding: '8px 10px',
  borderBottom: '1px solid #E3E8E5',
  borderRight: '1px solid #E3E8E5',
  verticalAlign: 'top',
}

const tdStyleRight: CSSProperties = {
  ...tdStyle,
  textAlign: 'right',
  whiteSpace: 'nowrap',
}

const totalRowStyle: CSSProperties = {
  background: '#E4EAE7',
  fontWeight: 700,
}

const grandRowStyle: CSSProperties = {
  background: '#E8F2EB',
  fontWeight: 700,
  fontSize: '15px',
}