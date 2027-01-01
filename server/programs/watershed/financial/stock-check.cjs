// Material Stock rule shared by Material Stock and Purchase Entry:
// the stock of a material on a structure can never go below 0.
//
// Called INSIDE a transaction after a change; when it throws, the whole
// change is rolled back.

function stockError(message) {
  const error = new Error(message)
  error.http = 409
  return error
}

async function assertStockNotNegative(client, estimateIds, what) {
  const ids = [...new Set(estimateIds.filter(Boolean).map(String))]

  for (const id of ids) {
    const bad = await client.query(
      `SELECT m.name, trim_scale(s.balance)::text AS balance, m.unit,
              public.estimate_display_code(e.id) AS "spsCode"
       FROM public.structure_stock($1::bigint) s
       JOIN public.materials m ON m.id = s.material_id
       JOIN public.watershed_estimates e ON e.id = $1::bigint
       WHERE s.balance < 0
       ORDER BY m.name
       LIMIT 1`,
      [id]
    )

    if (bad.rows.length > 0) {
      const row = bad.rows[0]

      throw stockError(
        `${what} Stock of ${row.name} on structure ${row.spsCode} would go below 0 ` +
          `(${row.balance} ${row.unit}). Reduce or delete the Issue, Transfer or ` +
          'Write-off entries of that material first.'
      )
    }
  }
}

module.exports = { assertStockNotNegative }
