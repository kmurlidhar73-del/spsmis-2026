const express = require('express')

// Estimate approval flow (Watershed).
//   Draft -> Submitted -> Technically Sanctioned -> Administratively
//   Sanctioned [-> Competent Authority when above the limit] -> locked.
// Reject always goes back to Draft with a written remark.
// Cancel: SPS level or Competent Authority, with a reason.
module.exports = function (pool) {
  const router = express.Router()

  const LABEL = {
    draft: 'Draft',
    submitted: 'Submitted',
    technically_sanctioned: 'Technically Sanctioned',
    administratively_sanctioned: 'Administratively Sanctioned',
    pending_competent_authority: 'Sent to Competent Authority',
    approved_by_competent_authority: 'Approved by Competent Authority',
    cancelled: 'Cancelled',
  }

  // Which role works on which status, and what happens on Approve.
  const STEP = {
    submitted: { role: 'PROGRAM_COORDINATOR', action: 'technical_sanction' },
    technically_sanctioned: { role: 'SPS_LEVEL', action: 'administrative_sanction' },
    pending_competent_authority: {
      role: 'COMPETENT_AUTHORITY',
      action: 'competent_approval',
    },
  }

  const CANCEL_ROLES = {
    SPS_LEVEL: [
      'submitted',
      'technically_sanctioned',
      'administratively_sanctioned',
      'pending_competent_authority',
      'approved_by_competent_authority',
    ],
    COMPETENT_AUTHORITY: [
      'pending_competent_authority',
      'approved_by_competent_authority',
    ],
  }

  function validId(value) {
    return /^[1-9]\d{0,17}$/.test(String(value))
  }

  function fail(status, message) {
    const error = new Error(message)
    error.http = status
    return error
  }

  function sendError(error, res) {
    if (error.http) {
      return res.status(error.http).json({ message: error.message })
    }

    console.error('Estimate approval failed. Code:', error.code)

    res.status(500).json({
      message: 'Unable to complete the request. Please try again.',
    })
  }

  async function inTransaction(work) {
    const client = await pool.connect()

    try {
      await client.query('BEGIN')
      const result = await work(client)
      await client.query('COMMIT')
      return result
    } catch (error) {
      await client.query('ROLLBACK').catch(() => null)
      throw error
    } finally {
      client.release()
    }
  }

  async function limitAmount(client) {
    const row = await client.query(
      `SELECT value FROM public.system_settings
       WHERE key = 'competent_authority_limit'`
    )
    const value = Number(row.rows[0]?.value)

    return Number.isFinite(value) && value > 0 ? value : 2000000
  }

  async function userProgramCodes(user) {
    const rows = await pool.query(
      `SELECT p.code FROM public.user_programs up
       JOIN public.programs p ON p.id = up.program_id
       WHERE up.user_id = $1`,
      [user.id]
    )

    return rows.rows.map((row) => row.code)
  }

  async function log(client, estimate, action, from, to, user, remark) {
    await client.query(
      `INSERT INTO public.estimate_actions
         (estimate_id, estimate_code, action, from_status, to_status,
          actor_id, actor_name, actor_role, remark)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        estimate.id,
        estimate.display_code ?? estimate.sps_code,
        action,
        from,
        to,
        user.id,
        user.fullName,
        user.roleCode,
        remark || '',
      ]
    )
  }

  async function lockEstimate(client, id) {
    const found = await client.query(
      `SELECT e.*, e.id::text AS id_text,
              public.estimate_display_code(e.id) AS display_code
       FROM public.watershed_estimates e
       WHERE e.id = $1
       FOR UPDATE`,
      [id]
    )

    if (found.rows.length === 0) throw fail(404, 'Estimate not found.')

    return found.rows[0]
  }

  // The Location level works only on its own Location.
  function checkOwnLocation(user, estimate) {
    if (
      user.levelCode === 'LOCATION' &&
      String(user.locationId) !== String(estimate.location_id)
    ) {
      throw fail(403, 'This is not your Location.')
    }
  }

  async function nextSanctionNumber(client, estimate) {
    const names = await client.query(
      `SELECT f.short_name AS funder, l.short_name AS location,
              s.short_name AS structure, v.name AS village
       FROM public.watershed_estimates e
       LEFT JOIN public.funders f ON f.id = e.funder_id
       JOIN public.locations l ON l.id = e.location_id
       JOIN public.watershed_structures s ON s.code = e.structure_code
       JOIN public.villages v ON v.id = e.village_id
       WHERE e.id = $1`,
      [estimate.id]
    )

    const row = names.rows[0]

    if (!row.funder) {
      throw fail(
        409,
        'This estimate has no Funding agency (or the Funder has no short ' +
          'name). Ask the Program Officer to fix it and send it again.'
      )
    }

    if (!row.location || !row.structure) {
      throw fail(
        409,
        'The Location or the Structure has no short name. Fill it in the ' +
          'master first.'
      )
    }

    const counter = await client.query(
      `INSERT INTO public.location_sanction_counters (location_id, last_serial)
       VALUES ($1, 1)
       ON CONFLICT (location_id)
       DO UPDATE SET last_serial = location_sanction_counters.last_serial + 1
       RETURNING last_serial`,
      [estimate.location_id]
    )

    const serial = counter.rows[0].last_serial
    const padded = String(serial).padStart(3, '0')

    return {
      serial,
      village: row.village,
      number: `${row.funder}/${row.location}/${row.structure}/${row.village}/${padded}`,
    }
  }


  // ---- Funding, decided by the SPS level together with the AS ----------
  function money(value) {
    const number = Number(value)

    if (!Number.isFinite(number)) return null

    return Math.round(number * 100) / 100
  }

  async function projectFor(client, projectId, estimate) {
    const found = await client.query(
      `SELECT pr.id::text AS id, pr.name, pr.funder_id::text AS "funderId"
       FROM public.watershed_projects pr
       JOIN public.watershed_project_locations pl
         ON pl.project_id = pr.id AND pl.location_id = $2
       JOIN public.watershed_project_villages pv
         ON pv.project_id = pr.id AND pv.village_id = $3
       WHERE pr.id = $1`,
      [projectId, estimate.location_id, estimate.village_id]
    )

    if (found.rows.length === 0) {
      throw fail(
        400,
        'The selected Project must include this Location and this Village.'
      )
    }

    return found.rows[0]
  }

  // The number keeps its serial and village; the Funder part follows the
  // (new) Project.
  async function rebuiltNumber(client, estimate, funderId) {
    const names = await client.query(
      `SELECT f.short_name AS funder, l.short_name AS location,
              s.short_name AS structure
       FROM public.funders f, public.locations l, public.watershed_structures s
       WHERE f.id = $1 AND l.id = $2 AND s.code = $3`,
      [funderId, estimate.location_id, estimate.structure_code]
    )

    const row = names.rows[0]

    if (!row?.funder) {
      throw fail(409, 'The new Project\'s Funder has no short name. Fill it in Funder Master first.')
    }

    const padded = String(estimate.sanction_serial).padStart(3, '0')

    const suffix =
      estimate.revision_no > 0 ? ` Revised ${estimate.revision_no}` : ''

    return `${row.funder}/${row.location}/${row.structure}/${estimate.village_name_at_ts}/${padded}${suffix}`
  }

  // Applies the funding part of the body (all optional) and saves it.
  async function applyFunding(client, estimate, body) {
    let projectId = estimate.project_id ? String(estimate.project_id) : null
    let funderId = estimate.funder_id ? String(estimate.funder_id) : null
    let projectName = estimate.project_name
    let number = estimate.sanction_number
    let coProjectId = estimate.co_project_id
      ? String(estimate.co_project_id)
      : null
    let coAmount = estimate.co_fund_amount

    const newProject = body?.projectId ? String(body.projectId) : ''

    if (newProject && newProject !== projectId) {
      if (!validId(newProject)) throw fail(400, 'Select a valid Project.')

      const project = await projectFor(client, newProject, estimate)

      projectId = project.id
      projectName = project.name

      if (project.funderId !== funderId) {
        funderId = project.funderId
        number = await rebuiltNumber(client, estimate, funderId)
      }
    }

    if (body && 'coProjectId' in body) {
      const coWanted = body.coProjectId ? String(body.coProjectId) : ''

      if (!coWanted) {
        coProjectId = null
        coAmount = null
      } else {
        if (!validId(coWanted)) throw fail(400, 'Select a valid co-funder Project.')

        if (coWanted === projectId) {
          throw fail(400, 'The co-funder Project must be different from the main Project.')
        }

        await projectFor(client, coWanted, estimate)

        const amount = money(body.coFundAmount)

        if (amount === null || amount <= 0) {
          throw fail(400, 'Enter the Co-fund amount.')
        }

        if (
          amount + Number(estimate.community_contribution ?? 0) >=
          Number(estimate.grand_total)
        ) {
          throw fail(
            400,
            'Co-fund plus Community contribution must be less than the Estimated cost.'
          )
        }

        coProjectId = coWanted
        coAmount = amount
      }
    }

    await client.query(
      `UPDATE public.watershed_estimates
       SET project_id = $2, funder_id = $3, project_name = $4,
           sanction_number = $5, co_project_id = $6, co_fund_amount = $7
       WHERE id = $1`,
      [estimate.id, projectId, funderId, projectName, number,
       coProjectId, coAmount]
    )

    return number
  }

  const summaryColumns = `
    e.id::text AS id, public.estimate_display_code(e.id) AS "spsCode", e.status,
    e.work_name AS "workName", e.grand_total::text AS "grandTotal",
    e.structure_code AS "structureCode", s.name AS "structureName",
    e.location_id::text AS "locationId", l.name AS "locationName",
    l.sps_code AS "locationSpsCode",
    v.name AS "villageName", e.remark,
    e.sanction_number AS "sanctionNumber",
    e.submitted_at AS "submittedAt", e.updated_at AS "updatedAt"
  `

  const summaryFrom = `
    FROM public.watershed_estimates e
    JOIN public.watershed_structures s ON s.code = e.structure_code
    JOIN public.locations l ON l.id = e.location_id
    JOIN public.villages v ON v.id = e.village_id
  `

  // "Pending for me": what this person should act on now.
  // Details for the TS / AS letters of the chosen estimates (?ids=1,2,3).
  // Only estimates that already have the sanction asked for are returned.
  router.get('/letters', async (req, res) => {
    const ids = String(req.query.ids || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)

    if (ids.length === 0 || ids.length > 200 || !ids.every(validId)) {
      return res.status(400).json({ message: 'Choose the estimates first.' })
    }

    try {
      const result = await pool.query(
        `SELECT
           e.id::text AS id,
           public.estimate_display_code(e.id) AS "estimateCode",
           e.status,
           e.work_name AS "workName",
           s.name AS "structureName",
           v.name AS "villageName",
           p.name AS "panchayatName",
           b.name AS "blockName",
           d.name AS "districtName",
           loc.name AS "locationName",
           lr.khasra_no AS "khasraNo",
           lr.land_owner AS "landOwner",
           lr.land_type AS "landType",
           trim_scale(e.latitude)::text AS latitude,
           trim_scale(e.longitude)::text AS longitude,
           e.project_name AS "projectName",
           f.name AS "funderName",
           sor.sps_code AS "sorCode",
           to_char(sor.applied_date, 'YYYY-MM-DD') AS "sorDate",
           e.sanction_number AS "sanctionNumber",
           e.ts_at AS "technicalSanctionAt",
           e.as_at AS "administrativeSanctionAt",
           e.grand_total::text AS "grandTotal",
           trim_scale(e.labour_cost)::text AS "labourCost",
           trim_scale(e.community_contribution)::text AS "communityContribution",
           trim_scale(e.wage_rate)::text AS "wageRate",
           trim_scale(e.skilled_labour_cost)::text AS "skilledLabourCost",
           trim_scale(e.skilled_wage_rate)::text AS "skilledWageRate",
           e.co_fund_amount::text AS "coFundAmount",
           (SELECT cp.name FROM public.watershed_projects cp
             WHERE cp.id = e.co_project_id) AS "coProjectName",
           (SELECT cf.name FROM public.watershed_projects cp
             JOIN public.funders cf ON cf.id = cp.funder_id
             WHERE cp.id = e.co_project_id) AS "coFunderName",
           (SELECT a.actor_name FROM public.estimate_actions a
             WHERE a.estimate_id = e.id AND a.action = 'technical_sanction'
             ORDER BY a.created_at DESC, a.id DESC LIMIT 1) AS "tsOfficer"
         FROM public.watershed_estimates e
         JOIN public.watershed_structures s ON s.code = e.structure_code
         JOIN public.watershed_sor_entries sor ON sor.id = e.sor_entry_id
         JOIN public.villages v ON v.id = e.village_id
         JOIN public.panchayats p ON p.id = v.panchayat_id
         JOIN public.blocks b ON b.id = p.block_id
         JOIN public.districts d ON d.id = p.district_id
         JOIN public.locations loc ON loc.id = e.location_id
         LEFT JOIN public.land_records lr ON lr.id = e.land_record_id
         LEFT JOIN public.funders f ON f.id = e.funder_id
         WHERE e.id = ANY($1::bigint[])
         ORDER BY e.sanction_serial NULLS LAST, e.id`,
        [ids]
      )

      res.json(result.rows)
    } catch (error) {
      sendError(error, res)
    }
  })

  router.get('/pending/mine', async (req, res) => {
    const user = req.user

    try {
      let where = null
      const params = []

      if (user.roleCode === 'PROGRAM_OFFICER' || user.roleCode === 'DATA_ENTRY') {
        // Sent back with a remark, in his own Location.
        where = `e.status = 'draft' AND e.remark <> '' AND e.location_id = $1`
        params.push(user.locationId)

        if (user.roleCode === 'DATA_ENTRY') where = null
      } else if (user.roleCode === 'PROGRAM_COORDINATOR') {
        where = `e.status = 'submitted'`
      } else if (user.roleCode === 'SPS_LEVEL') {
        where = `e.status = 'technically_sanctioned'`
      } else if (user.roleCode === 'COMPETENT_AUTHORITY') {
        where = `e.status = 'pending_competent_authority'`
      }

      if (!where) return res.json([])

      if (
        user.roleCode === 'PROGRAM_COORDINATOR' ||
        user.roleCode === 'SPS_LEVEL'
      ) {
        const codes = await userProgramCodes(user)

        if (!codes.includes('WS')) return res.json([])
      }

      const result = await pool.query(
        `SELECT ${summaryColumns} ${summaryFrom}
         WHERE ${where}
         ORDER BY e.submitted_at NULLS LAST, e.id`,
        params
      )

      res.json(result.rows)
    } catch (error) {
      sendError(error, res)
    }
  })

  router.get('/:id/history', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    try {
      const result = await pool.query(
        `SELECT action, from_status AS "fromStatus", to_status AS "toStatus",
                actor_name AS "actorName", actor_role AS "actorRole",
                remark, created_at AS "createdAt"
         FROM public.estimate_actions
         WHERE estimate_id = $1
         ORDER BY created_at, id`,
        [req.params.id]
      )

      res.json(result.rows)
    } catch (error) {
      sendError(error, res)
    }
  })

  // What the signed-in person may do with this estimate right now.
  router.get('/:id/can', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    try {
      const found = await pool.query(
        `SELECT e.status, e.location_id, e.grand_total, e.sanction_number,
                e.revision_no,
                (SELECT p.grand_total::text FROM public.watershed_estimates p
                  WHERE COALESCE(p.revision_of, p.id) = COALESCE(e.revision_of, e.id)
                    AND p.revision_no = e.revision_no - 1) AS previous_total,
                NOT EXISTS (SELECT 1 FROM public.watershed_estimates n
                  WHERE COALESCE(n.revision_of, n.id) = COALESCE(e.revision_of, e.id)
                    AND n.revision_no > e.revision_no
                    AND n.status <> 'cancelled') AS is_latest
         FROM public.watershed_estimates e WHERE e.id = $1`,
        [req.params.id]
      )

      if (found.rows.length === 0) {
        return res.status(404).json({ message: 'Estimate not found.' })
      }

      const { status, location_id: locationId } = found.rows[0]
      const user = req.user
      const role = user.roleCode
      const ownLocation =
        user.levelCode !== 'LOCATION' ||
        String(user.locationId) === String(locationId)
      const step = STEP[status]

      res.json({
        status,
        statusLabel: LABEL[status] ?? status,
        sanctionNumber: found.rows[0].sanction_number ?? '',
        canSubmit:
          role === 'PROGRAM_OFFICER' && ownLocation && status === 'draft',
        canRevise:
          role === 'PROGRAM_OFFICER' &&
          ownLocation &&
          found.rows[0].is_latest &&
          (status === 'administratively_sanctioned' ||
            status === 'approved_by_competent_authority'),
        revisionNo: found.rows[0].revision_no,
        previousTotal: found.rows[0].previous_total ?? '',
        canApprove: Boolean(step && step.role === role),
        approveLabel: step
          ? {
              technical_sanction: 'Approve (Technical Sanction)',
              administrative_sanction: 'Approve (Administrative Sanction)',
              competent_approval: 'Approve (Competent Authority)',
            }[step.action]
          : '',
        canReject: Boolean(step && step.role === role),
        fundingEditable: role === 'SPS_LEVEL' && status === 'technically_sanctioned',
        canCancel: Boolean(CANCEL_ROLES[role]?.includes(status)),
        canDelete:
          (role === 'PROGRAM_ADMIN' || role === 'SUPER_ADMIN') &&
          status === 'draft',
      })
    } catch (error) {
      sendError(error, res)
    }
  })

  // Program Officer: send to the Program level.
  router.post('/:id/submit', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    try {
      const updated = await inTransaction(async (client) => {
        const estimate = await lockEstimate(client, req.params.id)

        if (req.user.roleCode !== 'PROGRAM_OFFICER') {
          throw fail(403, 'Only the Program Officer can submit an estimate.')
        }

        checkOwnLocation(req.user, estimate)

        if (estimate.status !== 'draft') {
          throw fail(409, 'Only a Draft can be submitted.')
        }

        if (!(Number(estimate.grand_total) > 0)) {
          throw fail(409, 'Enter the Estimated Amount before submitting.')
        }

        if (!estimate.funder_id) {
          throw fail(409, 'Select the Funding agency before submitting.')
        }

        if (estimate.labour_cost === null || estimate.wage_rate === null) {
          throw fail(
            409,
            'Enter the Labour cost and the Wage rate in Basic Information ' +
              'before submitting.'
          )
        }

        await client.query(
          `UPDATE public.watershed_estimates
           SET status = 'submitted', remark = '', submitted_at = NOW(),
               submitted_by = $2, updated_at = NOW()
           WHERE id = $1`,
          [estimate.id, req.user.id]
        )

        await log(client, estimate, 'submit', 'draft', 'submitted', req.user, '')

        return { status: 'submitted' }
      })

      res.json(updated)
    } catch (error) {
      sendError(error, res)
    }
  })

  router.post('/:id/approve', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    try {
      const result = await inTransaction(async (client) => {
        const estimate = await lockEstimate(client, req.params.id)
        const step = STEP[estimate.status]
        const role = req.user.roleCode

        if (!step) {
          throw fail(
            409,
            'This estimate is not waiting for approval (it may already ' +
              'have been approved by someone else).'
          )
        }

        if (step.role !== role) {
          throw fail(403, 'This estimate is not waiting for your role.')
        }

        if (String(estimate.submitted_by) === String(req.user.id)) {
          throw fail(403, 'You cannot approve an estimate you submitted.')
        }

        if (role !== 'COMPETENT_AUTHORITY') {
          const codes = await userProgramCodes(req.user)

          if (!codes.includes('WS')) {
            throw fail(403, 'You do not have access to this Program.')
          }
        }

        const from = estimate.status

        if (step.action === 'technical_sanction') {
          let serial = estimate.sanction_serial
          let number = estimate.sanction_number
          let village = estimate.village_name_at_ts

          // A number is given once. After a reject it is kept.
          if (!number && estimate.revision_no > 0) {
            // A revision keeps the original's number, with " Revised N".
            const root = await client.query(
              `SELECT sanction_number, sanction_serial, village_name_at_ts
               FROM public.watershed_estimates WHERE id = $1`,
              [estimate.revision_of]
            )

            const base = root.rows[0]

            if (!base?.sanction_number) {
              throw fail(409, 'The original estimate has no sanction number.')
            }

            serial = base.sanction_serial
            village = base.village_name_at_ts
            number = `${base.sanction_number} Revised ${estimate.revision_no}`
          } else if (!number) {
            const made = await nextSanctionNumber(client, estimate)
            serial = made.serial
            number = made.number
            village = made.village
          }

          await client.query(
            `UPDATE public.watershed_estimates
             SET status = 'technically_sanctioned', sanction_serial = $2,
                 sanction_number = $3, village_name_at_ts = $4,
                 ts_at = NOW(), ts_by = $5, updated_at = NOW()
             WHERE id = $1`,
            [estimate.id, serial, number, village, req.user.id]
          )

          await log(client, estimate, 'technical_sanction', from,
            'technically_sanctioned', req.user, number)

          return { status: 'technically_sanctioned', sanctionNumber: number }
        }

        if (step.action === 'administrative_sanction') {
          const finalNumber = await applyFunding(client, estimate, req.body)
          estimate.sanction_number = finalNumber
          const limit = await limitAmount(client)
          const above = Number(estimate.grand_total) > limit
          const next = above
            ? 'pending_competent_authority'
            : 'administratively_sanctioned'

          await client.query(
            `UPDATE public.watershed_estimates
             SET status = $2, as_at = NOW(), as_by = $3, updated_at = NOW()
             WHERE id = $1`,
            [estimate.id, next, req.user.id]
          )

          await log(client, estimate, 'administrative_sanction', from, next,
            req.user, '')

          return { status: next, sanctionNumber: finalNumber }
        }

        await client.query(
          `UPDATE public.watershed_estimates
           SET status = 'approved_by_competent_authority', ca_at = NOW(),
               ca_by = $2, updated_at = NOW()
           WHERE id = $1`,
          [estimate.id, req.user.id]
        )

        await log(client, estimate, 'competent_approval', from,
          'approved_by_competent_authority', req.user, '')

        return {
          status: 'approved_by_competent_authority',
          sanctionNumber: estimate.sanction_number,
        }
      })

      res.json(result)
    } catch (error) {
      sendError(error, res)
    }
  })

  router.post('/:id/reject', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    const remark = typeof req.body?.remark === 'string' ? req.body.remark.trim() : ''

    if (!remark) {
      return res.status(400).json({ message: 'Write the reason for rejecting.' })
    }

    if (remark.length > 1000) {
      return res.status(400).json({ message: 'The remark is too long.' })
    }

    try {
      await inTransaction(async (client) => {
        const estimate = await lockEstimate(client, req.params.id)
        const step = STEP[estimate.status]

        if (!step) {
          throw fail(409, 'This estimate is not waiting for approval.')
        }

        if (step.role !== req.user.roleCode) {
          throw fail(403, 'This estimate is not waiting for your role.')
        }

        await client.query(
          `UPDATE public.watershed_estimates
           SET status = 'draft', remark = $2, ts_at = NULL, ts_by = NULL,
               as_at = NULL, as_by = NULL, updated_at = NOW()
           WHERE id = $1`,
          [estimate.id, remark]
        )

        await log(client, estimate, 'reject', estimate.status, 'draft',
          req.user, remark)
      })

      res.json({ status: 'draft' })
    } catch (error) {
      sendError(error, res)
    }
  })

  router.post('/:id/cancel', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    const reason = typeof req.body?.remark === 'string' ? req.body.remark.trim() : ''

    if (!reason) {
      return res.status(400).json({ message: 'Write the reason for cancelling.' })
    }

    if (reason.length > 1000) {
      return res.status(400).json({ message: 'The reason is too long.' })
    }

    try {
      await inTransaction(async (client) => {
        const estimate = await lockEstimate(client, req.params.id)
        const allowed = CANCEL_ROLES[req.user.roleCode]

        if (!allowed) {
          throw fail(403, 'Your role cannot cancel an estimate.')
        }

        if (!allowed.includes(estimate.status)) {
          throw fail(409, 'This estimate cannot be cancelled at this stage.')
        }

        await client.query(
          `UPDATE public.watershed_estimates
           SET status = 'cancelled', cancelled_at = NOW(), cancelled_by = $2,
               cancel_reason = $3, updated_at = NOW()
           WHERE id = $1`,
          [estimate.id, req.user.id, reason]
        )

        await log(client, estimate, 'cancel', estimate.status, 'cancelled',
          req.user, reason)
      })

      res.json({ status: 'cancelled' })
    } catch (error) {
      sendError(error, res)
    }
  })

  // Program Admin / Super Admin: delete a never-submitted Draft only.
  router.delete('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Estimate.' })
    }

    try {
      await inTransaction(async (client) => {
        const estimate = await lockEstimate(client, req.params.id)

        if (estimate.status !== 'draft' || estimate.sanction_number) {
          throw fail(
            409,
            'Only a Draft that was never sanctioned can be deleted. Ask ' +
              'the SPS level to Cancel it instead.'
          )
        }

        const hadSubmit = await client.query(
          `SELECT 1 FROM public.estimate_actions
           WHERE estimate_id = $1 AND action = 'submit' LIMIT 1`,
          [estimate.id]
        )

        if (hadSubmit.rows.length > 0) {
          throw fail(
            409,
            'This estimate was submitted before, so it cannot be deleted. ' +
              'Ask the SPS level to Cancel it instead.'
          )
        }

        await log(client, estimate, 'delete', 'draft', null, req.user, '')
        await client.query(
          'DELETE FROM public.watershed_estimates WHERE id = $1',
          [estimate.id]
        )
      })

      res.json({ deleted: true })
    } catch (error) {
      sendError(error, res)
    }
  })

  return router
}
