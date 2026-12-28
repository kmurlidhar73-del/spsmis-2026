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
  bundTotalLength,
  countOf,
  num,
  plain,
  boulderCount,
  naalaSide,
  naalaTotalLength,
  rupees,
  simpleTypedKeys,
  trenchTotals,
  trenchTypedCount,
} from '../components/structureTypes'
import type {
  BundRow,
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
import { PAGES_CONFIG, typedKeysOf } from '../components/structurePages'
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
  bundRows = [],
  simpleActual = null,
  boulderActual = null,
  boulderRows = [],
  naalaActual = null,
  naalaRows = [],
  pagesActual = null,
  trenchActual = null,
  trenchRows = [],
  participants,
  onOpen,
  onViewEstimate,
}: {
  data: StructureData
  actual: TechnicalNumbers
  // Contour Bund only: the rows of page 2
  bundRows?: BundRow[]
  // Earthen / Stone Farm Bunding / Diversion Drain only
  simpleActual?: SimpleNumbers | null
  // Boulder Check only
  boulderActual?: BoulderNumbers | null
  boulderRows?: BoulderRow[]
  // Naala Training only
  naalaActual?: NaalaNumbers | null
  naalaRows?: NaalaRow[]
  // Earthen Dam / Farm Pond / Stop Dam / Gabion only
  pagesActual?: Record<string, string> | null
  // Contour Trench only
  trenchActual?: TrenchNumbers | null
  trenchRows?: TrenchRow[]
  participants: ParticipantRow[]
  onOpen: (tab: StructureTab) => void
  onViewEstimate: () => void
}) {
  const trench = data.trench && trenchActual ? data.trench : null
  const simple = data.simple && simpleActual ? data.simple : null
  // Boxes the person has to type (Stone Farm Bunding has no outlets).
  const simpleKeys: (keyof SimpleNumbers)[] = simple
    ? simpleTypedKeys(simple.fields)
    : []
  const boulder = data.boulder && boulderActual ? data.boulder : null
  const naala = data.naala && naalaActual ? data.naala : null
  const pagesKeys =
    data.pages && pagesActual && PAGES_CONFIG[data.structureCode]
      ? typedKeysOf(PAGES_CONFIG[data.structureCode])
      : null
  const typed = pagesKeys && pagesActual
    ? pagesKeys.filter((key) => (pagesActual[key] ?? '').trim() !== '').length
    : naala && naalaActual
    ? Object.values(naalaActual).filter((value) => value.trim() !== '').length
    : boulder && boulderActual
    ? Object.values(boulderActual).filter((value) => value.trim() !== '').length
    : trench && trenchActual
    ? trenchTypedCount(trenchActual)
    : simple && simpleActual
      ? simpleKeys.filter((key) => simpleActual[key].trim() !== '').length
      : Object.values(actual).filter((value) => value.trim() !== '').length
  const typedTotal = pagesKeys
    ? pagesKeys.length
    : naala && naalaActual
    ? Object.keys(naalaActual).length
    : boulder && boulderActual
    ? Object.keys(boulderActual).length
    : trench && trenchActual
    ? Object.keys(trenchActual).length
    : simple
      ? simpleKeys.length
      : Object.keys(actual).length
  // Contour Trench: the length built comes from the trench rows.
  const length =
    naala
      ? naalaTotalLength(naalaRows)
      : boulder
      ? boulderCount(boulderRows)
      : trench && trenchActual
      ? trenchTotals(trenchRows, trenchActual.areaHa).totalLength
      : data.hasLength
        ? actualTotalLength(participants)
        : bundTotalLength(bundRows)
  const plannedLength = naala
    ? (num(naala.estimated.leftLength) ?? 0) + (num(naala.estimated.rightLength) ?? 0)
    : boulder
    ? num(boulder.estimated.numberOfChecks)
    : trench
    ? num(trench.estimated.totalLength)
    : data.simple
      ? num(data.simple.estimated.totalLength)
      : num(data.estimated.totalLength)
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

      {naala && (['L', 'R'] as const).map((side) => {
        const built = naalaSide(naalaRows, side).length
        const planned = num(
          side === 'L' ? naala.estimated.leftLength : naala.estimated.rightLength
        )
        const name = side === 'L' ? 'Left' : 'Right'

        return (
          <div key={side} style={cardStyle}>
            <span style={smallLabelStyle}>{name} side length</span>
            <p style={bigNumberStyle}>
              {built === null ? '—' : plain(built, 3)} m
              <span style={{ fontSize: '14px', fontWeight: 400 }}>
                {' '}
                of {planned === null ? '—' : plain(planned, 3)} m
              </span>
            </p>
            <Bar percent={percentOf(built, planned)} />
            <p style={{ margin: '8px 0 0', fontSize: '13px' }}>
              {percentOf(built, planned)}% of the estimated {name} length (from the
              Treatment rows).
            </p>
          </div>
        )
      })}

      {data.hasTechnical && !pagesKeys && (
      <div style={cardStyle}>
        <span style={smallLabelStyle}>{boulder ? 'Boulder checks built' : 'Length built'}</span>
        <p style={bigNumberStyle}>
          {length === null ? '—' : plain(length, 3)}{boulder ? '' : ' m'}
          <span style={{ fontSize: '14px', fontWeight: 400 }}>
            {' '}
            of {plannedLength === null ? '—' : plain(plannedLength, 3)}{boulder ? '' : ' m'}
          </span>
        </p>
        <Bar percent={lengthPct} />
        <p style={{ margin: '8px 0 0', fontSize: '13px' }}>
          {lengthPct}% of the estimated {boulder ? 'number' : 'length'} (
          {boulder
            ? 'counted from the Boulder check rows'
            : naala
            ? 'Left + Right, from the Treatment rows'
            : trench
            ? 'worked out from the Trench rows'
            : data.hasLength
              ? 'sum of the Actual participants’ lengths'
              : 'sum of the Bund rows'}
          ).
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
