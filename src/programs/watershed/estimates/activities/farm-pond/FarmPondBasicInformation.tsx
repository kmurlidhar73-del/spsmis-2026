import BasicInformation from '../../components/BasicInformation'
import type { FarmPondInputs } from './farmPondInputs'

// Input Sheet sub-tab: Basic Information. The boxes are the same for every
// structure and live in components/BasicInformation.tsx; this file only
// says which structure's inputs they fill. When the village or the SOR is
// changed, both transportation tasks (which belong to a SOR) are emptied.

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: FarmPondInputs
  onChange: (next: FarmPondInputs) => void
}

export default function FarmPondBasicInformation(props: Props) {
  return (
    <BasicInformation
      idPrefix="fp"
      resetWhenSorChanges={{ transportTaskId: '', soilTransportTaskId: '' }}
      {...props}
    />
  )
}
