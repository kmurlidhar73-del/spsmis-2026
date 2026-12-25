const express = require('express')

// /api/programs : the SPS programs (Program Master).
//
//   GET     /          list, in the chosen order
//   POST    /          add a Program            (Super Admin only)
//   PUT     /:id       change name, status, order. The Code never changes,
//                      because login and role rules use it (for example WS).
//   DELETE  /:id       delete a Program that nobody uses yet
//
// Who may write is decided by server/common/auth/access.cjs.
module.exports = function createProgramRouter(pool) {
  const router = express.Router()

  const columns = `
    id::text AS id,
    code,
    name,
    status,
    sort_order AS "sortOrder"
  `

  const STATUSES = ['Active', 'Future']

  function readFields(body, { needCode }) {
    const code =
      typeof body?.code === 'string' ? body.code.trim().toUpperCase() : ''
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    const status = typeof body?.status === 'string' ? body.status : ''
    const sortOrder =
      body?.sortOrder === '' || body?.sortOrder == null
        ? null
        : Number(body.sortOrder)

    if (needCode && !/^[A-Z]{2,6}$/.test(code)) {
      return { error: 'Program Code must be 2 to 6 capital letters.' }
    }

    if (!name) {
      return { error: 'Enter the Program Name.' }
    }

    if (!STATUSES.includes(status)) {
      return { error: 'Choose the Status: Active or Future.' }
    }

    if (
      sortOrder !== null &&
      (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999)
    ) {
      return { error: 'Order must be a whole number from 0 to 9999.' }
    }

    return { code, name, status, sortOrder }
  }

  function friendly(error, fallback) {
    if (error.code === '23505') {
      return 'A Program with this Code or Name already exists.'
    }

    return fallback
  }

  router.get('/', async (_req, res) => {
    try {
      const result = await pool.query(
        `SELECT ${columns}
         FROM public.programs
         ORDER BY sort_order, name`
      )

      res.json(result.rows)
    } catch (error) {
      console.error('Programs load failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to load the Programs.' })
    }
  })

  router.post('/', async (req, res) => {
    const fields = readFields(req.body, { needCode: true })

    if (fields.error) {
      return res.status(400).json({ message: fields.error })
    }

    try {
      const result = await pool.query(
        `INSERT INTO public.programs (code, name, status, sort_order)
         VALUES (
           $1, $2, $3,
           COALESCE($4, (SELECT COALESCE(MAX(sort_order), 0) + 1
                         FROM public.programs))
         )
         RETURNING ${columns}`,
        [fields.code, fields.name, fields.status, fields.sortOrder]
      )

      res.status(201).json(result.rows[0])
    } catch (error) {
      console.error('Program add failed. Code:', error.code)
      res
        .status(error.code === '23505' ? 409 : 500)
        .json({ message: friendly(error, 'Unable to save the Program.') })
    }
  })

  router.put('/:id', async (req, res) => {
    if (!/^\d+$/.test(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Program.' })
    }

    const fields = readFields(req.body, { needCode: false })

    if (fields.error) {
      return res.status(400).json({ message: fields.error })
    }

    try {
      const result = await pool.query(
        `UPDATE public.programs
         SET name = $2,
             status = $3,
             sort_order = COALESCE($4, sort_order)
         WHERE id = $1
         RETURNING ${columns}`,
        [req.params.id, fields.name, fields.status, fields.sortOrder]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({ message: 'Program not found.' })
      }

      res.json(result.rows[0])
    } catch (error) {
      console.error('Program change failed. Code:', error.code)
      res
        .status(error.code === '23505' ? 409 : 500)
        .json({ message: friendly(error, 'Unable to save the Program.') })
    }
  })

  router.delete('/:id', async (req, res) => {
    if (!/^\d+$/.test(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Program.' })
    }

    try {
      const found = await pool.query(
        'SELECT code, name FROM public.programs WHERE id = $1',
        [req.params.id]
      )

      if (found.rows.length === 0) {
        return res.status(404).json({ message: 'Program not found.' })
      }

      if (found.rows[0].code === 'WS') {
        return res.status(409).json({
          message: 'Watershed is the running Program and cannot be deleted.',
        })
      }

      const used = await pool.query(
        `SELECT
           (SELECT COUNT(*) FROM public.location_programs
             WHERE program_id = $1)::int AS locations,
           (SELECT COUNT(*) FROM public.user_programs
             WHERE program_id = $1)::int AS users`,
        [req.params.id]
      )

      if (used.rows[0].locations > 0 || used.rows[0].users > 0) {
        return res.status(409).json({
          message:
            `${found.rows[0].name} is in use ` +
            `(${used.rows[0].locations} Location(s), ` +
            `${used.rows[0].users} user(s)) and cannot be deleted. ` +
            'Set its Status to Future instead.',
        })
      }

      await pool.query('DELETE FROM public.programs WHERE id = $1', [
        req.params.id,
      ])

      res.json({ deleted: true })
    } catch (error) {
      console.error('Program delete failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to delete the Program.' })
    }
  })

  return router
}
