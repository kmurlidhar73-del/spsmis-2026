import BasicInformation from '../../components/BasicInformation'
import type { BoulderCheckInputs } from './boulderCheckInputs'

// Input Sheet sub-tab: Basic Information. The boxes are the same for every
// structure and live in components/BasicInformation.tsx; this file only
// says which structure's inputs they fill. When the village or the SOR is
// changed, the transportation task (which belongs to a SOR) is emptied.

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: BoulderCheckInputs
  onChange: (next: BoulderCheckInputs) => void
}

export default function BoulderCheckBasicInformation(props: Props) {
  return (
    <BasicInformation
      idPrefix="bc"
      resetWhenSorChanges={{ transportTaskId: '' }}
      {...props}
    />
  )
}
