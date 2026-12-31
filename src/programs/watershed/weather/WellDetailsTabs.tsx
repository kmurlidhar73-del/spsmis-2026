import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Pills, api, errorText } from './weatherMasterShared'
import { WEATHER_API, numText, useRole } from './weatherEntryShared'
import type { WellDetails } from './WellEntry'

// Tab A (Basic Details) and tab B (Water Quality) of a well. Both are ONE
// set of boxes: Edit / Save / Cancel, changed later by the location team.

type Draft = Record<string, string>

type TabProps = {
  wellId: string
  programCode: string
  details: WellDetails
  onSaved: (details: WellDetails) => void
}

function NumberBox({
  id,
  label,
  unit,
  value,
  disabled,
  onChange,
}: {
  id: string
  label: string
  unit?: string
  value: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className="wm-field">
      <label htmlFor={id}>
        {label}
        {unit ? ` (${unit})` : ''}
      </label>
      <input
        id={id}
        inputMode="decimal"
        value={value}
        disabled={disabled}
        maxLength={14}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ marginBottom: '14px' }}>
      <h3 className="we-section">{title}</h3>
      {children}
    </section>
  )
}

function YesNo({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string
  value: string
  disabled: boolean
  onChange: (value: 'Y' | 'N') => void
}) {
  const shown = value === 'Y' ? 'Yes' : value === 'N' ? 'No' : ''

  return (
    <div className="wm-field">
      <label>{label}</label>
      <Pills
        label={label}
        options={['Yes', 'No'] as const}
        value={shown}
        disabled={disabled}
        onChange={(choice) => onChange(choice === 'Yes' ? 'Y' : 'N')}
      />
    </div>
  )
}

// Edit / Save / Cancel strip shared by both tabs.
function Bar({
  canFill,
  editing,
  saving,
  error,
  message,
  onEdit,
  onCancel,
}: {
  canFill: boolean
  editing: boolean
  saving: boolean
  error: string
  message: string
  onEdit: () => void
  onCancel: () => void
}) {
  return (
    <>
      {canFill ? (
        <div className="wm-actions">
          {editing ? (
            <>
              <button type="submit" className="wm-button" disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                className="wm-button wm-secondary"
                disabled={saving}
                onClick={onCancel}
              >
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className="wm-button" onClick={onEdit}>
              Edit
            </button>
          )}
        </div>
      ) : (
        <p className="wm-note">
          You can view this tab. The Program Officer and Data Entry fill it.
        </p>
      )}
      {error && (
        <p role="alert" className="wm-error">
          {error}
        </p>
      )}
      <p role="status" className="wm-success">
        {message}
      </p>
    </>
  )
}

// ---- A Basic Details -----------------------------------------------------------

function basicDraft(d: WellDetails): Draft {
  return {
    latitude: numText(d.latitude),
    longitude: numText(d.longitude),
    elevation: numText(d.elevation),
    depth: numText(d.depth),
    diameter: numText(d.diameter),
    casingLength: numText(d.casingLength),
    dugYear: numText(d.dugYear),
    preMonsoon: numText(d.preMonsoon),
    postMonsoon: numText(d.postMonsoon),
    staticLevel: numText(d.staticLevel),
    inflowDirection: d.inflowDirection,
    inflowDepth: numText(d.inflowDepth),
    pumpCapacity: numText(d.pumpCapacity),
    landIrrigated: numText(d.landIrrigated),
    reDeepened: d.reDeepened ?? '',
    reDeepenedYear: numText(d.reDeepenedYear),
    reDeepenedHow: d.reDeepenedHow,
    horizontalBore: d.horizontalBore ?? '',
    horizontalBoreCount: numText(d.horizontalBoreCount),
    horizontalBoreLength: numText(d.horizontalBoreLength),
  }
}

function isBlank(draft: Draft): boolean {
  return Object.values(draft).every((value) => value === '')
}

