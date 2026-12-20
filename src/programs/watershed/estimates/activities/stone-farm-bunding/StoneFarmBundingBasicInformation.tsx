import BasicInformation from '../../components/BasicInformation'
import type { StoneFarmBundingInputs } from './stoneFarmBundingInputs'

// Input Sheet sub-tab: Basic Information. The boxes are the same for every
// structure and live in components/BasicInformation.tsx; this file only
// says which structure's inputs they fill.

type Props = {
  locationId: string
  locationName: string
  locationSpsCode: string
  inputs: StoneFarmBundingInputs
  onChange: (next: StoneFarmBundingInputs) => void
}

export default function StoneFarmBundingBasicInformation(props: Props) {
  return <BasicInformation idPrefix="sfb" {...props} />
}
