
import { useState } from 'react'
import AdminPage from './admin/AdminPage'
import LocationPage from './location/LocationPage'
import StateMasterPage from './masters/state/StateMasterPage'
import DistrictMasterPage from './masters/district/DistrictMasterPage'
import BlockMasterPage from './masters/block/BlockMasterPage'
import SubDistrictMasterPage from './masters/subdistrict/SubDistrictMasterPage'
import FederationMasterPage from './masters/federation/FederationMasterPage'
import LocationMasterPage from './masters/location/LocationMasterPage'
import BankMasterPage from './masters/bank/BankMasterPage'
import FunderMasterPage from './masters/funder/FunderMasterPage'
import ProgramMasterPage from './masters/program/ProgramMasterPage'
import StaffMasterPage from './masters/staff/StaffMasterPage'
import VendorMasterPage from './masters/vendors/VendorMasterPage'
import MaterialMasterPage from './masters/material/MaterialMasterPage'
import BackBar from './common/BackBar'
import WatershedAdminPage from './programs/watershed/WatershedAdminPage'

type Screen =
  | 'admin'
  | 'location'
  | 'bank'
  | 'state'
  | 'district'
  | 'block'
  | 'subdistrict'
  | 'federation'
  | 'location-master'
  | 'funder'
  | 'program'
  | 'staff'
  | 'vendor'
  | 'material'
  | 'watershed-admin'

export default function App() {
  const [screen, setScreen] = useState<Screen>('admin')

  return (
    <>
      <nav
        aria-label="Development preview navigation"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '10px',
          padding: '12px 20px',
          background: '#E8F2EB',
          borderBottom: '1px solid #B8D3C2',
          fontFamily: 'Arial, sans-serif',
        }}
      >
        <strong style={{ color: '#173A32', marginRight: '10px' }}>
          Preview screens:
        </strong>

        {([
          ['admin', 'Admin View'],
          ['location', 'Location View'],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={screen === value}
            onClick={() => setScreen(value)}
            style={{
              padding: '10px 16px',
              border: '1px solid #226C50',
              borderRadius: '8px',
              background: screen === value ? '#226C50' : '#FFFFFF',
              color: screen === value ? '#FFFFFF' : '#173A32',
              cursor: 'pointer',
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {screen === 'admin' && (
        <AdminPage
          onOpenStateMaster={() => setScreen('state')}
          onOpenDistrictMaster={() => setScreen('district')}
          onOpenBlockMaster={() => setScreen('block')}
          onOpenSubDistrictMaster={() => setScreen('subdistrict')}
          onOpenFederationMaster={() => setScreen('federation')}
          onOpenLocationMaster={() => setScreen('location-master')}
          onOpenBankMaster={() => setScreen('bank')}
          onOpenFunderMaster={() => setScreen('funder')}
          onOpenProgramMaster={() => setScreen('program')}
          onOpenStaffMaster={() => setScreen('staff')}
          onOpenVendorMaster={() => setScreen('vendor')}
          onOpenMaterialMaster={() => setScreen('material')}
          onOpenWatershed={() => setScreen('watershed-admin')}
        />
      )}

      {screen === 'location' && <LocationPage />}
      {screen === 'state' && (
        <>
          <BackBar
            label="Back to Admin"
            onBack={() => setScreen('admin')}
          />
          <StateMasterPage />
        </>
      )}
      {screen === 'district' && (
        <>
          <BackBar
            label="Back to Admin"
            onBack={() => setScreen('admin')}
          />
          <DistrictMasterPage />
        </>
      )}
      {screen === 'block' && (
        <>
          <BackBar
            label="Back to Admin"
            onBack={() => setScreen('admin')}
          />
          <BlockMasterPage />
        </>
      )}
      {screen === 'subdistrict' && (
        <>
          <BackBar
            label="Back to Admin"
            onBack={() => setScreen('admin')}
          />
          <SubDistrictMasterPage />
        </>
      )}
      {screen === 'federation' && (
        <>
          <BackBar
            label="Back to Admin"
            onBack={() => setScreen('admin')}
          />
          <FederationMasterPage />
        </>
      )}
      {screen === 'location-master' && (
        <>
          <BackBar
            label="Back to Admin"
            onBack={() => setScreen('admin')}
          />
          <LocationMasterPage />
        </>
      )}
      {screen === 'bank' && (
        <>
          <BackBar
            label="Back to Admin"
            onBack={() => setScreen('admin')}
          />
          <BankMasterPage />
        </>
      )}
      {screen === 'funder' && (
        <>
          <BackBar
            label="Back to Admin"
            onBack={() => setScreen('admin')}
          />
          <FunderMasterPage />
        </>
      )}
      {screen === 'program' && (
        <>
          <BackBar
            label="Back to Admin"
            onBack={() => setScreen('admin')}
          />
          <ProgramMasterPage />
        </>
      )}
      {screen === 'staff' && (
        <>
          <BackBar
            label="Back to Admin"
            onBack={() => setScreen('admin')}
          />
          <StaffMasterPage />
        </>
      )}
      {screen === 'vendor' && (
        <>
          <BackBar
            label="Back to Admin"
            onBack={() => setScreen('admin')}
          />
          <VendorMasterPage />
        </>
      )}
      {screen === 'material' && (
        <>
          <BackBar
            label="Back to Admin"
            onBack={() => setScreen('admin')}
          />
          <MaterialMasterPage />
        </>
      )}
      {screen === 'watershed-admin' && <WatershedAdminPage />}
    </>
  )
}
