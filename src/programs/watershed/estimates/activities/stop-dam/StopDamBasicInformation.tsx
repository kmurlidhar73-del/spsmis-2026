import BasicInformation from '../../components/BasicInformation'
import type { StopDamInputs } from './stopDamInputs'

// Input Sheet sub-tab: Basic Information. The boxes are the same for every
// structure and live in components/BasicInformation.tsx; this file only
// says which structure's inputs they fill. When the village or the SOR is
// changed, the five transportation tasks (which belong to a SOR) are
// emptied.

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: StopDamInputs
  onChange: (next: StopDamInputs) => void
}

export default function StopDamBasicInformation(props: Props) {
  return (
    <BasicInformation
      idPrefix="sd"
      resetWhenSorChanges={{
        agg40TaskId: '',
        agg20TaskId: '',
        sandTaskId: '',
        cementTaskId: '',
        excTaskId: '',
      }}
      {...props}
    />
  )
}
