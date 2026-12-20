import BasicInformation from '../../components/BasicInformation'
import type { EarthenDamInputs } from './earthenDamInputs'

// Input Sheet sub-tab: Basic Information. The boxes are the same for every
// structure and live in components/BasicInformation.tsx; this file only
// says which structure's inputs they fill. When the village or the SOR is
// changed, the three transportation tasks (which belong to a SOR) are
// emptied.

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: EarthenDamInputs
  onChange: (next: EarthenDamInputs) => void
}

export default function EarthenDamBasicInformation(props: Props) {
  return (
    <BasicInformation
      idPrefix="ed"
      resetWhenSorChanges={{ clayTaskId: '', leadTaskId: '', stoneTaskId: '' }}
      {...props}
    />
  )
}
