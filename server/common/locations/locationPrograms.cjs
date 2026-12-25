const express = require('express')

// Programs that run at one Location.
//   GET    /api/locations/:locationId/programs            list
//   POST   /api/locations/:locationId/programs            { programId }
//   DELETE /api/locations/:locationId/programs/:programId
module.exports = function createLocationProgramRouter(pool) {
  const router = express.Router({ mergeParams: true })
  const maxId = 9223372036854775807n

  function validId(value) {
    return (
      typeof value === 'string' &&
      /^[1-9]\d*$/.test(value) &&
      BigInt(value) <= maxId
    )
  }

  router.get('/', async (req, res) => {
    if (!validId(req.params.locationId)) {
      return res.status(400).json({ message: 'Invalid Location record ID.' })
    }

    try {
      const result = await pool.query(
        `SELECT p.id::text AS id, p.code, p.name, p.status
         FROM public.location_programs lp
         JOIN public.programs p ON p.id = lp.program_id
         WHERE lp.location_id = $1
         ORDER BY p.sort_order`,
        [req.params.locationId]
      )

      res.json(result.rows)
    } catch (error) {
      console.error('Location programs load failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to load the Programs.' })
    }
  })

  router.post('/', async (req, res) => {
    const programId =
      typeof req.body?.programId === 'string' ? req.body.programId.trim() : ''

    if (!validId(req.params.locationId) || !validId(programId)) {
      return res.status(400).json({ message: 'Select a valid Program.' })
    }

    try {
      await pool.query(
        `INSERT INTO public.location_programs (location_id, program_id)
         VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [req.params.locationId, programId]
      )

      res.status(201).json({ ok: true })
    } catch (error) {
      if (error.code === '23503') {
        return res
          .status(400)
          .json({ message: 'The Location or Program was not found.' })
      }

      console.error('Location program add failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to add the Program.' })
    }
  })

  router.delete('/:programId', async (req, res) => {
    if (
      !validId(req.params.locationId) ||
      !validId(req.params.programId)
    ) {
      return res.status(400).json({ message: 'Invalid Program.' })
    }

    try {
      // A Program cannot be removed while the Location has work in it.
      // Today only Watershed has records (estimates and projects).
      const used = await pool.query(
        `SELECT
           (SELECT COUNT(*) FROM public.watershed_estimates
             WHERE location_id = $1)::int AS estimates,
           (SELECT COUNT(*) FROM public.watershed_project_locations
             WHERE location_id = $1)::int AS projects,
           (SELECT code FROM public.programs WHERE id = $2) AS code`,
        [req.params.locationId, req.params.programId]
      )

      const row = used.rows[0]

      if (row.code === 'WS' && (row.estimates > 0 || row.projects > 0)) {
        return res.status(409).json({
          message:
            'Watershed cannot be removed from this Location: it already ' +
            `has ${row.estimates} estimate(s) and ${row.projects} project(s).`,
        })
      }

      await pool.query(
        `DELETE FROM public.location_programs
         WHERE location_id = $1 AND program_id = $2`,
        [req.params.locationId, req.params.programId]
      )

      res.json({ ok: true })
    } catch (error) {
      console.error('Location program delete failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to remove the Program.' })
    }
  })

  return router
}
