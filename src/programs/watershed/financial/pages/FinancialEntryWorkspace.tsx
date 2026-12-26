import { useState } from 'react'
import PurchaseEntry from './PurchaseEntry'
import ContributionEntry from './ContributionEntry'
import PaymentEntry from './PaymentEntry'
import {
  GREEN_DARK,
  MUTED,
  buttonStyle,
  cardGridStyle,
  cardStyle,
} from '../../structures/components/structureStyles'

// Financial Entry (Location level). Forms are added one by one.
export default function FinancialEntryWorkspace({
  locationId,
  locationName,
  onClose,
}: {
  locationId: string
  locationName: string
  onClose: () => void
}) {
  const [form, setForm] = useState<'' | 'purchase' | 'contribution' | 'payment'>('')

  if (form === 'purchase') {
    return (
      <PurchaseEntry
        locationId={locationId}
        locationName={locationName}
        onClose={() => setForm('')}
      />
    )
  }

  if (form === 'contribution') {
    return (
      <ContributionEntry
        locationId={locationId}
        locationName={locationName}
        onClose={() => setForm('')}
      />
    )
  }

  if (form === 'payment') {
    return (
      <PaymentEntry
        locationId={locationId}
        locationName={locationName}
        onClose={() => setForm('')}
      />
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
        <button type="button" style={buttonStyle} onClick={onClose}>
          ← Back
        </button>
        <h3 style={{ margin: 0, color: GREEN_DARK }}>
          Financial Entry - {locationName}
        </h3>
      </div>
      <div style={cardGridStyle}>
        <button
          type="button"
          style={{ ...cardStyle, textAlign: 'left', cursor: 'pointer' }}
          onClick={() => setForm('purchase')}
        >
          <strong style={{ color: GREEN_DARK }}>Purchase Entry</strong>
          <div style={{ color: MUTED, fontSize: '13px', marginTop: '4px' }}>
            Bills of materials bought for a structure
          </div>
        </button>
        <button
          type="button"
          style={{ ...cardStyle, textAlign: 'left', cursor: 'pointer' }}
          onClick={() => setForm('contribution')}
        >
          <strong style={{ color: GREEN_DARK }}>Community Contribution</strong>
          <div style={{ color: MUTED, fontSize: '13px', marginTop: '4px' }}>
            Labour, material and cash given by the community
          </div>
        </button>
        <button
          type="button"
          style={{ ...cardStyle, textAlign: 'left', cursor: 'pointer' }}
          onClick={() => setForm('payment')}
        >
          <strong style={{ color: GREEN_DARK }}>Payment Entry</strong>
          <div style={{ color: MUTED, fontSize: '13px', marginTop: '4px' }}>
            Payments of a structure: labour, S-labour and vendors
          </div>
        </button>
      </div>
    </div>
  )
}
