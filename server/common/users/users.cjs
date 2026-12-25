const express = require('express')
const { hashPassword, passwordProblem } = require('../auth/password.cjs')

// User Management. Used by the Super Admin and the Program Admin only.
//   GET  /api/users/options          lists for the form
//   GET  /api/users                  the people this admin may see
//   POST /api/users                  create a login
//   PUT  /api/users/:id              change role, scope, dates, on/off
//   POST /api/users/:id/reset-password
//   POST /api/users/:id/unlock
//
// Rules (MITAN, 22 Dec):
//  - Super Admin manages everybody (can make Program Admins, Competent
//    Authority, a backup Super Admin).
//  - Program Admin manages only people who work in HIS Program(s), and
//    can make only: Program Officer, Data Entry, Program Coordinator,
//    SPS Level, Guest.
//  - A person created by an admin must change the password at the first
//    login.
module.exports = function createUserRouter(pool) {
  const router = express.Router()

  const programAdminRoles = [
    'PROGRAM_OFFICER',
    'DATA_ENTRY',
    'PROGRAM_COORDINATOR',
    'SPS_LEVEL',
    'GUEST',
  ]

  function validId(value) {
    return typeof value === 'string' && /^[1-9]\d{0,17}$/.test(value)
  }

  function idList(value) {
    if (!Array.isArray(value)) return []

    return [...new Set(value.filter((item) => validId(item)))]
  }

  async function log(actorId, userId, email, event, req, detail) {
    try {
      await pool.query(
        `INSERT INTO public.auth_log
           (user_id, email, event, ip, actor_id, detail)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          userId,
          email,
          event,
          req.socket?.remoteAddress || null,
          actorId,
          detail || null,
        ]
      )
    } catch {
      // The log must never stop the work.
    }
  }

  // The signed-in admin: role and his Programs.
  async function loadCaller(req) {
    const programs = await pool.query(
      'SELECT program_id::text AS id FROM public.user_programs WHERE user_id = $1',
      [req.user.id]
    )

    return {
      id: req.user.id,
      roleCode: req.user.roleCode,
      isSuper: req.user.roleCode === 'SUPER_ADMIN',
      isProgramAdmin: req.user.roleCode === 'PROGRAM_ADMIN',
      programIds: new Set(programs.rows.map((row) => row.id)),
    }
  }

  function mustBeAdmin(caller, res) {
    if (!caller.isSuper && !caller.isProgramAdmin) {
      res.status(403).json({
        message: 'Only the Super Admin and Program Admins can manage users.',
      })
      return false
    }

    return true
  }

  function roleAllowed(caller, roleCode) {
    return caller.isSuper || programAdminRoles.includes(roleCode)
  }

  const listSql = `
    SELECT
      u.id::text AS id,
      u.full_name AS "fullName",
      u.email,
      u.staff_id::text AS "staffId",
      r.id::text AS "roleId",
      r.code AS "roleCode",
      r.name AS "roleName",
      r.level_code AS "levelCode",
      u.location_id::text AS "locationId",
      l.name AS "locationName",
      u.is_active AS "isActive",
      TO_CHAR(u.valid_until, 'YYYY-MM-DD') AS "validUntil",
      (u.locked_until IS NOT NULL AND u.locked_until > NOW()) AS "isLocked",
      u.must_change_password AS "mustChangePassword",
      u.is_test AS "isTest",
      u.last_login_at AS "lastLoginAt",
      COALESCE((
        SELECT ARRAY_AGG(up.program_id::text ORDER BY up.program_id)
        FROM public.user_programs up WHERE up.user_id = u.id
      ), '{}') AS "programIds",
      COALESCE((
        SELECT ARRAY_AGG(p.name ORDER BY p.sort_order)
        FROM public.user_programs up
        JOIN public.programs p ON p.id = up.program_id
        WHERE up.user_id = u.id
      ), '{}') AS "programNames",
      COALESCE((
        SELECT ARRAY_AGG(ul.location_id::text ORDER BY ul.location_id)
        FROM public.user_locations ul WHERE ul.user_id = u.id
      ), '{}') AS "guestLocationIds"
    FROM public.users u
    JOIN public.roles r ON r.id = u.role_id
    LEFT JOIN public.locations l ON l.id = u.location_id
  `

  function visibleTo(caller, row) {
    if (caller.isSuper) return true

    return (
      programAdminRoles.includes(row.roleCode) &&
      row.programIds.some((id) => caller.programIds.has(id))
    )
  }

  function manageableBy(caller, row) {
    if (caller.isSuper) return true

    return (
      programAdminRoles.includes(row.roleCode) &&
      row.programIds.length > 0 &&
      row.programIds.every((id) => caller.programIds.has(id))
    )
  }

  async function loadUser(id) {
    const result = await pool.query(`${listSql} WHERE u.id = $1`, [id])

    return result.rows[0] || null
  }

  router.get('/options', async (req, res) => {
    try {
      const caller = await loadCaller(req)

      if (!mustBeAdmin(caller, res)) return

      const roles = await pool.query(
        `SELECT id::text AS id, code, name, level_code AS "levelCode"
         FROM public.roles ORDER BY sort_order`
      )

      const programs = await pool.query(
        `SELECT id::text AS id, code, name FROM public.programs
         ORDER BY sort_order`
      )

      const locations = await pool.query(
        `SELECT l.id::text AS id, l.sps_code AS "spsCode", l.name,
                COALESCE((
                  SELECT ARRAY_AGG(lp.program_id::text)
                  FROM public.location_programs lp
                  WHERE lp.location_id = l.id
                ), '{}') AS "programIds"
         FROM public.locations l ORDER BY l.sps_code`
      )

      const staff = await pool.query(
        `SELECT s.id::text AS id, s.staff_name AS "staffName", s.email,
                s.designation, s.location_id::text AS "locationId",
                l.name AS "locationName"
         FROM public.staff s
         JOIN public.locations l ON l.id = s.location_id
         WHERE s.status = 'Active' AND s.email IS NOT NULL
           AND NOT EXISTS (
             SELECT 1 FROM public.users u WHERE u.staff_id = s.id)
         ORDER BY s.staff_name`
      )

      const allowedPrograms = programs.rows.filter(
        (program) => caller.isSuper || caller.programIds.has(program.id)
      )
      const allowedIds = new Set(allowedPrograms.map((program) => program.id))

      res.json({
        roles: roles.rows.filter((role) => roleAllowed(caller, role.code)),
        programs: allowedPrograms,
        locations: locations.rows.filter(
          (location) =>
            caller.isSuper ||
            location.programIds.some((id) => allowedIds.has(id))
        ),
        staff: staff.rows,
        callerIsSuper: caller.isSuper,
      })
    } catch (error) {
      console.error('User options failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to load the form lists.' })
    }
  })

  router.get('/', async (req, res) => {
    try {
      const caller = await loadCaller(req)

      if (!mustBeAdmin(caller, res)) return

      const result = await pool.query(
        `${listSql} ORDER BY u.is_test, r.sort_order, u.full_name`
      )

      res.json(result.rows.filter((row) => visibleTo(caller, row)))
    } catch (error) {
      console.error('User list failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to load the users.' })
    }
  })

  // Reads and checks the form. Returns { error } or the clean values.
  async function readInput(body, caller, existing) {
    const roleId = typeof body?.roleId === 'string' ? body.roleId : ''

    if (!validId(roleId)) return { error: 'Select a Role.' }

    const roleResult = await pool.query(
      'SELECT id, code, name, level_code FROM public.roles WHERE id = $1',
      [roleId]
    )
    const role = roleResult.rows[0]

    if (!role) return { error: 'Select a valid Role.' }

    if (!roleAllowed(caller, role.code)) {
      return { error: `You cannot give the role ${role.name}.` }
    }

    if (role.code === 'SUPER_ADMIN' && existing?.roleCode !== 'SUPER_ADMIN') {
      // A backup Super Admin is allowed, but only by a Super Admin.
      if (!caller.isSuper) return { error: 'Only a Super Admin can do this.' }
    }

    const level = role.level_code
    const values = {
      role,
      staffId: null,
      fullName: '',
      email: '',
      locationId: null,
      programIds: [],
      guestLocationIds: [],
      validUntil: null,
    }

    // ---- who the person is
    if (level === 'GUEST') {
      values.fullName =
        typeof body?.fullName === 'string' ? body.fullName.trim() : ''
      values.email =
        typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''

      if (!values.fullName) return { error: 'Enter the Guest name.' }

      if (
        values.email.length > 254 ||
        !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email)
      ) {
        return { error: 'Enter a valid Email for the Guest.' }
      }

      const rawDate = body?.validUntil

      if (rawDate !== undefined && rawDate !== null && rawDate !== '') {
        if (typeof rawDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
          return { error: 'Enter a valid Valid Until date.' }
        }

        const check = new Date(`${rawDate}T00:00:00Z`)

        if (
          Number.isNaN(check.getTime()) ||
          check.toISOString().slice(0, 10) !== rawDate
        ) {
          return { error: 'Enter a valid Valid Until date.' }
        }

        values.validUntil = rawDate
      }
    } else if (existing) {
      if (!existing.staffId) {
        return {
          error:
            'This person has no Staff record, so this role cannot be given. ' +
            'Create a new login from a Staff person instead.',
        }
      }
    } else {
      const staffId = typeof body?.staffId === 'string' ? body.staffId : ''

      if (!validId(staffId)) return { error: 'Select the Staff person.' }

      const staff = await pool.query(
        `SELECT id, staff_name, email FROM public.staff
         WHERE id = $1 AND status = 'Active' AND email IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM public.users WHERE staff_id = $1)`,
        [staffId]
      )

      if (staff.rows.length === 0) {
        return {
          error:
            'This Staff person cannot get a login (Active, with an Email, ' +
            'and no login yet).',
        }
      }

      values.staffId = staff.rows[0].id
      values.fullName = staff.rows[0].staff_name
      values.email = staff.rows[0].email.toLowerCase()
    }

    // ---- Programs
    const programIds = idList(body?.programIds)
    const allPrograms = await pool.query(
      'SELECT id::text AS id FROM public.programs'
    )
    const known = new Set(allPrograms.rows.map((row) => row.id))

    if (programIds.some((id) => !known.has(id))) {
      return { error: 'Select valid Programs.' }
    }

    if (
      !caller.isSuper &&
      programIds.some((id) => !caller.programIds.has(id))
    ) {
      return { error: 'You can give only your own Programs.' }
    }

    const needsPrograms = !['SUPER_ADMIN', 'COMPETENT_AUTHORITY'].includes(
      role.code
    )

    if (needsPrograms && programIds.length === 0) {
      return { error: 'Select at least one Program.' }
    }

    values.programIds = needsPrograms ? programIds : []

    // ---- Location (Location level) / Locations (Guest)
    const mapped = await pool.query(
      `SELECT location_id::text AS location_id, program_id::text AS program_id
       FROM public.location_programs`
    )
    const programsOfLocation = new Map()

    for (const row of mapped.rows) {
      if (!programsOfLocation.has(row.location_id)) {
        programsOfLocation.set(row.location_id, new Set())
      }

      programsOfLocation.get(row.location_id).add(row.program_id)
    }

    if (level === 'LOCATION') {
      const locationId =
        typeof body?.locationId === 'string' ? body.locationId : ''

      if (!validId(locationId)) return { error: 'Select the Location.' }

      const here = programsOfLocation.get(locationId) || new Set()

      if (values.programIds.some((id) => !here.has(id))) {
        return {
          error:
            'Every selected Program must be mapped to this Location ' +
            '(Location Master, Programs at this Location).',
        }
      }

      values.locationId = locationId
    }

    if (level === 'GUEST') {
      const locationIds = idList(body?.guestLocationIds)

      if (locationIds.length === 0) {
        return { error: 'Select at least one Location for the Guest.' }
      }

      for (const id of locationIds) {
        const here = programsOfLocation.get(id) || new Set()

        if (!values.programIds.some((programId) => here.has(programId))) {
          return {
            error:
              'Each Location of a Guest must run at least one of the ' +
              'selected Programs.',
          }
        }
      }

      values.guestLocationIds = locationIds
    }

    return values
  }

  async function lastSuperAdmin(userId) {
    const result = await pool.query(
      `SELECT COUNT(*)::int AS n FROM public.users u
       JOIN public.roles r ON r.id = u.role_id
       WHERE r.code = 'SUPER_ADMIN' AND u.is_active AND NOT u.is_test
         AND u.id <> $1`,
      [userId]
    )

    return result.rows[0].n === 0
  }

  async function saveScope(client, userId, values) {
    await client.query('DELETE FROM public.user_programs WHERE user_id = $1', [
      userId,
    ])
    await client.query('DELETE FROM public.user_locations WHERE user_id = $1', [
      userId,
    ])

    for (const programId of values.programIds) {
      await client.query(
        'INSERT INTO public.user_programs (user_id, program_id) VALUES ($1, $2)',
        [userId, programId]
      )
    }

    for (const locationId of values.guestLocationIds) {
      await client.query(
        'INSERT INTO public.user_locations (user_id, location_id) VALUES ($1, $2)',
        [userId, locationId]
      )
    }
  }

  function dbError(error, res) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'This Email already has a login.',
      })
    }

    console.error('User operation failed. Code:', error.code)
    res.status(500).json({ message: 'Unable to complete the request.' })
  }

  router.post('/', async (req, res) => {
    try {
      const caller = await loadCaller(req)

      if (!mustBeAdmin(caller, res)) return

      const values = await readInput(req.body, caller, null)

      if (values.error) return res.status(400).json({ message: values.error })

      const password =
        typeof req.body?.password === 'string' ? req.body.password : ''
      const problem = passwordProblem(password)

      if (problem) return res.status(400).json({ message: problem })

      const hash = await hashPassword(password)
      const client = await pool.connect()
      let newId

      try {
        await client.query('BEGIN')

        const created = await client.query(
          `INSERT INTO public.users
             (staff_id, full_name, email, password_hash, role_id,
              location_id, valid_until, must_change_password)
           VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
           RETURNING id::text AS id`,
          [
            values.staffId,
            values.fullName,
            values.email,
            hash,
            values.role.id,
            values.locationId,
            values.validUntil,
          ]
        )

        newId = created.rows[0].id
        await saveScope(client, newId, values)
        await client.query('COMMIT')
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {})
        throw error
      } finally {
        client.release()
      }

      await log(caller.id, newId, values.email, 'user_create', req, values.role.name)
      res.status(201).json(await loadUser(newId))
    } catch (error) {
      dbError(error, res)
    }
  })

  router.put('/:id', async (req, res) => {
    if (!validId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user.' })
    }

    try {
      const caller = await loadCaller(req)

      if (!mustBeAdmin(caller, res)) return

      const existing = await loadUser(req.params.id)

      if (!existing || !visibleTo(caller, existing)) {
        return res.status(404).json({ message: 'User not found.' })
      }

      if (!manageableBy(caller, existing)) {
        return res.status(403).json({ message: 'You cannot change this user.' })
      }

      const isSelf = existing.id === caller.id
      const values = await readInput(req.body, caller, existing)

      if (values.error) return res.status(400).json({ message: values.error })

      const isActive =
        typeof req.body?.isActive === 'boolean'
          ? req.body.isActive
          : existing.isActive

      if (isSelf && (values.role.code !== existing.roleCode || !isActive)) {
        return res.status(400).json({
          message: 'You cannot change your own role or switch yourself off.',
        })
      }

      if (
        existing.roleCode === 'SUPER_ADMIN' &&
        !existing.isTest &&
        (values.role.code !== 'SUPER_ADMIN' || !isActive) &&
        (await lastSuperAdmin(existing.id))
      ) {
        return res.status(400).json({
          message: 'This is the last Super Admin. Make another one first.',
        })
      }

      const client = await pool.connect()

      try {
        await client.query('BEGIN')

        if (values.role.level_code === 'GUEST') {
          await client.query(
            `UPDATE public.users
             SET full_name = $2, email = $3, role_id = $4, location_id = NULL,
                 valid_until = $5, is_active = $6, updated_at = NOW()
             WHERE id = $1`,
            [
              existing.id,
              values.fullName,
              values.email,
              values.role.id,
              values.validUntil,
              isActive,
            ]
          )
        } else {
          await client.query(
            `UPDATE public.users
             SET role_id = $2, location_id = $3, valid_until = NULL,
                 is_active = $4, updated_at = NOW()
             WHERE id = $1`,
            [existing.id, values.role.id, values.locationId, isActive]
          )
        }

        await saveScope(client, existing.id, values)

        if (!isActive) {
          await client.query('DELETE FROM public.sessions WHERE user_id = $1', [
            existing.id,
          ])
        }

        await client.query('COMMIT')
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {})
        throw error
      } finally {
        client.release()
      }

      const event =
        isActive === existing.isActive
          ? 'user_edit'
          : isActive
            ? 'user_on'
            : 'user_off'

      await log(caller.id, existing.id, existing.email, event, req, values.role.name)
      res.json(await loadUser(existing.id))
    } catch (error) {
      dbError(error, res)
    }
  })

  async function targetFor(req, res) {
    if (!validId(req.params.id)) {
      res.status(400).json({ message: 'Invalid user.' })
      return null
    }

    const caller = await loadCaller(req)

    if (!mustBeAdmin(caller, res)) return null

    const target = await loadUser(req.params.id)

    if (!target || !visibleTo(caller, target)) {
      res.status(404).json({ message: 'User not found.' })
      return null
    }

    if (!manageableBy(caller, target)) {
      res.status(403).json({ message: 'You cannot change this user.' })
      return null
    }

    return { caller, target }
  }

  router.post('/:id/reset-password', async (req, res) => {
    try {
      const found = await targetFor(req, res)

      if (!found) return

      const password =
        typeof req.body?.password === 'string' ? req.body.password : ''
      const problem = passwordProblem(password)

      if (problem) return res.status(400).json({ message: problem })

      const hash = await hashPassword(password)

      await pool.query(
        `UPDATE public.users
         SET password_hash = $2, must_change_password = TRUE,
             failed_attempts = 0, locked_until = NULL, updated_at = NOW()
         WHERE id = $1`,
        [found.target.id, hash]
      )
      await pool.query('DELETE FROM public.sessions WHERE user_id = $1', [
        found.target.id,
      ])
      await log(found.caller.id, found.target.id, found.target.email, 'password_reset', req)

      res.json({ ok: true })
    } catch (error) {
      dbError(error, res)
    }
  })

  router.post('/:id/unlock', async (req, res) => {
    try {
      const found = await targetFor(req, res)

      if (!found) return

      await pool.query(
        `UPDATE public.users
         SET failed_attempts = 0, locked_until = NULL, updated_at = NOW()
         WHERE id = $1`,
        [found.target.id]
      )
      await log(found.caller.id, found.target.id, found.target.email, 'unlock', req)

      res.json({ ok: true })
    } catch (error) {
      dbError(error, res)
    }
  })

  return router
}
