const express = require('express')

// =====================================================================
// Watershed Projects (Project Entry).
//
// The Program Admin creates a project once (Funder, name, dates and the
// project TOTAL of every intervention), then gives every Location its
// share of those totals and chooses its villages. Project Cost is always
// the total of the Amount column; it is never typed or stored.
//
// Rule that protects the money: the shares given to all Locations can
// never be more than the project total, for each of the six columns of
// each intervention. Less is allowed (the screen shows what is left).
//
//   GET    /                      list of projects
//   GET    /for-location/:id      projects of one Location with their
//                                 villages (used by the estimate screen)
//   GET    /:id                   one project in full
//   POST   /                      create a project
//   PUT    /:id                   change header and totals
//   DELETE /:id                   delete (not if an estimate uses it)
//   PUT    /:id/locations/:locId  add a Location / change its shares
//   DELETE /:id/locations/:locId  remove a Location from the project
//   PUT    /:id/locations/:locId/villages   set the villages
// =====================================================================

module.exports = function createProjectRouter(pool) {
  const router = express.Router()
  const maxId = 9223372036854775807n

  // The six amount columns: request key, database column.
  const FIELDS = [
    ['quantity', 'quantity'],
    ['amount', 'amount'],
    ['coFund', 'co_fund'],
    ['communityContribution', 'community_contribution'],
    ['projectContribution', 'project_contribution'],
    ['employment', 'employment'],
  ]

  const FIELD_LABELS = {
    quantity: 'Quantity',
    amount: 'Amount',
    coFund: 'Co-Fund',
    communityContribution: 'Community Contribution',
    projectContribution: 'Project Contribution',
    employment: 'Employment',
  }

  function validId(value) {
    return (
      typeof value === 'string' &&
      /^[1-9]\d{0,18}$/.test(value) &&
      BigInt(value) <= maxId
    )
  }

  function text(value) {
    return typeof value === 'string' ? value.trim() : ''
  }

  function dateOrNull(value, label) {
    const raw = text(value)

    if (raw === '') return { value: null }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw))) {
      return { error: `Enter a valid ${label}.` }
    }

    return { value: raw }
  }

  // A money / quantity value as a number with at most 2 decimals, in paise
  // (whole numbers), so that additions are exact.
  function toUnits(value, label) {
    const raw =
      value === null || value === undefined ? '' : String(value).trim()

    if (raw === '') return { value: 0 }

    if (!/^\d{1,13}(\.\d{1,2})?$/.test(raw)) {
      return {
        error: `${label} must be a number, zero or more, with up to 2 decimals.`,
      }
    }

    return { value: Math.round(Number(raw) * 100) }
  }

  function fromUnits(units) {
    return (Number(units) / 100).toFixed(2)
  }

  // Reads the rows of the Particulars grid (project totals or a share).
  function readItems(rows, { withUnit }) {
    if (!Array.isArray(rows)) return { error: 'Send the intervention rows.' }

    if (rows.length > 100) return { error: 'Too many intervention rows.' }

    const seen = new Set()
    const items = []

    for (const [index, row] of rows.entries()) {
      const structureId = String(row?.structureId ?? '')

      if (!validId(structureId)) {
        return { error: `Row ${index + 1}: select an intervention.` }
      }

      if (seen.has(structureId)) {
        return {
          error: `Row ${index + 1}: this intervention is already in the list.`,
        }
      }

      seen.add(structureId)

      const item = { structureId }

      if (withUnit) {
        const unit = text(row?.unit)

        if (unit.length > 10) {
          return { error: `Row ${index + 1}: Unit is too long (10 at most).` }
        }

        item.unit = unit
      }

      for (const [key] of FIELDS) {
        const parsed = toUnits(row?.[key], `Row ${index + 1}: ${FIELD_LABELS[key]}`)

        if (parsed.error) return { error: parsed.error }

        item[key] = parsed.value
      }

      // Project Contribution = Amount - Co-Fund - Community Contribution.
      item.projectContribution =
        item.amount - item.coFund - item.communityContribution

      if (item.projectContribution < 0) {
        return {
          error: `Row ${index + 1}: Co-Fund plus Community Contribution is more than Amount.`,
        }
      }

      items.push(item)
    }

    return { items }
  }

  function handleError(error, res) {
    console.error('Project operation failed. Code:', error.code)

    if (error.code === '23503') {
      return res.status(400).json({
        message: 'A selected Funder, intervention, Location or village no longer exists.',
      })
    }

    return res.status(500).json({
      message: 'Unable to complete the Project request. Please try again.',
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
      await client.query('ROLLBACK').catch(() => {})
      throw error
    } finally {
      client.release()
    }
  }

  // ---- Reading ---------------------------------------------------------

  const itemColumns = `
    structure_id::text AS "structureId",
    quantity::text AS quantity,
    amount::text AS amount,
    co_fund::text AS "coFund",
    community_contribution::text AS "communityContribution",
    project_contribution::text AS "projectContribution",
    employment::text AS employment
  `

  async function loadProject(id, client = pool) {
    const header = await client.query(
      `SELECT pr.id::text AS id,
              pr.sps_code AS "spsCode",
              pr.funder_id::text AS "funderId",
              f.name AS "funderName",
              f.short_name AS "funderShortName",
              pr.name,
              pr.start_date::text AS "startDate",
              pr.end_date::text AS "endDate",
              pr.remark
       FROM public.watershed_projects pr
       JOIN public.funders f ON f.id = pr.funder_id
       WHERE pr.id = $1`,
      [id]
    )

    if (header.rows.length === 0) return null

    const items = await client.query(
      `SELECT pi.structure_id::text AS "structureId",
              s.code AS "structureCode",
              s.name AS "structureName",
              pi.unit,
              pi.quantity::text AS quantity,
              pi.amount::text AS amount,
              pi.co_fund::text AS "coFund",
              pi.community_contribution::text AS "communityContribution",
              pi.project_contribution::text AS "projectContribution",
              pi.employment::text AS employment
       FROM public.watershed_project_items pi
       JOIN public.watershed_structures s ON s.id = pi.structure_id
       WHERE pi.project_id = $1
       ORDER BY s.code`,
      [id]
    )

    const locations = await client.query(
      `SELECT pl.location_id::text AS "locationId",
              pl.location_sps_code AS "locationSpsCode",
              l.name AS "locationName"
       FROM public.watershed_project_locations pl
       JOIN public.locations l ON l.id = pl.location_id
       WHERE pl.project_id = $1
       ORDER BY pl.location_sps_code`,
      [id]
    )

    const shares = await client.query(
      `SELECT location_id::text AS "locationId", ${itemColumns}
       FROM public.watershed_project_location_items
       WHERE project_id = $1`,
      [id]
    )

    const villages = await client.query(
      `SELECT pv.location_id::text AS "locationId",
              v.id::text AS "villageId",
              v.name,
              v.census_code AS "censusCode"
       FROM public.watershed_project_villages pv
       JOIN public.villages v ON v.id = pv.village_id
       WHERE pv.project_id = $1
       ORDER BY v.name`,
      [id]
    )

    const total = items.rows.reduce(
      (sum, row) => sum + Math.round(Number(row.amount) * 100),
      0
    )

    return {
      ...header.rows[0],
      projectCost: fromUnits(total),
      items: items.rows,
      locations: locations.rows.map((location) => ({
        ...location,
        items: shares.rows
          .filter((row) => row.locationId === location.locationId)
          .map(({ locationId: _unused, ...row }) => row),
        villages: villages.rows
          .filter((row) => row.locationId === location.locationId)
          .map(({ locationId: _unused, ...row }) => row),
      })),
    }
  }

  router.get('/', async (_req, res) => {
    try {
      const result = await pool.query(`
        SELECT pr.id::text AS id,
               pr.sps_code AS "spsCode",
               pr.funder_id::text AS "funderId",
               f.name AS "funderName",
               pr.name,
               pr.start_date::text AS "startDate",
               pr.end_date::text AS "endDate",
               pr.remark,
               COALESCE((SELECT SUM(amount) FROM public.watershed_project_items
                         WHERE project_id = pr.id), 0)::text AS "projectCost"
        FROM public.watershed_projects pr
        JOIN public.funders f ON f.id = pr.funder_id
        ORDER BY pr.id DESC
      `)

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  // Projects that have the Location, with the villages chosen for it.
  router.get('/for-location/:locationId', async (req, res) => {
    if (!validId(req.params.locationId)) {
      return res.status(400).json({ message: 'Invalid Location.' })
    }

    try {
      const projects = await pool.query(
        `SELECT pr.id::text AS id,
                pr.sps_code AS "spsCode",
                pr.name,
                pr.funder_id::text AS "funderId",
                f.name AS "funderName"
         FROM public.watershed_projects pr
         JOIN public.funders f ON f.id = pr.funder_id
         JOIN public.watershed_project_locations pl
           ON pl.project_id = pr.id AND pl.location_id = $1
         ORDER BY pr.id DESC`,
        [req.params.locationId]
      )

      const villages = await pool.query(
        `SELECT project_id::text AS "projectId", village_id::text AS "villageId"
         FROM public.watershed_project_villages
         WHERE location_id = $1`,
        [req.params.locationId]
      )

      res.json(
        projects.rows.map((project) => ({
          ...project,
          villageIds: villages.rows
            .filter((row) => row.projectId === project.id)
            .map((row) => row.villageId),
        }))
      )
    } catch (error) {
      handleError(error, res)
    }
  })

  router.get('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Project.' })
    }

    try {
      const project = await loadProject(req.params.id)

      if (!project) {
        return res.status(404).json({ message: 'Project not found.' })
      }

      res.json(project)
    } catch (error) {
      handleError(error, res)
    }
  })

  // ---- Header and totals ----------------------------------------------

  function readHeader(body) {
    const funderId = String(body?.funderId ?? '')
    const name = text(body?.name)

    if (!validId(funderId)) return { error: 'Select a Funder.' }
    if (!name) return { error: 'Enter the Name of Project.' }
    if (name.length > 300) return { error: 'Name of Project is too long.' }

    const startDate = dateOrNull(body?.startDate, 'Starting Date')
    if (startDate.error) return { error: startDate.error }

    const endDate = dateOrNull(body?.endDate, 'Completion Date')
    if (endDate.error) return { error: endDate.error }

    if (
      startDate.value &&
      endDate.value &&
      endDate.value < startDate.value
    ) {
      return { error: 'Completion Date cannot be before Starting Date.' }
    }

    const items = readItems(body?.items, { withUnit: true })
    if (items.error) return { error: items.error }

    return {
      funderId,
      name,
      startDate: startDate.value,
      endDate: endDate.value,
      remark: text(body?.remark).slice(0, 1000),
      items: items.items,
    }
  }

  async function writeItems(client, projectId, items) {
    for (const item of items) {
      await client.query(
        `INSERT INTO public.watershed_project_items
           (project_id, structure_id, unit, quantity, amount, co_fund,
            community_contribution, project_contribution, employment)
         VALUES ($1, $2, $3, $4 / 100.0, $5 / 100.0, $6 / 100.0,
                 $7 / 100.0, $8 / 100.0, $9 / 100.0)
         ON CONFLICT (project_id, structure_id) DO UPDATE SET
           unit = EXCLUDED.unit,
           quantity = EXCLUDED.quantity,
           amount = EXCLUDED.amount,
           co_fund = EXCLUDED.co_fund,
           community_contribution = EXCLUDED.community_contribution,
           project_contribution = EXCLUDED.project_contribution,
           employment = EXCLUDED.employment`,
        [
          projectId,
          item.structureId,
          item.unit,
          item.quantity,
          item.amount,
          item.coFund,
          item.communityContribution,
          item.projectContribution,
          item.employment,
        ]
      )
    }
  }

  router.post('/', async (req, res) => {
    const values = readHeader(req.body)

    if (values.error) return res.status(400).json({ message: values.error })

    try {
      const id = await inTransaction(async (client) => {
        const inserted = await client.query(
          `INSERT INTO public.watershed_projects
             (funder_id, name, start_date, end_date, remark)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id::text AS id`,
          [
            values.funderId,
            values.name,
            values.startDate,
            values.endDate,
            values.remark,
          ]
        )

        await writeItems(client, inserted.rows[0].id, values.items)

        return inserted.rows[0].id
      })

      res.status(201).json(await loadProject(id))
    } catch (error) {
      handleError(error, res)
    }
  })

  // The total of an intervention can never go below what the Locations
  // already hold; an intervention cannot be removed while a Location
  // holds a share of it.
  async function checkTotalsCoverShares(client, projectId, items) {
    const given = new Map(items.map((item) => [item.structureId, item]))

    const sums = await client.query(
      `SELECT structure_id::text AS "structureId",
              (SUM(quantity) * 100)::bigint AS quantity,
              (SUM(amount) * 100)::bigint AS amount,
              (SUM(co_fund) * 100)::bigint AS "coFund",
              (SUM(community_contribution) * 100)::bigint AS "communityContribution",
              (SUM(project_contribution) * 100)::bigint AS "projectContribution",
              (SUM(employment) * 100)::bigint AS employment
       FROM public.watershed_project_location_items
       WHERE project_id = $1
       GROUP BY structure_id`,
      [projectId]
    )

    for (const sum of sums.rows) {
      const item = given.get(sum.structureId)

      for (const [key] of FIELDS) {
        const shared = Number(sum[key])

        if (shared === 0) continue

        if (!item) {
          return {
            error:
              'An intervention that is already shared with a Location cannot be removed. Set the Location shares to zero first.',
          }
        }

        if (item[key] < shared) {
          return {
            error: `${FIELD_LABELS[key]} cannot be less than ${fromUnits(shared)}, which is already given to the Locations.`,
          }
        }
      }
    }

    return {}
  }

  router.put('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Project.' })
    }

    const values = readHeader(req.body)

    if (values.error) return res.status(400).json({ message: values.error })

    try {
      const problem = await inTransaction(async (client) => {
        const locked = await client.query(
          'SELECT id FROM public.watershed_projects WHERE id = $1 FOR UPDATE',
          [req.params.id]
        )

        if (locked.rows.length === 0) return { status: 404, error: 'Project not found.' }

        const check = await checkTotalsCoverShares(client, req.params.id, values.items)

        if (check.error) return { status: 400, error: check.error }

        await client.query(
          `UPDATE public.watershed_projects
           SET funder_id = $1, name = $2, start_date = $3,
               end_date = $4, remark = $5, updated_at = NOW()
           WHERE id = $6`,
          [
            values.funderId,
            values.name,
            values.startDate,
            values.endDate,
            values.remark,
            req.params.id,
          ]
        )

        // Interventions no longer listed (and not shared) are removed.
        await client.query(
          `DELETE FROM public.watershed_project_items
           WHERE project_id = $1 AND NOT (structure_id = ANY($2::bigint[]))`,
          [req.params.id, values.items.map((item) => item.structureId)]
        )

        await writeItems(client, req.params.id, values.items)

        return null
      })

      if (problem) return res.status(problem.status).json({ message: problem.error })

      res.json(await loadProject(req.params.id))
    } catch (error) {
      handleError(error, res)
    }
  })

  router.delete('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Project.' })
    }

    try {
      const used = await pool.query(
        'SELECT 1 FROM public.watershed_estimates WHERE project_id = $1 LIMIT 1',
        [req.params.id]
      )

      if (used.rows.length > 0) {
        return res.status(409).json({
          message: 'This Project has estimates, so it cannot be deleted.',
        })
      }

      const result = await pool.query(
        'DELETE FROM public.watershed_projects WHERE id = $1',
        [req.params.id]
      )

      if (result.rowCount === 0) {
        return res.status(404).json({ message: 'Project not found.' })
      }

      res.status(204).end()
    } catch (error) {
      handleError(error, res)
    }
  })

  // ---- Location shares -------------------------------------------------

  router.put('/:id/locations/:locationId', async (req, res) => {
    const { id, locationId } = req.params

    if (!validId(id) || !validId(locationId)) {
      return res.status(400).json({ message: 'Invalid Project or Location.' })
    }

    const read = readItems(req.body?.items, { withUnit: false })

    if (read.error) return res.status(400).json({ message: read.error })

    try {
      const problem = await inTransaction(async (client) => {
        // One project is changed at a time, so two people cannot both
        // take the last of the balance.
        const locked = await client.query(
          'SELECT id FROM public.watershed_projects WHERE id = $1 FOR UPDATE',
          [id]
        )

        if (locked.rows.length === 0) return { status: 404, error: 'Project not found.' }

        const location = await client.query(
          'SELECT sps_code FROM public.locations WHERE id = $1',
          [locationId]
        )

        if (location.rows.length === 0) {
          return { status: 400, error: 'Location not found.' }
        }

        const totals = await client.query(
          `SELECT structure_id::text AS "structureId",
                  (quantity * 100)::bigint AS quantity,
                  (amount * 100)::bigint AS amount,
                  (co_fund * 100)::bigint AS "coFund",
                  (community_contribution * 100)::bigint AS "communityContribution",
                  (project_contribution * 100)::bigint AS "projectContribution",
                  (employment * 100)::bigint AS employment
           FROM public.watershed_project_items
           WHERE project_id = $1`,
          [id]
        )

        const others = await client.query(
          `SELECT structure_id::text AS "structureId",
                  (SUM(quantity) * 100)::bigint AS quantity,
                  (SUM(amount) * 100)::bigint AS amount,
                  (SUM(co_fund) * 100)::bigint AS "coFund",
                  (SUM(community_contribution) * 100)::bigint AS "communityContribution",
                  (SUM(project_contribution) * 100)::bigint AS "projectContribution",
                  (SUM(employment) * 100)::bigint AS employment
           FROM public.watershed_project_location_items
           WHERE project_id = $1 AND location_id <> $2
           GROUP BY structure_id`,
          [id, locationId]
        )

        const totalOf = new Map(totals.rows.map((row) => [row.structureId, row]))
        const otherOf = new Map(others.rows.map((row) => [row.structureId, row]))

        for (const item of read.items) {
          const total = totalOf.get(item.structureId)

          if (!total) {
            return {
              status: 400,
              error: 'A Location can share only an intervention that is in the project.',
            }
          }

          const other = otherOf.get(item.structureId)

          for (const [key] of FIELDS) {
            const left = Number(total[key]) - Number(other?.[key] ?? 0)

            if (item[key] > left) {
              return {
                status: 400,
                error: `${FIELD_LABELS[key]} is more than what is left in the project (${fromUnits(left)}).`,
              }
            }
          }
        }

        await client.query(
          `INSERT INTO public.watershed_project_locations
             (project_id, location_id, location_sps_code)
           VALUES ($1, $2, $3)
           ON CONFLICT DO NOTHING`,
          [id, locationId, location.rows[0].sps_code]
        )

        await client.query(
          `DELETE FROM public.watershed_project_location_items
           WHERE project_id = $1 AND location_id = $2`,
          [id, locationId]
        )

        for (const item of read.items) {
          await client.query(
            `INSERT INTO public.watershed_project_location_items
               (project_id, location_id, structure_id, quantity, amount,
                co_fund, community_contribution, project_contribution,
                employment)
             VALUES ($1, $2, $3, $4 / 100.0, $5 / 100.0, $6 / 100.0,
                     $7 / 100.0, $8 / 100.0, $9 / 100.0)`,
            [
              id,
              locationId,
              item.structureId,
              item.quantity,
              item.amount,
              item.coFund,
              item.communityContribution,
              item.projectContribution,
              item.employment,
            ]
          )
        }

        return null
      })

      if (problem) return res.status(problem.status).json({ message: problem.error })

      res.json(await loadProject(id))
    } catch (error) {
      handleError(error, res)
    }
  })

  router.delete('/:id/locations/:locationId', async (req, res) => {
    const { id, locationId } = req.params

    if (!validId(id) || !validId(locationId)) {
      return res.status(400).json({ message: 'Invalid Project or Location.' })
    }

    try {
      const used = await pool.query(
        `SELECT 1 FROM public.watershed_estimates
         WHERE project_id = $1 AND location_id = $2 LIMIT 1`,
        [id, locationId]
      )

      if (used.rows.length > 0) {
        return res.status(409).json({
          message:
            'This Location already has estimates in this Project, so it cannot be removed.',
        })
      }

      await pool.query(
        `DELETE FROM public.watershed_project_locations
         WHERE project_id = $1 AND location_id = $2`,
        [id, locationId]
      )

      res.json(await loadProject(id))
    } catch (error) {
      handleError(error, res)
    }
  })

  // ---- Villages of a Location in a project ---------------------------

  router.put('/:id/locations/:locationId/villages', async (req, res) => {
    const { id, locationId } = req.params

    if (!validId(id) || !validId(locationId)) {
      return res.status(400).json({ message: 'Invalid Project or Location.' })
    }

    const ids = req.body?.villageIds

    if (
      !Array.isArray(ids) ||
      ids.length > 2000 ||
      !ids.every((value) => validId(String(value)))
    ) {
      return res.status(400).json({ message: 'Send the village list.' })
    }

    const villageIds = [...new Set(ids.map(String))]

    try {
      const problem = await inTransaction(async (client) => {
        const member = await client.query(
          `SELECT location_sps_code FROM public.watershed_project_locations
           WHERE project_id = $1 AND location_id = $2`,
          [id, locationId]
        )

        if (member.rows.length === 0) {
          return {
            status: 400,
            error: 'Add the Location to the project first.',
          }
        }

        // Every village must belong to this Location.
        const own = await client.query(
          `SELECT id::text AS id FROM public.villages
           WHERE id = ANY($1::bigint[]) AND location_id = $2`,
          [villageIds, locationId]
        )

        if (own.rows.length !== villageIds.length) {
          return {
            status: 400,
            error: 'A selected village does not belong to this Location.',
          }
        }

        // A village already used by an estimate of this project stays.
        const inUse = await client.query(
          `SELECT DISTINCT v.name
           FROM public.watershed_estimates e
           JOIN public.villages v ON v.id = e.village_id
           WHERE e.project_id = $1 AND e.location_id = $2
             AND NOT (e.village_id = ANY($3::bigint[]))`,
          [id, locationId, villageIds]
        )

        if (inUse.rows.length > 0) {
          return {
            status: 409,
            error: `${inUse.rows
              .map((row) => row.name)
              .join(', ')} cannot be removed: an estimate of this Project uses it.`,
          }
        }

        await client.query(
          `DELETE FROM public.watershed_project_villages
           WHERE project_id = $1 AND location_id = $2`,
          [id, locationId]
        )

        for (const villageId of villageIds) {
          await client.query(
            `INSERT INTO public.watershed_project_villages
               (project_id, location_id, location_sps_code, village_id)
             VALUES ($1, $2, $3, $4)`,
            [id, locationId, member.rows[0].location_sps_code, villageId]
          )
        }

        return null
      })

      if (problem) return res.status(problem.status).json({ message: problem.error })

      res.json(await loadProject(id))
    } catch (error) {
      if (error.code === '23505') {
        return res.status(409).json({
          message: 'A village is already chosen for this Project in another Location.',
        })
      }

      handleError(error, res)
    }
  })

  return router
}
