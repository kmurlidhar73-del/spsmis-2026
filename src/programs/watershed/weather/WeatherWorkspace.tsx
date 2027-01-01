import { useState } from 'react'
import PageHeader from '../common/PageHeader'
import { MUTED } from '../structures/components/structureStyles'
import { weatherMasterCss } from './weatherMasterShared'
import { weatherEntryCss } from './weatherEntryShared'
import WellList from './WellList'
import WellEntry from './WellEntry'
import StationList from './StationList'
import StationEntry from './StationEntry'

// Weather Entry (Location level, one program at a time).
//
// Two tabs at the top: Well Entry and Rain Gauge Entry.
// Each tab is the program's own list (Add / Deselect). Click a Well Number
// or a Station Code to open it; Back returns to the list.

export default function WeatherWorkspace({
  locationId,
  locationName,
  programCode = 'WS',
  programName = 'Watershed',
  onClose,
}: {
  locationId: string
  locationName: string
  // The program whose workspace opened this page (WS = Watershed).
  programCode?: string
  // Shown in the page trail.
  programName?: string
  onClose: () => void
}) {
  const [tab, setTab] = useState<'well' | 'rain'>('well')
  const [openWell, setOpenWell] = useState('')
  const [openStation, setOpenStation] = useState('')

  const inWell = tab === 'well' && openWell !== ''
  const inStation = tab === 'rain' && openStation !== ''
  const inside = inWell || inStation

  function back() {
    if (inWell) setOpenWell('')
    else if (inStation) setOpenStation('')
    else onClose()
  }

  const trail = [programName, 'Weather Entry']

  if (inWell) trail.push('Well')
  if (inStation) trail.push('Rain Gauge')

  return (
    <div
      className="weather-master"
      style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
    >
      <style>{weatherMasterCss}</style>
      <style>{weatherEntryCss}</style>

      <PageHeader
        trail={trail}
        title={
          inWell
            ? 'Weather Entry: Well'
            : inStation
              ? 'Weather Entry: Rain Gauge'
              : 'Weather Entry'
        }
        locationName={locationName}
        onBack={inside ? back : onClose}
      />

      {!inside && (
        <div className="we-tabs" role="tablist" aria-label="Weather Entry">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'well'}
            className={tab === 'well' ? 'we-tab we-tab-on' : 'we-tab'}
            onClick={() => setTab('well')}
          >
            Well Entry
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'rain'}
            className={tab === 'rain' ? 'we-tab we-tab-on' : 'we-tab'}
            onClick={() => setTab('rain')}
          >
            Rain Gauge Entry
          </button>
        </div>
      )}

      {inWell && <WellEntry wellId={openWell} programCode={programCode} />}
      {inStation && (
        <StationEntry stationId={openStation} programCode={programCode} />
      )}

      {!inside && tab === 'well' && (
        <>
          <p style={{ margin: 0, color: MUTED }}>
            Your list holds the wells you work with. Press Add Well to pick a
            well made in the Well Master (Admin &gt; Watershed &gt; Masters).
            Deselect releases a well without deleting anything.
          </p>

          <WellList
            locationId={locationId}
            programCode={programCode}
            onOpen={setOpenWell}
          />
        </>
      )}

      {!inside && tab === 'rain' && (
        <>
          <p style={{ margin: 0, color: MUTED }}>
            Your list holds the Rain Gauge stations you work with. Press Add
            Station to pick one made in the Rain Gauge Master (Admin &gt;
            Watershed &gt; Masters). Deselect releases a station without
            deleting anything.
          </p>

          <StationList
            locationId={locationId}
            programCode={programCode}
            onOpen={setOpenStation}
          />
        </>
      )}
    </div>
  )
}
