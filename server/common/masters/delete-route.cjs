// One shared "delete a master record" route.
//
//   addDeleteRoute(router, pool, { table: 'public.blocks', label: 'Block' })
//
// - Only roles allowed by the access guard reach this (Super Admin and
//   Program Admin; the guard blocks everybody else on every DELETE).
// - A record that is used anywhere else in the database is refused by the
//   database itself (foreign keys), and the user gets a clear message.
// - Nothing is ever deleted together with its child records.

function addDeleteRoute(router, pool, options) {
  const { table, label, locationScoped = false } = options

  router.delete('/:id', async (req, res) => {
    const id = String(req.params.id)

    if (!/^[1-9]\d{0,17}$/.test(id)) {
      return res.status(400).json({ message: `Invalid ${label} record ID.` })
    }

    try {
      const result = locationScoped
        ? await pool.query(
            `DELETE FROM ${table}
             WHERE id = $1 AND location_id = $2
             RETURNING id`,
            [id, req.params.locationId]
          )
        : await pool.query(
            `DELETE FROM ${table} WHERE id = $1 RETURNING id`,
            [id]
          )

      if (result.rows.length === 0) {
        return res.status(404).json({ message: `${label} not found.` })
      }

      res.json({ message: `${label} deleted.` })
    } catch (error) {
      if (error.code === '23503') {
        return res.status(409).json({
          message: `This ${label} is in use by other records and cannot be deleted.`,
        })
      }

      console.error(`${label} delete failed. Code:`, error.code)

      res.status(500).json({ message: `Unable to delete the ${label}.` })
    }
  })
}

module.exports = addDeleteRoute
