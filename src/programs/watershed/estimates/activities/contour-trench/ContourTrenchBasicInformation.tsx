import BasicInformation from '../../components/BasicInformation'
import type { ContourTrenchInputs } from './contourTrenchInputs'

// Input Sheet sub-tab: Basic Information. The boxes are the same for every
// structure and live in components/BasicInformation.tsx; this file only
// says which structure's inputs they fill.

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: ContourTrenchInputs
  onChange: (next: ContourTrenchInputs) => void
}

export default function ContourTrenchBasicInformation(props: Props) {
  return <BasicInformation idPrefix="ct" {...props} />
}
