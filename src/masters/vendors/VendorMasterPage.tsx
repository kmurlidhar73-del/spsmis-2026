
import React, { useEffect, useMemo, useState } from 'react'

type Bank = {
  id: string
  bankCode: string
  name: string
  ifscCode: string
  branchName: string
  remark: string
}

type District = {
  id: string
  districtName: string
  districtCensusCode: string
  stateId: string
  stateName: string
  stateCensusCode: string
}

type Vendor = {
  id: string
  vendorCode: string
  vendorName: string
  addressLine1: string
  addressLine2: string
  districtId: string
  districtName: string
  districtCensusCode: string
  stateId: string
  stateName: string
  stateCensusCode: string
  city: string
  pinCode: string
  country: string
  contactPerson: string
  contactNumber: string
  emailId: string
  gstRegistrationNo: string
  pan: string
  serviceTaxNo: string
  bankId: string
  bankName: string
  branchName: string
  ifscCode: string
  accountHolderName: string
  accountNumber: string
  note: string
}

type VendorForm = {
  vendorName: string
  addressLine1: string
  addressLine2: string
  districtId: string
  city: string
  pinCode: string
  country: string
  contactPerson: string
  contactNumber: string
  emailId: string
  gstRegistrationNo: string
  pan: string
  serviceTaxNo: string
  bankId: string
  accountHolderName: string
  accountNumber: string
  note: string
}

const emptyForm: VendorForm = {
  vendorName: '',
  addressLine1: '',
  addressLine2: '',
  districtId: '',
  city: '',
  pinCode: '',
  country: 'India',
  contactPerson: '',
  contactNumber: '',
  emailId: '',
  gstRegistrationNo: '',
  pan: '',
  serviceTaxNo: '',
  bankId: '',
  accountHolderName: '',
  accountNumber: '',
  note: '',
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '9px 11px',
  border: '1px solid #d1d5db',
  borderRadius: 5,
  fontSize: 13,
  boxSizing: 'border-box',
  outlineColor: '#2563eb',
}

const GREEN = '#226C50'

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 600,
  color: '#374151',
  marginBottom: 5,
}

const sectionStyle: React.CSSProperties = {
  fontSize: 14,
  fontWeight: 700,
  color: '#1f2937',
  borderBottom: '1px solid #e5e7eb',
  paddingBottom: 8,
  marginBottom: 12,
}

