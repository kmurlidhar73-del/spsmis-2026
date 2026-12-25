import { useCallback, useEffect, useState, type CSSProperties } from 'react'

// Buttons and history for ONE saved estimate: Submit, Approve, Reject,
// Cancel, Delete. What shows depends on the person's role and the status.
// The server checks every action again, so hiding a button is only a help.

type Can = {
  status: string
  statusLabel: string
  sanctionNumber: string
  canSubmit: boolean
  canRevise: boolean
  revisionNo: number
  previousTotal: string
  canApprove: boolean
  approveLabel: string
  canReject: boolean
  fundingEditable: boolean
  canCancel: boolean
  canDelete: boolean
}

type HistoryRow = {
  action: string
  fromStatus: string | null
  toStatus: string | null
  actorName: string
  actorRole: string
  remark: string
  createdAt: string
}

type ProjectOption = {
  id: string
  spsCode: string
  name: string
  funderName: string
  villageIds: string[]
}

type EstimateLite = {
  locationId: string
  villageId: string
  projectId: string
  grandTotal: string | null
  coProjectId: string | null
  coFundAmount: string | null
  communityContribution: string | null
}

type Props = {
  estimateId: string
  status: string
  // Called after an action, with the new status (null = estimate deleted).
  onChanged: (newStatus: string | null) => void
  // Program Officer pressed "Revise": the page makes the revision.
  onRevise?: () => Promise<void>
}

const actionNames: Record<string, string> = {
  revise: 'Revision created (Draft)',
  submit: 'Submitted',
  edit_after_submit: 'Changed after submit (back to Draft)',
  technical_sanction: 'Technical Sanction',
  administrative_sanction: 'Administrative Sanction',
  competent_approval: 'Approved by Competent Authority',
  reject: 'Rejected',
  cancel: 'Cancelled',
  delete: 'Deleted',
}

async function call<T>(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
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
        : 'The request failed.'

    throw new Error(message)
  }

  return data as T
}