export function BasicTab({ wellId, programCode, details, onSaved }: TabProps) {
  const { canFill } = useRole()
  const [draft, setDraft] = useState<Draft>(() => basicDraft(details))
  const [editing, setEditing] = useState(() => isBlank(basicDraft(details)))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const open = editing && canFill

  function set(key: string, value: string) {
    setDraft((old) => ({ ...old, [key]: value }))
  }

  const box = (key: string, label: string, unit?: string) => (
    <NumberBox
      id={`bd-${key}`}
      label={label}
      unit={unit}
      value={draft[key]}
      disabled={!open || saving}
      onChange={(value) => set(key, value)}
    />
  )

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const saved = await api<WellDetails>(
        'PUT',
        `${WEATHER_API}/wells/${wellId}/details`,
        { ...draft, section: 'basic', programCode }
      )

      onSaved(saved)
      setDraft(basicDraft(saved))
      setEditing(false)
      setMessage('Basic Details saved.')
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="wm-panel" onSubmit={save}>
      <h2 className="wm-panel-heading">A  Basic Details</h2>
      <div className="we-panel-body">
        <fieldset disabled={saving}>
          <Group title="Location">
            <div className="we-three">
              {box('latitude', 'Latitude')}
              {box('longitude', 'Longitude')}
              {box('elevation', 'Well Elevation', 'm')}
            </div>
          </Group>

          <Group title="Well size">
            <div className="we-three">
              {box('depth', 'Depth', 'm')}
              {box('diameter', 'Diameter', 'm')}
              {box('casingLength', 'Depth / length of casing', 'm')}
              {box('dugYear', 'When well was dug', 'year')}
            </div>
          </Group>

          <Group title="Water condition">
            <div className="we-three">
              {box('preMonsoon', 'Pre-monsoon level', 'm')}
              {box('postMonsoon', 'Post-monsoon level', 'm')}
              {box('staticLevel', 'Static water level', 'm')}
              <div className="wm-field">
                <label htmlFor="bd-inflowDirection">Direction of inflows</label>
                <input
                  id="bd-inflowDirection"
                  value={draft.inflowDirection}
                  disabled={!open || saving}
                  maxLength={120}
                  onChange={(event) => set('inflowDirection', event.target.value)}
                />
              </div>
              {box('inflowDepth', 'Depth of inflows', 'm')}
            </div>
          </Group>

          <Group title="Pump and land">
            <div className="we-three">
              {box('pumpCapacity', 'Pump capacity and discharge')}
              {box('landIrrigated', 'Total land irrigated by well', 'ha')}
            </div>
          </Group>

          <Group title="Re-deepening">
            <div className="we-three">
              <YesNo
                label="Re-deepening done?"
                value={draft.reDeepened}
                disabled={!open || saving}
                onChange={(value) => set('reDeepened', value)}
              />
              {draft.reDeepened === 'Y' && (
                <>
                  {box('reDeepenedYear', 'Year of re-deepening', 'year')}
                  <div className="wm-field">
                    <label htmlFor="bd-reDeepenedHow">How</label>
                    <input
                      id="bd-reDeepenedHow"
                      value={draft.reDeepenedHow}
                      disabled={!open || saving}
                      maxLength={300}
                      onChange={(event) => set('reDeepenedHow', event.target.value)}
                    />
                  </div>
                </>
              )}
            </div>
          </Group>

          <Group title="Horizontal bore">
            <div className="we-three">
              <YesNo
                label="Horizontal bore done?"
                value={draft.horizontalBore}
                disabled={!open || saving}
                onChange={(value) => set('horizontalBore', value)}
              />
              {draft.horizontalBore === 'Y' && (
                <>
                  {box('horizontalBoreCount', 'Number of bores')}
                  {box('horizontalBoreLength', 'Length of bore', 'm')}
                </>
              )}
            </div>
          </Group>
        </fieldset>

        <Bar
          canFill={canFill}
          editing={editing}
          saving={saving}
          error={error}
          message={message}
          onEdit={() => {
            setMessage('')
            setEditing(true)
          }}
          onCancel={() => {
            setDraft(basicDraft(details))
            setError('')
            setEditing(isBlank(basicDraft(details)))
          }}
        />
      </div>
    </form>
  )
}

// ---- B Water Quality -----------------------------------------------------------

function qualityDraft(d: WellDetails): Draft {
  return {
    temperature: numText(d.temperature),
    ph: numText(d.ph),
    salinity: numText(d.salinity),
    tds: numText(d.tds),
    ec: numText(d.ec),
  }
}

export function QualityTab({ wellId, programCode, details, onSaved }: TabProps) {
  const { canFill } = useRole()
  const [draft, setDraft] = useState<Draft>(() => qualityDraft(details))
  const [editing, setEditing] = useState(() => isBlank(qualityDraft(details)))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const open = editing && canFill

  const box = (key: string, label: string, unit: string) => (
    <NumberBox
      id={`wq-${key}`}
      label={label}
      unit={unit}
      value={draft[key]}
      disabled={!open || saving}
      onChange={(value) => setDraft((old) => ({ ...old, [key]: value }))}
    />
  )

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    try {
      const saved = await api<WellDetails>(
        'PUT',
        `${WEATHER_API}/wells/${wellId}/details`,
        { ...draft, section: 'quality', programCode }
      )

      onSaved(saved)
      setDraft(qualityDraft(saved))
      setEditing(false)
      setMessage('Water Quality saved.')
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="wm-panel" onSubmit={save}>
      <h2 className="wm-panel-heading">B  Water Quality</h2>
      <div className="we-panel-body">
        <fieldset disabled={saving}>
          <div className="we-three">
            {box('temperature', 'Temperature', '°C')}
            {box('ph', 'pH', '0 to 14')}
            {box('salinity', 'Salinity', 'ppt')}
            {box('tds', 'TDS', 'ppm')}
            {box('ec', 'EC', 'µS/cm')}
          </div>
        </fieldset>

        <Bar
          canFill={canFill}
          editing={editing}
          saving={saving}
          error={error}
          message={message}
          onEdit={() => {
            setMessage('')
            setEditing(true)
          }}
          onCancel={() => {
            setDraft(qualityDraft(details))
            setError('')
            setEditing(isBlank(qualityDraft(details)))
          }}
        />
      </div>
    </form>
  )
}
