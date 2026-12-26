import {
  barFillStyle,
  barTrackStyle,
  bigNumberStyle,
  buttonStyle,
  cardGridStyle,
  cardStyle,
  chipSoftStyle,
  smallLabelStyle,
} from '../components/structureStyles'
import {
  actualTotalLength,
  countOf,
  num,
  plain,
  rupees,
} from '../components/structureTypes'
import type { StructureData, TechnicalNumbers } from '../components/structureTypes'
import type { ParticipantRow } from '../../estimates/components/participants'
import type { StructureTab } from './StructureView'

// Overview: a view-only dashboard of the structure.

function Bar({ percent }: { percent: number }) {
  return (
    <div style={barTrackStyle()} aria-hidden="true">
      <div style={barFillStyle(percent)} />
    </div>
  )
}

function percentOf(done: number | null, planned: number | null): number {
  if (done === null || planned === null || planned <= 0) return 0

  return Math.round((done / planned) * 100)
}

export default function StructureOverview({
  data,
  actual,
  participants,
  onOpen,
  onViewEstimate,
}: {
  data: StructureData
  actual: TechnicalNumbers
  participants: ParticipantRow[]
  onOpen: (tab: StructureTab) => void
  onViewEstimate: () => void
}) {
  const typed = Object.values(actual).filter((value) => value.trim() !== '').length
  const typedTotal = Object.keys(actual).length
  const length = actualTotalLength(participants)
  const plannedLength = num(data.estimated.totalLength)
  const lengthPct = percentOf(length, plannedLength)
  const peoplePct = percentOf(participants.length, data.estimatedParticipants.length)

  const total = num(data.grandTotal)
  const community = num(data.communityContribution) ?? 0
  const coFund = num(data.coFundAmount) ?? 0

  return (
    <div style={cardGridStyle}>
      <div style={cardStyle}>
        <span style={smallLabelStyle}>Estimated cost</span>
        <p style={bigNumberStyle}>{rupees(total) || '—'}</p>
        <div style={{ fontSize: '13px', lineHeight: 1.6 }}>
          Project share:{' '}
          <strong>{total === null ? '—' : rupees(total - community - coFund)}</strong>
          <br />
          Community contribution: <strong>{rupees(community)}</strong>
          <br />
          Co-fund: <strong>{rupees(coFund)}</strong>
        </div>
        <div style={{ marginTop: '10px' }}>
          <button type="button" style={buttonStyle} onClick={() => onOpen('basic')}>
            Open Basic Details
          </button>
        </div>
      </div>

      <div style={cardStyle}>
        <span style={smallLabelStyle}>Actual cost</span>
        <p style={bigNumberStyle}>—</p>
        <Bar percent={0} />
        <p style={{ margin: '8px 0 0', fontSize: '13px' }}>
          <span style={chipSoftStyle}>Financial Entry not connected yet</span>
        </p>
        <p style={{ margin: '8px 0 0', fontSize: '13px' }}>
          Payments and Contributions will fill this.
        </p>
      </div>

      {data.hasTechnical && (
      <div style={cardStyle}>
        <span style={smallLabelStyle}>Technical Details</span>
        <p style={bigNumberStyle}>
          {typed} of {typedTotal}
        </p>
        <Bar percent={percentOf(typed, typedTotal)} />
        <p style={{ margin: '8px 0 10px', fontSize: '13px' }}>
          Actual numbers typed so far.
        </p>
        <button type="button" style={buttonStyle} onClick={() => onOpen('technical')}>
          Open Technical Details
        </button>
      </div>
      )}

      <div style={cardStyle}>
        <span style={smallLabelStyle}>Participants</span>
        <p style={bigNumberStyle}>
          {participants.length}{' '}
          <span style={{ fontSize: '14px', fontWeight: 400 }}>
            of {data.estimatedParticipants.length} estimated
          </span>
        </p>
        <Bar percent={peoplePct} />
        <p style={{ margin: '8px 0 10px', fontSize: '13px' }}>
          {countOf(participants, 'direct')} Direct ·{' '}
          {countOf(participants, 'indirect')} Indirect
        </p>
        <button type="button" style={buttonStyle} onClick={() => onOpen('participants')}>
          Open Participants
        </button>
      </div>

      {data.hasTechnical && (
      <div style={cardStyle}>
        <span style={smallLabelStyle}>Length built</span>
        <p style={bigNumberStyle}>
          {length === null ? '—' : plain(length, 3)} m
          <span style={{ fontSize: '14px', fontWeight: 400 }}>
            {' '}
            of {plannedLength === null ? '—' : plain(plannedLength, 3)} m
          </span>
        </p>
        <Bar percent={lengthPct} />
        <p style={{ margin: '8px 0 0', fontSize: '13px' }}>
          {lengthPct}% of the estimated length (sum of the Actual
          participants’ lengths).
        </p>
      </div>
      )}

      <div style={cardStyle}>
        <span style={smallLabelStyle}>Compare and print</span>
        <p style={{ margin: '8px 0 12px', fontSize: '14px' }}>
          Estimated beside Actual, numbers only, with a PDF.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button type="button" style={buttonStyle} onClick={() => onOpen('comparison')}>
            Open Comparison
          </button>
          <button type="button" style={buttonStyle} onClick={onViewEstimate}>
            View Estimate
          </button>
        </div>
      </div>
    </div>
  )
}
