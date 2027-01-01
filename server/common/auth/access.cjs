// Access guard: decides, for every /api request, whether the signed-in
// person may do it. It runs after the login gate and before every route.
//
// All the rules are in the plain tables below so they are easy to read
// and change. Later (step 5) the same rules can move into tick boxes.

const ADMIN = ['SUPER_ADMIN', 'PROGRAM_ADMIN']
const FIELD = ['SUPER_ADMIN', 'PROGRAM_ADMIN', 'PROGRAM_OFFICER', 'DATA_ENTRY']

// Who may ADD / EDIT, by area. Anything not listed here: admins only.
// (Delete is separate: see canDelete below.)
const writeRules = [
  // Location > Programs box and the Location Master itself: Super Admin only
  { test: /^\/locations\/\d+\/programs(\/|$)/, who: ['SUPER_ADMIN'] },
  { test: /^\/locations(\/\d+)?$/, who: ['SUPER_ADMIN'] },
  { test: /^\/funders(\/|$)/, who: ['SUPER_ADMIN'] },
  // Federation Master (between Block and Location): Super Admin only
  { test: /^\/federations(\/|$)/, who: ['SUPER_ADMIN'] },
  { test: /^\/programs(\/|$)/, who: ['SUPER_ADMIN'] },
  { test: /^\/(states|districts)(\/|$)/, who: ['SUPER_ADMIN'] },

  // A new Vendor can be ADDED by anyone who works on the data (the unique
  // PAN / GST / Account Number rules stop duplicates). Editing a Vendor and
  // deleting one stay with the admins.
  { test: /^\/vendors\/?$/, who: FIELD, methods: ['POST'] },

  // Field-level masters and entry forms (Data Entry and Program Officer)
  {
    test: /^\/locations\/\d+\/(villages|panchayats|households)(\/|$)/,
    who: FIELD,
  },
  { test: /^\/watershed\/land-records(\/|$)/, who: FIELD },
  { test: /^\/watershed\/projects(\/|$)/, who: FIELD },

  // Purchase Entry (Financial Entry): the Program Officer and Data Entry
  // enter and change bills. Deleting a bill is an admin job (see canDelete).
  {
    test: /^\/watershed\/purchases(\/|$)/,
    who: ['PROGRAM_OFFICER', 'DATA_ENTRY'],
  },

  // Material Stock (Issue, Transfer, Write-off): same as Purchase Entry.
  // The Program Officer and Data Entry enter and change; deleting is an
  // admin job (see canDelete).
  {
    test: /^\/watershed\/material-stock(\/|$)/,
    who: ['PROGRAM_OFFICER', 'DATA_ENTRY'],
  },

  // Payment Entry: the Program Officer and Data Entry add and change
  // payments. Only Program Admin corrects an ACCOUNT NUMBER of a payment
  // (PATCH). Deleting a payment is an admin job (see canDelete).
  {
    test: /^\/watershed\/payments\/\d+\/accounts$/,
    who: ADMIN,
    methods: ['PATCH'],
  },
  {
    test: /^\/watershed\/payments(\/|$)/,
    who: ['PROGRAM_OFFICER', 'DATA_ENTRY'],
  },

  // Community Contribution entry: the Program Officer and Data Entry.
  {
    test: /^\/watershed\/contributions(\/|$)/,
    who: ['PROGRAM_OFFICER', 'DATA_ENTRY'],
  },

  // Weather Entry masters (Well Master, Rain Gauge Master): admins only
  // (the default rule). The route itself narrows this to the Watershed
  // Program Admin and the Super Admin.

  // Weather Entry, program side (wells): Program Officer and Data Entry
  // fill the tabs; Program Admin may only add a well to the list and
  // deselect it (the route checks that part).
  // Super Admin can do all that a Program Admin can do (30 Dec).
  {
    test: /^\/weather\/(wells|rain-gauges)(\/|$)/,
    who: ['PROGRAM_OFFICER', 'DATA_ENTRY', 'PROGRAM_ADMIN', 'SUPER_ADMIN'],
  },

  // Structure Entry: only Program Admin ADDS a structure for construction
  {
    test: /^\/watershed\/structure-entry\/add$/,
    who: ['PROGRAM_ADMIN'],
  },

  // Measurement Book: the Program Officer prepares it. Program Admin is let
  // through here; the route allows it only to switch "Work completed" off
  // or to change a paid (locked) entry.
  {
    test: /^\/watershed\/structure-entry\/\d+\/measurement-book(\/|$)/,
    who: ['PROGRAM_OFFICER', 'PROGRAM_ADMIN'],
  },

  // Structure Entry (the construction record after sanction)
  {
    test: /^\/watershed\/structure-entry(\/|$)/,
    who: ['PROGRAM_OFFICER', 'DATA_ENTRY'],
  },

  // Estimate approval steps: the route checks role against the status.
  {
    test: /^\/watershed\/estimates\/\d+\/(approve|reject)$/,
    who: ['PROGRAM_COORDINATOR', 'SPS_LEVEL', 'COMPETENT_AUTHORITY'],
  },
  {
    test: /^\/watershed\/estimates\/\d+\/cancel$/,
    who: ['SPS_LEVEL', 'COMPETENT_AUTHORITY'],
  },
  {
    test: /^\/watershed\/estimates\/\d+\/submit$/,
    who: ['PROGRAM_OFFICER'],
  },

  // Estimates: only the Program Officer prepares them.
  // (Super Admin and Program Admin never add or edit an estimate.)
  { test: /^\/watershed\/estimates(\/|$)/, who: ['PROGRAM_OFFICER'] },

  // Program masters, staff, banks, vendors, blocks...: admins (default)
]