export default function ApprovalPanel({
  estimateId,
  status,
  onChanged,
  onRevise,
}: Props) {
  const base = `/api/watershed/estimates/${encodeURIComponent(estimateId)}`
  const [can, setCan] = useState<Can | null>(null)
  const [history, setHistory] = useState<HistoryRow[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [asking, setAsking] = useState<'reject' | 'cancel' | null>(null)
  const [remark, setRemark] = useState('')
  const [busy, setBusy] = useState(false)

  // Funding (SPS level, at the Administrative Sanction)
  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [estimate, setEstimate] = useState<EstimateLite | null>(null)
  const [projectId, setProjectId] = useState('')
  const [coProjectId, setCoProjectId] = useState('')
  const [coAmount, setCoAmount] = useState('')
  // Total of this revision, to show beside the previous approved total.
  const [currentTotal, setCurrentTotal] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  )

  const load = useCallback(async () => {
    try {
      setCan(await call<Can>(`${base}/can`, 'GET'))
      setHistory(await call<HistoryRow[]>(`${base}/history`, 'GET'))
    } catch {
      setCan(null)
    }
  }, [base])

  // Reload when the estimate or its status changes (for example after Save).
  useEffect(() => {
    void load()
  }, [load, status])

  // The funding box needs the estimate and the Projects of its Location.
  useEffect(() => {
    if (!can?.fundingEditable) return

    let cancelled = false

    async function loadFunding() {
      try {
        const row = await call<EstimateLite>(base, 'GET')
        const list = await call<ProjectOption[]>(
          `/api/watershed/projects/for-location/${encodeURIComponent(row.locationId)}`,
          'GET'
        )

        if (cancelled) return

        setEstimate(row)
        setProjects(list.filter((item) => item.villageIds.includes(row.villageId)))
        setProjectId(row.projectId ?? '')
        setCoProjectId(row.coProjectId ?? '')
        setCoAmount(row.coFundAmount ?? '')
      } catch {
        if (!cancelled) setEstimate(null)
      }
    }

    void loadFunding()

    return () => {
      cancelled = true
    }
  }, [base, can?.fundingEditable])

  useEffect(() => {
    if (!can || can.revisionNo < 1 || !can.previousTotal) return

    let cancelled = false

    call<{ grandTotal: string | null }>(base, 'GET')
      .then((row) => {
        if (!cancelled) setCurrentTotal(row.grandTotal ?? '')
      })
      .catch(() => null)

    return () => {
      cancelled = true
    }
  }, [base, can, status])

  async function revise() {
    if (busy || !onRevise) return

    if (
      !window.confirm(
        'Revise this estimate?\n\nA copy is made as "Revised ' +
          String((can?.revisionNo ?? 0) + 1) +
          '" (Draft). The approved estimate stays as it is. The revision ' +
          'must go through all approvals again.'
      )
    ) {
      return
    }

    setBusy(true)
    setMessage(null)

    try {
      await onRevise()
    } catch (reviseError) {
      setMessage({
        ok: false,
        text:
          reviseError instanceof Error
            ? reviseError.message
            : 'Unable to make the revision.',
      })
    } finally {
      setBusy(false)
    }
  }

  async function run(
    action: 'submit' | 'approve' | 'reject' | 'cancel' | 'delete'
  ) {
    if (busy) return

    if (action === 'delete') {
      if (
        !window.confirm(
          'Delete this Draft estimate? This cannot be undone.'
        )
      ) {
        return
      }
    }

    setBusy(true)
    setMessage(null)

    try {
      if (action === 'delete') {
        await call(base, 'DELETE')
        onChanged(null)
        return
      }

      const result = await call<{ status: string; sanctionNumber?: string }>(
        `${base}/${action}`,
        'POST',
        action === 'reject' || action === 'cancel'
          ? { remark }
          : action === 'approve' && can?.fundingEditable && estimate
            ? {
                projectId: projectId || undefined,
                coProjectId: coProjectId || '',
                coFundAmount: coProjectId ? coAmount : undefined,
              }
            : undefined
      )

      setAsking(null)
      setRemark('')
      setMessage({
        ok: true,
        text: result.sanctionNumber
          ? `Done. Sanction No. ${result.sanctionNumber}`
          : 'Done.',
      })
      onChanged(result.status)
      await load()
    } catch (actionError) {
      setMessage({
        ok: false,
        text:
          actionError instanceof Error
            ? actionError.message
            : 'The action failed.',
      })
    } finally {
      setBusy(false)
    }
  }

  const anyButton =
    can &&
    (can.canSubmit ||
      can.canRevise ||
      can.canApprove ||
      can.canReject ||
      can.canCancel ||
      can.canDelete)

  return (
    <div style={panelStyle}>
      {can?.fundingEditable && estimate && (
        <div style={fundingBox}>
          <strong>Funding (decided with the Administrative Sanction)</strong>

          <label style={fundLabel}>
            Main Project
            <select
              value={projectId}
              onChange={(event) => {
                setProjectId(event.target.value)

                if (event.target.value === coProjectId) setCoProjectId('')
              }}
              style={fundInput}
            >
              {projects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.spsCode} — {item.name} ({item.funderName})
                </option>
              ))}
            </select>
          </label>

          <label style={fundLabel}>
            Co-funder Project (optional)
            <select
              value={coProjectId}
              onChange={(event) => setCoProjectId(event.target.value)}
              style={fundInput}
            >
              <option value="">None</option>
              {projects
                .filter((item) => item.id !== projectId)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.spsCode} — {item.name} ({item.funderName})
                  </option>
                ))}
            </select>
          </label>

          {coProjectId && (
            <label style={fundLabel}>
              Co-fund amount (₹)
              <input
                inputMode="decimal"
                value={coAmount}
                onChange={(event) =>
                  setCoAmount(event.target.value.replace(/[^0-9.]/g, ''))
                }
                style={fundInput}
              />
            </label>
          )}

          <p style={{ margin: '6px 0 0' }}>
            Estimated cost: ₹ {Number(estimate.grandTotal ?? 0).toLocaleString('en-IN')}
            {' · '}
            Community contribution: ₹{' '}
            {Number(estimate.communityContribution ?? 0).toLocaleString('en-IN')}
            {' · '}
            Project share: ₹{' '}
            {(
              Number(estimate.grandTotal ?? 0) -
              Number(estimate.communityContribution ?? 0) -
              (coProjectId ? Number(coAmount || 0) : 0)
            ).toLocaleString('en-IN')}
          </p>
          <p style={{ margin: '4px 0 0', color: '#64756D' }}>
            If you change the Main Project, the Funder and the sanction number
            change with it.
          </p>
        </div>
      )}

      {can && can.revisionNo > 0 && can.previousTotal && (
        <div style={fundingBox}>
          <strong>Revision {can.revisionNo}: old and new cost</strong>
          <p style={{ margin: '6px 0 0' }}>
            Previous approved: ₹{' '}
            {Number(can.previousTotal).toLocaleString('en-IN')}
            {' · '}
            This revision: ₹{' '}
            {currentTotal === ''
              ? '—'
              : Number(currentTotal).toLocaleString('en-IN')}
            {currentTotal !== '' && (
              <>
                {' · '}
                Change:{' '}
                {(() => {
                  const change = Number(currentTotal) - Number(can.previousTotal)

                  return `${change > 0 ? '+' : ''}₹ ${change.toLocaleString('en-IN')}`
                })()}
              </>
            )}
          </p>
        </div>
      )}

      {can?.sanctionNumber && (
        <p style={{ margin: '8px 0 0', fontWeight: 'bold' }}>
          Sanction No.: {can.sanctionNumber}
        </p>
      )}

      <div style={rowStyle}>
        {can?.canSubmit && (
          <button
            type="button"
            style={greenButton}
            disabled={busy}
            onClick={() => void run('submit')}
          >
            Submit for approval
          </button>
        )}

        {can?.canRevise && (
          <button
            type="button"
            style={greenButton}
            disabled={busy}
            onClick={() => void revise()}
          >
            Revise
          </button>
        )}

        {can?.canApprove && (
          <button
            type="button"
            style={greenButton}
            disabled={busy}
            onClick={() => void run('approve')}
          >
            {can.approveLabel}
          </button>
        )}

        {can?.canReject && (
          <button
            type="button"
            style={redOutline}
            disabled={busy}
            onClick={() => setAsking('reject')}
          >
            Reject
          </button>
        )}

        {can?.canCancel && (
          <button
            type="button"
            style={redOutline}
            disabled={busy}
            onClick={() => setAsking('cancel')}
          >
            Cancel estimate
          </button>
        )}

        {can?.canDelete && (
          <button
            type="button"
            style={redOutline}
            disabled={busy}
            onClick={() => void run('delete')}
          >
            Delete Draft
          </button>
        )}

        {history.length > 0 && (
          <button
            type="button"
            style={plainButton}
            onClick={() => setShowHistory((open) => !open)}
          >
            {showHistory ? 'Hide history' : 'History'}
          </button>
        )}

        {!anyButton && can && history.length === 0 && (
          <span style={mutedText}>No action for you at this stage.</span>
        )}

        {message && (
          <span
            role={message.ok ? 'status' : 'alert'}
            style={{ color: message.ok ? '#226C50' : '#9B1C1C' }}
          >
            {message.text}
          </span>
        )}
      </div>

      {asking && (
        <div style={askStyle}>
          <label>
            {asking === 'reject'
              ? 'Reason for rejecting (the Program Officer will see it):'
              : 'Reason for cancelling:'}
            <textarea
              value={remark}
              onChange={(event) => setRemark(event.target.value)}
              rows={3}
              maxLength={1000}
              style={{ display: 'block', width: '100%', marginTop: '6px' }}
            />
          </label>
          <div style={rowStyle}>
            <button
              type="button"
              style={redSolid}
              disabled={busy || !remark.trim()}
              onClick={() => void run(asking)}
            >
              {asking === 'reject' ? 'Confirm Reject' : 'Confirm Cancel'}
            </button>
            <button
              type="button"
              style={plainButton}
              onClick={() => {
                setAsking(null)
                setRemark('')
              }}
            >
              Back
            </button>
          </div>
        </div>
      )}

      {showHistory && (
        <table style={historyTable}>
          <thead>
            <tr>
              <th style={cell}>When</th>
              <th style={cell}>What</th>
              <th style={cell}>Who</th>
              <th style={cell}>Remark</th>
            </tr>
          </thead>
          <tbody>
            {history.map((row, index) => (
              <tr key={index}>
                <td style={cell}>
                  {new Date(row.createdAt).toLocaleString('en-IN')}
                </td>
                <td style={cell}>{actionNames[row.action] ?? row.action}</td>
                <td style={cell}>{row.actorName}</td>
                <td style={cell}>{row.remark}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

const panelStyle: CSSProperties = { width: '100%' }
const rowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '10px',
  alignItems: 'center',
  marginTop: '8px',
}
const baseButton: CSSProperties = {
  padding: '8px 16px',
  borderRadius: '6px',
  cursor: 'pointer',
  font: 'inherit',
}
const greenButton: CSSProperties = {
  ...baseButton,
  background: '#226C50',
  color: '#FFFFFF',
  border: '1px solid #226C50',
}
const redOutline: CSSProperties = {
  ...baseButton,
  background: '#FFFFFF',
  color: '#9B1C1C',
  border: '1px solid #9B1C1C',
}
const redSolid: CSSProperties = {
  ...baseButton,
  background: '#9B1C1C',
  color: '#FFFFFF',
  border: '1px solid #9B1C1C',
}
const plainButton: CSSProperties = {
  ...baseButton,
  background: '#FFFFFF',
  color: '#173A32',
  border: '1px solid #AAB9B0',
}
const mutedText: CSSProperties = { color: '#64756D' }
const askStyle: CSSProperties = {
  marginTop: '10px',
  padding: '12px',
  background: '#FFF6F0',
  border: '1px solid #E3B7A0',
  borderRadius: '8px',
}
const historyTable: CSSProperties = {
  marginTop: '10px',
  borderCollapse: 'collapse',
  fontSize: '13px',
  width: '100%',
}
const cell: CSSProperties = {
  textAlign: 'left',
  padding: '6px 8px',
  border: '1px solid #DFE6DF',
}

const fundingBox: CSSProperties = {
  marginTop: '10px',
  padding: '12px',
  background: '#F1F8F4',
  border: '1px solid #B8D3C2',
  borderRadius: '8px',
  display: 'grid',
  gap: '10px',
  maxWidth: '640px',
}
const fundLabel: CSSProperties = { display: 'grid', gap: '4px' }
const fundInput: CSSProperties = {
  padding: '8px',
  border: '1px solid #AAB9B0',
  borderRadius: '6px',
  font: 'inherit',
}
