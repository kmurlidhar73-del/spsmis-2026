import BasicInformation from '../../components/BasicInformation'
import type { DiversionDrainInputs } from './diversionDrainInputs'

// Input Sheet sub-tab: Basic Information. The boxes are the same for every
// structure and live in components/BasicInformation.tsx; this file only
// says which structure's inputs they fill.

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: DiversionDrainInputs
  onChange: (next: DiversionDrainInputs) => void
}

export default function DiversionDrainBasicInformation(props: Props) {
  return <BasicInformation idPrefix="dd" {...props} />
}