// Who may DELETE. Nobody at Location level.
const canDelete = ADMIN

// Deleting inside these areas is allowed to the roles listed (the route
// checks the details), instead of the general list above.
const deleteRules = [
  // Federation Master: the Super Admin deletes a Federation (like a Location).
  { test: /^\/federations\/\d+$/, who: ['SUPER_ADMIN'] },
  // Weather Entry: a wrong Irrigation row or Reading is deleted by the
  // people who enter them.
  {
    test: /^\/weather\/(wells\/\d+\/(irrigation|readings)|rain-gauges\/\d+\/readings)\/\d+$/,
    who: ['PROGRAM_OFFICER', 'DATA_ENTRY'],
  },
  {
    test: /^\/watershed\/structure-entry\/\d+\/measurement-book(\/|$)/,
    who: ['PROGRAM_OFFICER', 'PROGRAM_ADMIN'],
  },
]

// Estimates cannot be read at all by Data Entry.
const noReadRules = [
  { test: /^\/watershed\/estimates(\/|$)/, who: ['DATA_ENTRY'] },
]

// Guest never sees these (Household / Member data), unless later allowed.
const guestHidden = [/^\/locations\/\d+\/households(\/|$)/]

// Path prefix -> Program code the person must have.
const programAreas = [{ test: /^\/watershed(\/|$)/, code: 'WS' }]

function deny(res, message) {
  return res.status(403).json({ message })
}

