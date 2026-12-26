const express = require('express')

module.exports = function createHouseholdRouter(pool) {
  const router = express.Router({ mergeParams: true })

  function validId(value) {
    return (
      typeof value === 'string' &&
      /^[1-9]\d{0,18}$/.test(value) &&
      BigInt(value) <= 9223372036854775807n
    )
  }

  // Fixed-length / digits rules for IDs entered by the user.
  // Returns a message, or '' when the value is fine (or empty).
  function idProblem(label, value, pattern, hint) {
    if (value && !pattern.test(value)) {
      return `${label} must be ${hint}.`
    }

    return ''
  }

  function optionalText(value) {
    return typeof value === 'string' ? value.trim() || null : null
  }

  function handleError(error, res) {
    if (error.code === '23505') {
      const name = String(error.constraint)
      const known = [
        ['family_sssm', 'This Family SSSM ID already exists.'],
        ['member_sssm', 'This Member SSSM ID already exists.'],
        ['job_card_number', 'This Job Card Number already exists.'],
        ['job_card_member', 'This Job Card Member ID already exists.'],
      ].find(([part]) => name.includes(part))

      return res.status(409).json({
        message: known
          ? known[1]
          : 'An official identification number already exists. Check the Household and Member IDs.',
      })
    }

    if (error.code === '23503') {
      return res.status(400).json({
        message:
          'Check the selected Village, Location and Bank records.',
      })
    }

    if (error.code === '23514' || error.code === '23502') {
              console.error('Household validation:', {
        code: error.code,
        table: error.table,
        column: error.column,
        constraint: error.constraint,
      })
      return res.status(400).json({
        message:
          'Check mandatory fields, identification numbers and Mobile Number.',
      })
    }

    if (error.code === 'P0001') {
      return res.status(400).json({ message: error.message })
    }

    console.error('Household request failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the Household request.',
    })
  }

  const householdColumns = `
    h.id::text AS id,
    h.sps_code AS "spsCode",
    h.name,
    h.father_husband_name AS "fatherHusbandName",
    h.category,
    h.village_id::text AS "villageId",
    v.name AS "villageName",
    h.location_id::text AS "locationId",
    h.location_sps_code AS "locationSpsCode",
    h.family_sssm_id AS "familySssmId",
    h.job_card_number AS "jobCardNumber",
    h.remark
  `

  const memberColumns = `
    m.id::text AS id,
    m.sps_code AS "spsCode",
    m.household_id::text AS "householdId",
    m.location_id::text AS "locationId",
    m.location_sps_code AS "locationSpsCode",
    m.name,
    m.father_husband_name AS "fatherHusbandName",
    m.gender,
    m.physically_challenged AS "physicallyChallenged",
    m.member_sssm_id AS "memberSssmId",
    m.job_card_member_id AS "jobCardMemberId",
    m.voter_id AS "voterId",
    m.mobile_number AS "mobileNumber",
    m.account_holder_name AS "accountHolderName",
    m.account_number AS "accountNumber",
    m.bank_id::text AS "bankId",
    b.name AS "bankName",
    b.branch_name AS "branchName",
    b.ifsc_code AS "ifscCode",
    m.bank_remark AS "bankRemark"
  `

  router.use(async (req, res, next) => {
    if (!validId(req.params.locationId)) {
      return res.status(400).json({ message: 'Invalid Location.' })
    }

    try {
      const result = await pool.query(
        'SELECT id FROM public.locations WHERE id = $1',
        [req.params.locationId]
      )

      if (!result.rows.length) {
        return res.status(404).json({ message: 'Location not found.' })
      }

      next()
    } catch (error) {
      handleError(error, res)
    }
  })

  router.get('/', async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT ${householdColumns},
           (
             SELECT COUNT(*)::integer
             FROM public.members m
             WHERE m.household_id = h.id
           ) AS "memberCount"
         FROM public.households h
         JOIN public.villages v ON v.id = h.village_id
         WHERE h.location_id = $1
         ORDER BY h.name, h.id`,
        [req.params.locationId]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })
  router.get('/member-records', async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
           m.id::text AS id,
           m.household_id::text AS "householdId",
           m.name,
           m.father_husband_name AS "fatherHusbandName",
           v.name AS "villageName",
           h.family_sssm_id AS "familySssmId",
           h.job_card_number AS "jobCardNumber",
           m.member_sssm_id AS "memberSssmId",
           m.job_card_member_id AS "jobCardMemberId",
           m.account_number AS "accountNumber"
         FROM public.members m
         JOIN public.households h
           ON h.id = m.household_id
         JOIN public.villages v
           ON v.id = h.village_id
         WHERE h.location_id = $1
           AND m.location_id = $1
         ORDER BY m.name, m.father_husband_name, m.id`,
        [req.params.locationId]
      )

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })
  router.get('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Household ID.' })
    }

    try {
      // One query keeps household and member data in the same snapshot.
      const result = await pool.query(
        `SELECT ${householdColumns},
           COALESCE(
             (
               SELECT json_agg(member_data ORDER BY member_data."spsCode")
               FROM (
                 SELECT ${memberColumns}
                 FROM public.members m
                 LEFT JOIN public.banks b ON b.id = m.bank_id
                 WHERE m.household_id = h.id
               ) member_data
             ),
             '[]'::json
           ) AS members
         FROM public.households h
         JOIN public.villages v ON v.id = h.village_id
         WHERE h.id = $1 AND h.location_id = $2`,
        [req.params.id, req.params.locationId]
      )

      if (!result.rows.length) {
        return res.status(404).json({
          message: 'Household not found in this Location.',
        })
      }

      res.json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

    async function saveHousehold(req, res) {
    const isEditing = req.method === 'PUT'

    if (isEditing && !validId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid Household ID.',
      })
    }
    const body = req.body
    const name = optionalText(body?.name)
    const fatherHusbandName = optionalText(body?.fatherHusbandName)
    const villageId = optionalText(body?.villageId)
    const category = optionalText(body?.category)

    if (
      !name ||
      !fatherHusbandName ||
      !validId(villageId) ||
      !['SC', 'ST', 'OBC', 'GEN', 'Other'].includes(category)
    ) {
      return res.status(400).json({
        message: 'Enter Household Name, Father/Husband Name,Category and Village.',
      })
    }

    const familyProblem = idProblem(
      'Family SSSM ID',
      optionalText(body?.familySssmId),
      /^[0-9]{8}$/,
      'exactly 8 digits'
    )

    if (familyProblem) {
      return res.status(400).json({ message: familyProblem })
    }

    if (
      !Array.isArray(body?.members) ||
      body.members.length < 1 ||
      body.members.length > 99
    ) {
      return res.status(400).json({
        message: 'Add between 1 and 99 Members.',
      })
    }

    const members = []

    for (const member of body.members) {
       const values = {
        id: optionalText(member?.id),
        name: optionalText(member?.name),
        fatherHusbandName: optionalText(member?.fatherHusbandName),
        gender: optionalText(member?.gender),
        physicallyChallenged:
          optionalText(member?.physicallyChallenged),
        memberSssmId: optionalText(member?.memberSssmId),
        jobCardMemberId: optionalText(member?.jobCardMemberId),
        voterId: optionalText(member?.voterId)?.toUpperCase() || null,
        mobileNumber: optionalText(member?.mobileNumber),
        accountHolderName: optionalText(member?.accountHolderName),
        accountNumber: optionalText(member?.accountNumber),
        bankId: optionalText(member?.bankId),
        bankRemark: optionalText(member?.bankRemark) || '',
      }

      const memberProblem =
        idProblem(
          `Member SSSM ID of ${values.name || 'a Member'}`,
          values.memberSssmId,
          /^[0-9]{9}$/,
          'exactly 9 digits'
        ) ||
        idProblem(
          `Bank Account Number of ${values.name || 'a Member'}`,
          values.accountNumber,
          /^[0-9]{9,18}$/,
          'digits only (9 to 18 digits)'
        )

      if (memberProblem) {
        return res.status(400).json({ message: memberProblem })
      }

      if (
        !values.name ||
        !values.fatherHusbandName ||
        !['Male', 'Female', 'Other'].includes(values.gender) ||
        !['Y', 'N'].includes(values.physicallyChallenged)
      ) {
        return res.status(400).json({
        message:
        'Each Member needs Name, Father/Husband Name, Gender and Physically Challenged selection.',
        })
      }

      if (
        values.mobileNumber &&
        !/^[0-9]{10}$/.test(values.mobileNumber)
      ) {
        return res.status(400).json({
          message: 'Mobile Number must contain exactly 10 digits.',
        })
      }

      if (values.bankId && !validId(values.bankId)) {
        return res.status(400).json({
          message: 'Select a valid Bank record.',
        })
      }
      if (
        (values.id && !validId(values.id)) ||
        (!isEditing && values.id)
      ) {
        return res.status(400).json({
          message: 'Invalid Member record ID.',
        })
      }
      members.push(values)
    }

    let client

    try {
      client = await pool.connect()
      await client.query('BEGIN')
      if (isEditing) {
        const existing = await client.query(
          `SELECT id
           FROM public.households
           WHERE id = $1 AND location_id = $2
           FOR UPDATE`,
          [req.params.id, req.params.locationId]
        )

        if (!existing.rows.length) {
          await client.query('ROLLBACK')

          return res.status(404).json({
            message: 'Household not found in this Location.',
          })
        }

        const currentMembers = await client.query(
          `SELECT id::text AS id
           FROM public.members
           WHERE household_id = $1
           ORDER BY id
           FOR UPDATE`,
          [req.params.id]
        )

        const submittedIds = members
          .filter((member) => member.id)
          .map((member) => member.id)

        const currentIds = new Set(
          currentMembers.rows.map((member) => member.id)
        )

        if (
          new Set(submittedIds).size !== submittedIds.length ||
          submittedIds.some((id) => !currentIds.has(id)) ||
          currentMembers.rows.some(
            (member) => !submittedIds.includes(member.id)
          )
        ) {
          await client.query('ROLLBACK')

          return res.status(409).json({
            message:
              'Saved Members cannot be removed or moved through this form. Reopen the Household and try again.',
          })
        }
      }
      const village = await client.query(
        `SELECT id
         FROM public.villages
         WHERE id = $1 AND location_id = $2
         FOR SHARE`,
        [villageId, req.params.locationId]
      )

      if (!village.rows.length) {
        await client.query('ROLLBACK')

        return res.status(400).json({
          message: 'Select a Village belonging to this Location.',
        })
      }

      // Database triggers generate codes and fill Location fields.
            const householdValues = [
        name,
        category,
        villageId,
        optionalText(body.familySssmId),
        optionalText(body.jobCardNumber),
        optionalText(body.remark) || '',
        fatherHusbandName,
      ]

      const householdResult = isEditing
        ? await client.query(
            `UPDATE public.households
             SET name = $1,
                 category = $2,
                 village_id = $3,
                 family_sssm_id = $4,
                 job_card_number = $5,
                 remark = $6,
                 father_husband_name = $7
             WHERE id = $8 AND location_id = $9
             RETURNING id::text AS id, sps_code AS "spsCode"`,
            [
              ...householdValues,
              req.params.id,
              req.params.locationId,
            ]
          )
        : await client.query(
            `INSERT INTO public.households
               (name, category, village_id,
                family_sssm_id, job_card_number, remark,
                father_husband_name)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING id::text AS id, sps_code AS "spsCode"`,
            householdValues
          )
      const household = householdResult.rows[0]
      const savedMembers = []
  for (const member of members) {
        const memberValues = [
          household.id,
          member.name,
          member.gender,
          member.physicallyChallenged,
          member.memberSssmId,
          member.jobCardMemberId,
          member.voterId,
          member.mobileNumber,
          member.accountHolderName,
          member.accountNumber,
          member.bankId,
          member.bankRemark,
          member.fatherHusbandName,
        ]

        const result = member.id
          ? await client.query(
              `UPDATE public.members
               SET name = $2,
                   gender = $3,
                   physically_challenged = $4,
                   member_sssm_id = $5,
                   job_card_member_id = $6,
                   voter_id = $7,
                   mobile_number = $8,
                   account_holder_name = $9,
                   account_number = $10,
                   bank_id = $11,
                   bank_remark = $12,
                   father_husband_name = $13
               WHERE household_id = $1 AND id = $14
               RETURNING id::text AS id, sps_code AS "spsCode"`,
              [...memberValues, member.id]
            )
          : await client.query(
              `INSERT INTO public.members
                 (household_id, name, gender, physically_challenged,
                  member_sssm_id, job_card_member_id, voter_id,
                  mobile_number, account_holder_name, account_number,
                  bank_id, bank_remark, father_husband_name)
               VALUES (
                 $1, $2, $3, $4, $5, $6,
                 $7, $8, $9, $10, $11, $12, $13
               )
               RETURNING id::text AS id, sps_code AS "spsCode"`,
              memberValues
            )

        savedMembers.push(result.rows[0])
      }

      await client.query('COMMIT')

      res.status(isEditing ? 200 : 201).json({
        ...household,
        members: savedMembers,
        message: 'Household and Members saved successfully.',
      })
    } catch (error) {
      if (client) {
        await client.query('ROLLBACK').catch(() => {})
      }

      handleError(error, res)
    } finally {
      if (client) client.release()
    }
  }

  router.post('/', saveHousehold)
  router.put('/:id', saveHousehold)

  return router
}