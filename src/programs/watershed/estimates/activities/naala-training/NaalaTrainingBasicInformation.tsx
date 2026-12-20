import BasicInformation from '../../components/BasicInformation'
import type { NaalaTrainingInputs } from './naalaTrainingInputs'

// Input Sheet sub-tab: Basic Information. The boxes are the same for every
// structure and live in components/BasicInformation.tsx; this file only
// says which structure's inputs they fill. When the village or the SOR is
// changed, the transportation task (which belongs to a SOR) is emptied.

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: NaalaTrainingInputs
  onChange: (next: NaalaTrainingInputs) => void
}

export default function NaalaTrainingBasicInformation(props: Props) {
  return (
    <BasicInformation
      idPrefix="nt"
      resetWhenSorChanges={{ transportTaskId: '' }}
      {...props}
    />
  )
}
