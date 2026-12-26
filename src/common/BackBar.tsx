// A slim "← Back" strip shown above a master form, so the user never has to
// start again from the Admin or Location page.

type Props = {
  label: string
  onBack: () => void
}

export default function BackBar({ label, onBack }: Props) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '8px 20px',
        background: '#F5F7F4',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <button
        type="button"
        onClick={onBack}
        style={{
          padding: '7px 14px',
          border: '1px solid #226C50',
          borderRadius: '8px',
          background: '#FFFFFF',
          color: '#226C50',
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        ← Back
      </button>
      <span style={{ color: '#173A32', fontSize: '14px' }}>{label}</span>
    </div>
  )
}