module.exports = function createGuard(pool) {
  async function loadScope(user) {
    const everyProgram =
      user.roleCode === 'SUPER_ADMIN' ||
      user.roleCode === 'COMPETENT_AUTHORITY'

    const programRows = everyProgram
      ? []
      : (
          await pool.query(
            `SELECT p.code, p.id::text AS id
             FROM public.user_programs up
             JOIN public.programs p ON p.id = up.program_id
             WHERE up.user_id = $1`,
            [user.id]
          )
        ).rows

    const guestLocations =
      user.levelCode === 'GUEST'
        ? (
            await pool.query(
              `SELECT location_id::text AS id
               FROM public.user_locations WHERE user_id = $1`,
              [user.id]
            )
          ).rows.map((row) => row.id)
        : []

    return {
      everyProgram,
      programCodes: programRows.map((row) => row.code),
      programIds: programRows.map((row) => row.id),
      guestLocations,
    }
  }

  async function locationRunsProgram(locationId, programIds) {
    if (programIds.length === 0) return false

    const result = await pool.query(
      `SELECT 1 FROM public.location_programs
       WHERE location_id = $1 AND program_id = ANY($2::bigint[])
       LIMIT 1`,
      [locationId, programIds]
    )

    return result.rows.length > 0
  }

  return async function guard(req, res, next) {
    try {
      const user = req.user
      const path = req.path
      const method = req.method.toUpperCase()
      const reading = method === 'GET' || method === 'HEAD'

      // User management has its own, stricter checks.
      if (path.startsWith('/users')) return next()

      // Must choose own password first.
      if (user.mustChangePassword) {
        return deny(
          res,
          'Please change your password first (use Change password).'
        )
      }

      const scope = await loadScope(user)
      const role = user.roleCode

      // ---- Program area (e.g. Watershed) -------------------------
      for (const area of programAreas) {
        if (
          area.test.test(path) &&
          !scope.everyProgram &&
          !scope.programCodes.includes(area.code)
        ) {
          return deny(res, 'You do not have access to this Program.')
        }
      }

      // ---- Location in the path, query or body --------------------
      const fromPath = path.match(/^\/locations\/(\d+)(\/|$)/)
      const locationIds = new Set()

      if (fromPath) locationIds.add(fromPath[1])
      if (/^\d+$/.test(String(req.query.locationId || ''))) {
        locationIds.add(String(req.query.locationId))
      }
      if (/^\d+$/.test(String(req.body?.locationId || ''))) {
        locationIds.add(String(req.body.locationId))
      }

      // An estimate id in the path: use that estimate's Location.
      const estimatePath = path.match(
        /^\/watershed\/(?:estimates|structure-entry)\/(\d+)(\/|$)/
      )

      if (estimatePath) {
        const found = await pool.query(
          'SELECT location_id::text AS id FROM public.watershed_estimates WHERE id = $1',
          [estimatePath[1]]
        )

        if (found.rows.length > 0) locationIds.add(found.rows[0].id)
      }

      for (const locationId of locationIds) {
        if (user.levelCode === 'LOCATION') {
          if (String(user.locationId) !== locationId) {
            return deny(res, 'This is not your Location.')
          }
        } else if (user.levelCode === 'GUEST') {
          if (!scope.guestLocations.includes(locationId)) {
            return deny(res, 'This Location is not open to you.')
          }
        } else if (role === 'PROGRAM_ADMIN') {
          const ok = await locationRunsProgram(locationId, scope.programIds)
          if (!ok) {
            return deny(res, 'This Location is not in your Program.')
          }
        }
      }

      // ---- Reading -------------------------------------------------
      if (reading) {
        if (
          user.levelCode === 'GUEST' &&
          guestHidden.some((pattern) => pattern.test(path))
        ) {
          return deny(res, 'Guests cannot see this information.')
        }

        if (
          noReadRules.some(
            (rule) => rule.test.test(path) && rule.who.includes(role)
          )
        ) {
          return deny(res, 'Your role cannot open this.')
        }

        return next()
      }

      // ---- Changing data ------------------------------------------
      if (method === 'DELETE') {
        const special = deleteRules.find((item) => item.test.test(path))

        if (special) {
          if (!special.who.includes(role)) {
            return deny(res, 'Your role cannot delete records.')
          }

          return next()
        }

        if (!canDelete.includes(role)) {
          return deny(res, 'Your role cannot delete records.')
        }

        return next()
      }

      const rule = writeRules.find(
        (item) =>
          item.test.test(path) && (!item.methods || item.methods.includes(method))
      )
      const allowed = rule ? rule.who : ADMIN

      if (!allowed.includes(role)) {
        return deny(res, 'Your role cannot add or change this.')
      }

      next()
    } catch (error) {
      console.error('Access check failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to check your access.' })
    }
  }
}
