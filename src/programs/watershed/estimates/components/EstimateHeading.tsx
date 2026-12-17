import type { CSSProperties } from 'react'

// Shared four-line heading used on every estimate tab and print page.
//   1. Name of Project
//   2. Samaj Pragati Sahayog
//   3. <Tab title>: <Name of work>, Estimate Number: <EST-0002>
//   4. Village: <village>, District: <district>

type Props = {
  projectName: string
  tabTitle: string
  workName: string
  estimateNumber: string // saved estimate code, empty before first save
  villageName: string
  districtName: string
}

export default function EstimateHeading({
  projectName,
  tabTitle,
  workName,
  estimateNumber,
  villageName,
  districtName,
}: Props) {
  return (
    <div style={headingStyle}>
      <div style={projectStyle}>{projectName}</div>
      <div style={organisationStyle}>Samaj Pragati Sahayog</div>
      <div style={titleStyle}>
        {tabTitle}: {workName}, Estimate Number:{' '}
        {estimateNumber || '(not saved yet)'}
      </div>
      <div style={placeStyle}>
        Village: {villageName}, District: {districtName}
      </div>
    </div>
  )
}

const headingStyle: CSSProperties = {
  margin: '0 0 14px',
  paddingBottom: '8px',
  borderBottom: '1px solid #8C9A94',
  textAlign: 'center',
  lineHeight: 1.6,
}

const projectStyle: CSSProperties = {
  fontSize: '18px',
  fontWeight: 700,
}

const organisationStyle: CSSProperties = {
  fontSize: '16px',
  fontWeight: 700,
}

const titleStyle: CSSProperties = {
  fontSize: '14px',
  fontWeight: 700,
}

const placeStyle: CSSProperties = {
  fontSize: '14px',
  fontWeight: 400,
}