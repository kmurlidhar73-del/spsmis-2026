import { useContext } from 'react'
import type { CSSProperties } from 'react'
import EstimateHeading from './EstimateHeading'
import {
  areaText,
  ParticipantLengthContext,
  lengthText,
  ownershipText,
  participantTypeText,
  toNumber,
  totalLengthOf,
  useParticipantMasters,
} from './participants'
import type { ParticipantRow } from './participants'

// Participant List: generated from the Participants box of the Input
// Sheet. Nothing is typed here.

type Props = {
  locationId: string
  participants: ParticipantRow[]
  projectName: string
  workName: string
  estimateNumber: string
  villageName: string
  districtName: string
}

function lengthCell(value: string): string {
  const number = toNumber(value)

  return number === null ? '' : lengthText(number)
}

export default function ParticipantListSheet({
  locationId,
  participants,
  projectName,
  workName,
  estimateNumber,
  villageName,
  districtName,
}: Props) {
  const { landRecords, members, loading, error } =
    useParticipantMasters(locationId)
  const showLength = useContext(ParticipantLengthContext)

  if (error) {
    return (
      <p role="alert" style={errorBoxStyle}>
        {error}
      </p>
    )
  }

  if (loading) return <p role="status">Loading Participant List…</p>

  return (
    <div>
      {participants.length === 0 && (
        <p role="status" style={noticeStyle}>
          Add the participants at the end of the Input Sheet to fill this list.
        </p>
      )}

      <EstimateHeading
        projectName={projectName}
        tabTitle="Participant List"
        workName={workName}
        estimateNumber={estimateNumber}
        villageName={villageName}
        districtName={districtName}
      />

      <div style={tableWrapStyle}>
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={thStyle}>S.N</th>
              <th style={thStyle}>Village</th>
              <th style={thStyle}>Khasra No.</th>
              <th style={thStyle}>Land owner</th>
              <th style={thStyleRight}>Area (ha)</th>
              <th style={thStyle}>Ownership</th>
              <th style={thStyle}>Family ID</th>
              <th style={thStyle}>SSSM ID</th>
              <th style={thStyle}>Participant Name</th>
              <th style={thStyle}>Category</th>
              <th style={thStyle}>Type</th>
              {showLength && <th style={thStyleRight}>Length (m)</th>}
              <th style={thStyleRight}>Latitude</th>
              <th style={thStyleRight}>Longitude</th>
            </tr>
          </thead>
          <tbody>
            {participants.map((row, index) => {
              const land = landRecords.find(
                (item) => item.id === row.landRecordId
              )
              const member = members.find((item) => item.id === row.memberId)

              return (
                <tr key={index}>
                  <td style={tdStyle}>{index + 1}</td>
                  <td style={tdStyle}>{land?.villageName ?? ''}</td>
                  <td style={tdStyle}>{land?.khasraNo ?? ''}</td>
                  <td style={tdStyle}>{land?.landOwner ?? ''}</td>
                  <td style={tdStyleRight}>
                    {land ? areaText(land.areaHa) : ''}
                  </td>
                  <td style={tdStyle}>
                    {land ? ownershipText(land.landType) : ''}
                  </td>
                  <td style={tdStyle}>{member?.familySssmId ?? ''}</td>
                  <td style={tdStyle}>{member?.memberSssmId ?? ''}</td>
                  <td style={tdStyle}>{member?.name ?? ''}</td>
                  <td style={tdStyle}>{member?.category ?? ''}</td>
                  <td style={tdStyle}>{participantTypeText(row.type)}</td>
                  {showLength && (
                    <td style={tdStyleRight}>{lengthCell(row.length)}</td>
                  )}
                  <td style={tdStyleRight}>{row.latitude}</td>
                  <td style={tdStyleRight}>{row.longitude}</td>
                </tr>
              )
            })}

            {showLength && (
              <tr style={totalRowStyle}>
                <td style={tdStyle} colSpan={11}>
                  Total Length
                </td>
                <td style={tdStyleRight}>
                  {lengthText(totalLengthOf(participants))}
                </td>
                <td style={tdStyle} colSpan={2}></td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const noticeStyle: CSSProperties = {
  margin: '0 0 12px',
  padding: '10px 14px',
  background: '#FFF8E1',
  border: '1px solid #E8D48A',
  borderRadius: '8px',
  fontSize: '14px',
}

const errorBoxStyle: CSSProperties = {
  padding: '12px 14px',
  background: '#FDECEA',
  border: '1px solid #E5A5A0',
  borderRadius: '8px',
  color: '#8A1C14',
}

const tableWrapStyle: CSSProperties = {
  overflowX: 'auto',
  background: '#FFFFFF',
  border: '1px solid #B8C4BE',
}

const tableStyle: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '14px',
}

const thStyle: CSSProperties = {
  padding: '8px 10px',
  textAlign: 'left',
  background: '#E4EAE7',
  borderBottom: '1px solid #8C9A94',
  borderRight: '1px solid #C3CCC7',
  fontSize: '12px',
}

const thStyleRight: CSSProperties = {
  ...thStyle,
  textAlign: 'right',
}

const tdStyle: CSSProperties = {
  padding: '8px 10px',
  borderBottom: '1px solid #E3E8E5',
  borderRight: '1px solid #E3E8E5',
  verticalAlign: 'top',
}

const tdStyleRight: CSSProperties = {
  ...tdStyle,
  textAlign: 'right',
  whiteSpace: 'nowrap',
}

const totalRowStyle: CSSProperties = {
  background: '#E8F2EB',
  fontWeight: 700,
}
