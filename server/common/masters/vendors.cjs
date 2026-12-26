
const express = require('express')

module.exports = function createVendorRouter(pool) {
  const router = express.Router()

  const getVendorById = async (id) => {
    const result = await pool.query(
      `
      SELECT
        v.id::text AS id,
        v.vendor_code AS "vendorCode",
        v.vendor_name AS "vendorName",

        v.address_line1 AS "addressLine1",
        v.address_line2 AS "addressLine2",

        v.district_id::text AS "districtId",
        d.name AS "districtName",
        v.district_census_code AS "districtCensusCode",

        v.state_id::text AS "stateId",
        s.name AS "stateName",
        v.state_census_code AS "stateCensusCode",

        v.city,
        v.pin_code AS "pinCode",
        v.country,

        v.contact_person AS "contactPerson",
        v.contact_number AS "contactNumber",
        v.email_id AS "emailId",

        v.gst_registration_no AS "gstRegistrationNo",
        v.pan,
        v.service_tax_no AS "serviceTaxNo",

        v.bank_id::text AS "bankId",
        b.name AS "bankName",
        b.branch_name AS "branchName",
        b.ifsc_code AS "ifscCode",

        v.account_holder_name AS "accountHolderName",
        v.account_number AS "accountNumber",

        v.note,
        v.created_at AS "createdAt",
        v.updated_at AS "updatedAt"

      FROM vendors v
      LEFT JOIN districts d ON d.id = v.district_id
      LEFT JOIN states s ON s.id = v.state_id
      LEFT JOIN banks b ON b.id = v.bank_id
      WHERE v.id = $1
      `,
      [id]
    )

    return result.rows[0]
  }

  // Format rules for Vendor identification numbers. Empty values are fine
  // (the fields are optional); a filled value must match its format.
  // Capital letters and no spaces are applied automatically.
  function cleanVendorIds(body) {
    const text = (value) => String(value ?? '').trim()
    const compact = (value) => text(value).replace(/\s+/g, '')

    const pan = compact(body.pan).toUpperCase()
    const gst = compact(body.gstRegistrationNo).toUpperCase()
    const pin = compact(body.pinCode)
    const contact = compact(body.contactNumber)
    const account = compact(body.accountNumber)

    const rules = [
      [pan, /^[A-Z]{5}[0-9]{4}[A-Z]$/, 'PAN must be 10 characters like ABCDE1234F.'],
      [
        gst,
        /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
        'GST Registration No. must be 15 characters like 23ABCDE1234F1Z5.',
      ],
      [pin, /^[1-9][0-9]{5}$/, 'PIN Code must be exactly 6 digits.'],
      [contact, /^[0-9]{10}$/, 'Contact Number must be exactly 10 digits.'],
      [
        account,
        /^[0-9]{9,18}$/,
        'Account Number must be digits only (9 to 18 digits).',
      ],
    ]

    // A payment goes to a bank account, so the Account Number is required.
    if (!account) return { error: 'Account Number is required for a Vendor.' }

    for (const [value, pattern, message] of rules) {
      if (value && !pattern.test(value)) return { error: message }
    }

    body.pan = pan
    body.gstRegistrationNo = gst
    body.pinCode = pin
    body.contactNumber = contact
    body.accountNumber = account

    return {}
  }

  const handleError = (res, error) => {
    console.error('Vendor API error:', error)

    if (error.code === '23503') {
      return res.status(400).json({
        error: 'Selected District or Bank record is invalid.',
      })
    }

    if (error.code === '23505') {
      const name = String(error.constraint)
      const known = [
        ['pan', 'This PAN already belongs to another Vendor.'],
        ['gst', 'This GST Registration No. already belongs to another Vendor.'],
        [
          'account_number',
          'This Account Number is already saved for another Vendor.',
        ],
      ].find(([part]) => name.includes(part))

      return res.status(409).json({
        error: known ? known[1] : 'Duplicate vendor record.',
      })
    }

    return res.status(500).json({
      error: 'Vendor operation failed.',
    })
  }

  // GET: District dropdown data with linked State information
  router.get('/districts', async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          d.id::text AS id,
          d.name AS "districtName",
          d.census_code AS "districtCensusCode",
          d.state_id::text AS "stateId",
          s.name AS "stateName",
          s.census_code AS "stateCensusCode"
        FROM districts d
        INNER JOIN states s ON s.id = d.state_id
        ORDER BY d.name
      `)

      res.json(result.rows)
    } catch (error) {
      handleError(res, error)
    }
  })

  // GET: All vendors
  router.get('/', async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          v.id::text AS id,
          v.vendor_code AS "vendorCode",
          v.vendor_name AS "vendorName",

          v.address_line1 AS "addressLine1",
          v.address_line2 AS "addressLine2",

          v.district_id::text AS "districtId",
          d.name AS "districtName",
          v.district_census_code AS "districtCensusCode",

          v.state_id::text AS "stateId",
          s.name AS "stateName",
          v.state_census_code AS "stateCensusCode",

          v.city,
          v.pin_code AS "pinCode",
          v.country,

          v.contact_person AS "contactPerson",
          v.contact_number AS "contactNumber",
          v.email_id AS "emailId",

          v.gst_registration_no AS "gstRegistrationNo",
          v.pan,
          v.service_tax_no AS "serviceTaxNo",

          v.bank_id::text AS "bankId",
          b.name AS "bankName",
          b.branch_name AS "branchName",
          b.ifsc_code AS "ifscCode",

          v.account_holder_name AS "accountHolderName",
          v.account_number AS "accountNumber",

          v.note,
          v.created_at AS "createdAt",
          v.updated_at AS "updatedAt"

        FROM vendors v
        LEFT JOIN districts d ON d.id = v.district_id
        LEFT JOIN states s ON s.id = v.state_id
        LEFT JOIN banks b ON b.id = v.bank_id
        ORDER BY v.id
      `)

      res.json(result.rows)
    } catch (error) {
      handleError(res, error)
    }
  })

  // GET: One vendor
  router.get('/:id', async (req, res) => {
    try {
      const result = await getVendorById(req.params.id)

      if (!result) {
        return res.status(404).json({ error: 'Vendor not found.' })
      }

      res.json(result)
    } catch (error) {
      handleError(res, error)
    }
  })

  // POST: Add vendor
  router.post('/', async (req, res) => {
    const body = req.body || {}

    try {
      const vendorName = String(body.vendorName || '').trim()

      if (!vendorName) {
        return res.status(400).json({
          error: 'Firm/Vendor Name is required.',
        })
      }

      const idCheck = cleanVendorIds(body)

      if (idCheck.error) {
        return res.status(400).json({ error: idCheck.error })
      }

      const districtId = body.districtId || null
      const bankId = body.bankId || null

      if (districtId) {
        const districtCheck = await pool.query(
          'SELECT id FROM districts WHERE id = $1',
          [districtId]
        )

        if (districtCheck.rowCount === 0) {
          return res.status(400).json({
            error: 'Please select a valid District.',
          })
        }
      }

      const result = await pool.query(
        `
        INSERT INTO vendors (
          vendor_name,
          address_line1,
          address_line2,
          district_id,
          district_census_code,
          state_id,
          state_census_code,
          city,
          pin_code,
          country,
          contact_person,
          contact_number,
          email_id,
          gst_registration_no,
          pan,
          service_tax_no,
          bank_id,
          account_holder_name,
          account_number,
          note
        )
        SELECT
          $1, $2, $3,
          d.id, d.census_code,
          s.id, s.census_code,
          $4, $5, $6,
          $7, $8, $9,
          $10, $11, $12,
          b.id, $13, $14, $15
        FROM (SELECT 1) AS source
        LEFT JOIN districts d ON d.id = $16
        LEFT JOIN states s ON s.id = d.state_id
        LEFT JOIN banks b ON b.id = $17
        WHERE ($16::bigint IS NULL OR d.id IS NOT NULL)
          AND ($17::bigint IS NULL OR b.id IS NOT NULL)
        RETURNING id::text AS id
        `,
        [
          vendorName,
          body.addressLine1 || null,
          body.addressLine2 || null,
          body.city || null,
          body.pinCode || null,
          body.country || 'India',
          body.contactPerson || null,
          body.contactNumber || null,
          body.emailId || null,
          body.gstRegistrationNo || null,
          body.pan || null,
          body.serviceTaxNo || null,
          body.accountHolderName || null,
          body.accountNumber || null,
          body.note || '',
          districtId,
          bankId,
        ]
      )

      if (result.rowCount === 0) {
        return res.status(400).json({
          error: 'Selected District or Bank record is invalid.',
        })
      }

      const vendor = await getVendorById(result.rows[0].id)
      res.status(201).json(vendor)
    } catch (error) {
      handleError(res, error)
    }
  })

  // PUT: Update vendor
  router.put('/:id', async (req, res) => {
    const body = req.body || {}

    try {
      const vendorName = String(body.vendorName || '').trim()

      if (!vendorName) {
        return res.status(400).json({
          error: 'Firm/Vendor Name is required.',
        })
      }

      const idCheck = cleanVendorIds(body)

      if (idCheck.error) {
        return res.status(400).json({ error: idCheck.error })
      }

      const districtId = body.districtId || null
      const bankId = body.bankId || null

      if (districtId) {
        const districtCheck = await pool.query(
          'SELECT id FROM districts WHERE id = $1',
          [districtId]
        )

        if (districtCheck.rowCount === 0) {
          return res.status(400).json({
            error: 'Please select a valid District.',
          })
        }
      }

      const result = await pool.query(
        `
        UPDATE vendors v
        SET
          vendor_name = $1,
          address_line1 = $2,
          address_line2 = $3,

          district_id = d.id,
          district_census_code = d.census_code,

          state_id = s.id,
          state_census_code = s.census_code,

          city = $4,
          pin_code = $5,
          country = $6,

          contact_person = $7,
          contact_number = $8,
          email_id = $9,

          gst_registration_no = $10,
          pan = $11,
          service_tax_no = $12,

          bank_id = b.id,
          account_holder_name = $13,
          account_number = $14,
          note = $15,

          updated_at = NOW()

        FROM (SELECT 1) AS source
        LEFT JOIN districts d ON d.id = $16
        LEFT JOIN states s ON s.id = d.state_id
        LEFT JOIN banks b ON b.id = $17

        WHERE v.id = $18
          AND ($16::bigint IS NULL OR d.id IS NOT NULL)
          AND ($17::bigint IS NULL OR b.id IS NOT NULL)

        RETURNING v.id::text AS id
        `,
        [
          vendorName,
          body.addressLine1 || null,
          body.addressLine2 || null,
          body.city || null,
          body.pinCode || null,
          body.country || 'India',
          body.contactPerson || null,
          body.contactNumber || null,
          body.emailId || null,
          body.gstRegistrationNo || null,
          body.pan || null,
          body.serviceTaxNo || null,
          body.accountHolderName || null,
          body.accountNumber || null,
          body.note || '',
          districtId,
          bankId,
          req.params.id,
        ]
      )

      if (result.rowCount === 0) {
        return res.status(404).json({
          error: 'Vendor not found or selected District/Bank is invalid.',
        })
      }

      const vendor = await getVendorById(result.rows[0].id)
      res.json(vendor)
    } catch (error) {
      handleError(res, error)
    }
  })

  // DELETE: Remove vendor
  router.delete('/:id', async (req, res) => {
    try {
      const result = await pool.query(
        'DELETE FROM vendors WHERE id = $1 RETURNING id',
        [req.params.id]
      )

      if (result.rowCount === 0) {
        return res.status(404).json({
          error: 'Vendor not found.',
        })
      }

      res.json({ message: 'Vendor deleted successfully.' })
    } catch (error) {
      handleError(res, error)
    }
  })

  return router
}