export default function VendorMasterPage({
  onClose,
}: {
  onClose?: () => void
}) {
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [banks, setBanks] = useState<Bank[]>([])
  const [districts, setDistricts] = useState<District[]>([])
  const [form, setForm] = useState<VendorForm>(emptyForm)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const [vendorSearch, setVendorSearch] = useState('')
  const [accountSearch, setAccountSearch] = useState('')

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadData = async () => {
    setLoading(true)
    setError('')

    try {
      const [vendorResponse, bankResponse, districtResponse] =
        await Promise.all([
          fetch('/api/vendors'),
          fetch('/api/banks'),
          fetch('/api/vendors/districts'),
        ])

      if (!vendorResponse.ok) {
        throw new Error('Unable to load vendors.')
      }

      if (!bankResponse.ok) {
        throw new Error('Unable to load Bank Master records.')
      }

      if (!districtResponse.ok) {
        throw new Error('Unable to load District Master records.')
      }

      const vendorData: Vendor[] = await vendorResponse.json()
      const bankData: Bank[] = await bankResponse.json()
      const districtData: District[] = await districtResponse.json()

      setVendors(vendorData)
      setBanks(bankData)
      setDistricts(districtData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const filteredVendors = useMemo(() => {
    return vendors.filter((vendor) => {
      const matchesName = (vendor.vendorName || '')
        .toLowerCase()
        .includes(vendorSearch.toLowerCase().trim())

      const matchesAccount = (vendor.accountNumber || '')
        .toLowerCase()
        .includes(accountSearch.toLowerCase().trim())

      return matchesName && matchesAccount
    })
  }, [vendors, vendorSearch, accountSearch])

  const selectedDistrict = districts.find(
    (district) => district.id === form.districtId
  )

  const selectedBank = banks.find(
    (bank) => bank.id === form.bankId
  )

  const updateField = (field: keyof VendorForm, value: string) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  const resetForm = () => {
    setForm({ ...emptyForm })
    setEditingId(null)
    setSelectedId(null)
    setError('')
  }

  const editVendor = (vendor: Vendor) => {
    setForm({
      vendorName: vendor.vendorName || '',
      addressLine1: vendor.addressLine1 || '',
      addressLine2: vendor.addressLine2 || '',
      districtId: vendor.districtId || '',
      city: vendor.city || '',
      pinCode: vendor.pinCode || '',
      country: vendor.country || 'India',
      contactPerson: vendor.contactPerson || '',
      contactNumber: vendor.contactNumber || '',
      emailId: vendor.emailId || '',
      gstRegistrationNo: vendor.gstRegistrationNo || '',
      pan: vendor.pan || '',
      serviceTaxNo: vendor.serviceTaxNo || '',
      bankId: vendor.bankId || '',
      accountHolderName: vendor.accountHolderName || '',
      accountNumber: vendor.accountNumber || '',
      note: vendor.note || '',
    })

    setEditingId(vendor.id)
    setSelectedId(vendor.id)
    setError('')
  }

  const saveVendor = async () => {
    if (!form.vendorName.trim()) {
      setError('Please enter Firm/Vendor Name.')
      return
    }

    if (!form.accountNumber.trim()) {
      setError('Account Number is required for a Vendor.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const url = editingId
        ? `/api/vendors/${editingId}`
        : '/api/vendors'

      const response = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(form),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Unable to save vendor.')
      }

      await loadData()
      resetForm()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save vendor.')
    } finally {
      setSaving(false)
    }
  }

  const deleteVendor = async () => {
    if (!selectedId) {
      setError('Please select a vendor to delete.')
      return
    }

    const confirmed = window.confirm(
      'Are you sure you want to delete this vendor?'
    )

    if (!confirmed) return

    setError('')

    try {
      const response = await fetch(`/api/vendors/${selectedId}`, {
        method: 'DELETE',
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Unable to delete vendor.')
      }

      await loadData()
      resetForm()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete vendor.')
    }
  }

  const field = (
    label: string,
    key: keyof VendorForm,
    placeholder = '',
    type = 'text'
  ) => (
    <div>
      <label style={labelStyle}>{label}</label>
      <input
        style={inputStyle}
        type={type}
        placeholder={placeholder}
        value={form[key]}
        onChange={(e) => updateField(key, e.target.value)}
      />
    </div>
  )

  const buttonStyle = (
    background: string,
    color = '#fff'
  ): React.CSSProperties => ({
    background,
    color,
    border: 'none',
    borderRadius: 5,
    padding: '9px 17px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  })

  return (
    <div
      style={{
        padding: 22,
        background: '#f8fafc',
        minHeight: '100vh',
        fontFamily: 'Arial, sans-serif',
        color: '#111827',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 20,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 22 }}>Vendor Master</h2>
          <p style={{ margin: '5px 0 0', color: '#6b7280', fontSize: 13 }}>
            Manage vendor and bank account details
          </p>
        </div>
      </div>

      {/* Buttons: top row, one colour (the software's green). */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 9,
          marginBottom: 16,
        }}
      >
        <button style={buttonStyle(GREEN)} onClick={resetForm}>
          Add
        </button>

        <button
          style={buttonStyle(GREEN)}
          onClick={() => {
            if (!selectedId) {
              setError('Please select a vendor to edit.')
              return
            }

            const vendor = vendors.find((v) => v.id === selectedId)

            if (vendor) editVendor(vendor)
          }}
        >
          Edit
        </button>

        <button style={buttonStyle(GREEN)} onClick={deleteVendor}>
          Delete
        </button>

        <button style={buttonStyle(GREEN)} onClick={resetForm}>
          Clear
        </button>

        <button style={buttonStyle(GREEN)} onClick={() => onClose?.()}>
          Close
        </button>
      </div>

      {error && (
        <div
          style={{
            background: '#fee2e2',
            color: '#991b1b',
            padding: 10,
            borderRadius: 5,
            marginBottom: 14,
            fontSize: 13,
          }}
        >
          {error}
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.5fr) minmax(300px, 1fr)',
          gap: 18,
          alignItems: 'start',
        }}
      >
        <div
          style={{
            background: '#fff',
            padding: 20,
            border: '1px solid #e5e7eb',
            borderRadius: 8,
          }}
        >
          <h3 style={sectionStyle}>Vendor Information</h3>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 13,
            }}
          >
            {field('Firm/Vendor Name *', 'vendorName')}

            <div>
              <label style={labelStyle}>Vendor Code</label>
              <input
                style={{ ...inputStyle, background: '#f3f4f6' }}
                value={
                  vendors.find((v) => v.id === editingId)?.vendorCode ||
                  'Auto-generated'
                }
                readOnly
              />
            </div>
          </div>

          <h3 style={{ ...sectionStyle, marginTop: 22 }}>
            Address Details
          </h3>

          <div style={{ display: 'grid', gap: 12 }}>
            {field('Address Line 1', 'addressLine1')}
            {field('Address Line 2', 'addressLine2')}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 13,
              marginTop: 12,
            }}
          >
            <div>
              <label style={labelStyle}>District</label>
              <select
                style={inputStyle}
                value={form.districtId}
                onChange={(e) => updateField('districtId', e.target.value)}
              >
                <option value="">Select District</option>

                {districts.map((district) => (
                  <option key={district.id} value={district.id}>
                    {district.districtName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={labelStyle}>State</label>
              <input
                style={{ ...inputStyle, background: '#f3f4f6' }}
                value={selectedDistrict?.stateName || ''}
                placeholder="Auto-filled from District"
                readOnly
              />
            </div>

            {field('City', 'city')}
            {field('PIN Code', 'pinCode')}
            {field('Country', 'country')}
          </div>

          <h3 style={{ ...sectionStyle, marginTop: 22 }}>
            Contact Details
          </h3>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 13,
            }}
          >
            {field('Contact Person', 'contactPerson')}
            {field('Contact Number', 'contactNumber', '', 'tel')}
            {field('Email ID', 'emailId', '', 'email')}
          </div>

          <h3 style={{ ...sectionStyle, marginTop: 22 }}>
            Registration Details
          </h3>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 13,
            }}
          >
            {field('GST Registration No.', 'gstRegistrationNo')}
            {field('PAN', 'pan')}
            {field('Service Tax No.', 'serviceTaxNo')}
          </div>

          <h3 style={{ ...sectionStyle, marginTop: 22 }}>
            Bank Details
          </h3>

          <div style={{ marginBottom: 13 }}>
            <label style={labelStyle}>Select Branch Name</label>

            <select
              style={inputStyle}
              value={form.bankId}
              onChange={(e) => updateField('bankId', e.target.value)}
            >
              <option value="">Select Branch</option>

              {banks.map((bank) => (
                <option key={bank.id} value={bank.id}>
                  {bank.branchName} — {bank.name}
                </option>
              ))}
            </select>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 13,
            }}
          >
            <div>
              <label style={labelStyle}>Bank Name</label>
              <input
                style={{ ...inputStyle, background: '#f3f4f6' }}
                value={selectedBank?.name || ''}
                readOnly
              />
            </div>

            <div>
              <label style={labelStyle}>IFSC Code</label>
              <input
                style={{ ...inputStyle, background: '#f3f4f6' }}
                value={selectedBank?.ifscCode || ''}
                readOnly
              />
            </div>

            {field('Account Holder Name', 'accountHolderName')}
            {field('Account Number *', 'accountNumber')}
          </div>

          <h3 style={{ ...sectionStyle, marginTop: 22 }}>
            Note / Remarks
          </h3>

          <textarea
            style={{
              ...inputStyle,
              minHeight: 75,
              resize: 'vertical',
            }}
            value={form.note}
            onChange={(e) => updateField('note', e.target.value)}
            placeholder="Enter remarks"
          />

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 9,
              marginTop: 20,
              borderTop: '1px solid #e5e7eb',
              paddingTop: 16,
            }}
          >
            <button
              style={buttonStyle(GREEN)}
              onClick={saveVendor}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>

        <div
          style={{
            background: '#fff',
            padding: 18,
            border: '1px solid #e5e7eb',
            borderRadius: 8,
          }}
        >
          <h3 style={sectionStyle}>Vendor List</h3>

          {loading && (
            <p style={{ fontSize: 13, color: '#6b7280' }}>
              Loading vendors...
            </p>
          )}

          <div
            style={{
              overflowX: 'auto',
              maxHeight: 530,
              overflowY: 'auto',
            }}
          >
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: 12,
                textAlign: 'left',
              }}
            >
              <thead>
                <tr style={{ background: '#f3f4f6' }}>
                  <th
                    style={{
                      padding: 9,
                      borderBottom: '1px solid #e5e7eb',
                    }}
                  >
                    Firm/Vendor Name
                  </th>

                  <th
                    style={{
                      padding: 9,
                      borderBottom: '1px solid #e5e7eb',
                    }}
                  >
                    Bank Account Details
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredVendors.map((vendor) => (
                  <tr
                    key={vendor.id}
                    onClick={() => {
                      setSelectedId(vendor.id)
                      setError('')
                    }}
                    onDoubleClick={() => editVendor(vendor)}
                    style={{
                      cursor: 'pointer',
                      background:
                        selectedId === vendor.id ? '#dbeafe' : '#fff',
                    }}
                  >
                    <td
                      style={{
                        padding: 9,
                        borderBottom: '1px solid #e5e7eb',
                        fontWeight: 600,
                      }}
                    >
                      {vendor.vendorName}

                      <div style={{ color: '#6b7280', marginTop: 3 }}>
                        {vendor.vendorCode}
                      </div>
                    </td>

                    <td
                      style={{
                        padding: 9,
                        borderBottom: '1px solid #e5e7eb',
                      }}
                    >
                      <div>{vendor.bankName || '—'}</div>

                      <div style={{ color: '#6b7280', marginTop: 3 }}>
                        {vendor.accountNumber || '—'}
                      </div>
                    </td>
                  </tr>
                ))}

                {!loading && filteredVendors.length === 0 && (
                  <tr>
                    <td
                      colSpan={2}
                      style={{
                        padding: 20,
                        textAlign: 'center',
                        color: '#6b7280',
                      }}
                    >
                      No vendors found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <h3 style={{ ...sectionStyle, marginTop: 22 }}>
            Search Vendors
          </h3>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
            }}
          >
            <div>
              <label style={labelStyle}>Search by Firm/Vendor Name</label>
              <input
                style={inputStyle}
                value={vendorSearch}
                onChange={(e) => setVendorSearch(e.target.value)}
                placeholder="Enter firm or vendor name"
              />
            </div>

            <div>
              <label style={labelStyle}>Search by Account Number</label>
              <input
                style={inputStyle}
                value={accountSearch}
                onChange={(e) => setAccountSearch(e.target.value)}
                placeholder="Enter account number"
              />
            </div>
          </div>

          <button
            style={{
              ...buttonStyle('#6b7280'),
              marginTop: 12,
            }}
            onClick={() => {
              setVendorSearch('')
              setAccountSearch('')
            }}
          >
            Clear Search
          </button>

          <p style={{ fontSize: 12, color: '#6b7280', marginTop: 14 }}>
            Showing {filteredVendors.length} of {vendors.length} vendors
          </p>

          <p style={{ fontSize: 11, color: '#6b7280' }}>
            Tip: Double-click a vendor to load its details for editing.
          </p>
        </div>
      </div>
    </div>
  )
}
