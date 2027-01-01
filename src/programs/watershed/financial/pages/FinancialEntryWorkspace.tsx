import { useState } from 'react'
import PurchaseEntry from './PurchaseEntry'
import ContributionEntry from './ContributionEntry'
import PaymentEntry from './PaymentEntry'
import MaterialStock from './MaterialStock'
import PageHeader from '../../common/PageHeader'
import {
  GREEN_DARK,
  MUTED,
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
  const [form, setForm] = useState<'' | 'purchase' | 'contribution' | 'payment' | 'stock'>('')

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

  if (form === 'stock') {
    return (
      <MaterialStock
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
      <PageHeader
        trail={['Watershed', 'Financial Entry']}
        title="Financial Entry"
        locationName={locationName}
        onBack={onClose}
      />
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
        <button
          type="button"
          style={{ ...cardStyle, textAlign: 'left', cursor: 'pointer' }}
          onClick={() => setForm('stock')}
        >
          <strong style={{ color: GREEN_DARK }}>Material Stock</strong>
          <div style={{ color: MUTED, fontSize: '13px', marginTop: '4px' }}>
            Issue, Transfer and Write-off of material, per structure
          </div>
        </button>
      </div>
    </div>
  )
}
