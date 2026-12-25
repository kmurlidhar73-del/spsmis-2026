const crypto = require('node:crypto')
const express = require('express')
const {
  hashPassword,
  verifyPassword,
  passwordProblem,
} = require('./password.cjs')

// ---- settings ------------------------------------------------------
const cookieName = 'sps_session'
const sessionHours = 12 // stay logged in 12 hours (MITAN)
const maxFailedTries = 5
const lockMinutes = 15

function devQuickLoginOn() {
  return String(process.env.DEV_QUICK_LOGIN || '').toLowerCase() === 'on'
}

function isLoopback(req) {
  const address = req.socket?.remoteAddress || ''

  return (
    address === '127.0.0.1' ||
    address === '::1' ||
    address === '::ffff:127.0.0.1'
  )
}

// The server refuses to start in live mode while quick sign-in is on.
function checkStartupSafety() {
  if (process.env.NODE_ENV === 'production' && devQuickLoginOn()) {
    throw new Error(
      'DEV_QUICK_LOGIN is ON while NODE_ENV is production. ' +
        'Turn it off in server/.env before going live.'
    )
  }
}

// ---- small helpers -------------------------------------------------
function readCookie(req, name) {
  const header = req.headers.cookie || ''

  for (const part of header.split(';')) {
    const index = part.indexOf('=')

    if (index > 0 && part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim())
    }
  }

  return ''
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function setSessionCookie(res, token, maxAgeSeconds) {
  const flags = [
    `${cookieName}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ]

  if (process.env.NODE_ENV === 'production') flags.push('Secure')

  res.setHeader('Set-Cookie', flags.join('; '))
}

function clearSessionCookie(res) {
  setSessionCookie(res, '', 0)
}

// One fixed hash so that a wrong email takes as long as a wrong password.
let dummyHashPromise = null
function dummyHash() {
  if (!dummyHashPromise) dummyHashPromise = hashPassword('not-a-real-password')
  return dummyHashPromise
}

const userSelect = `
  u.id::text AS id,
  u.full_name AS "fullName",
  u.email,
  u.role_id,
  r.code AS "roleCode",
  r.name AS "roleName",
  r.level_code AS "levelCode",
  u.location_id::text AS "locationId",
  u.is_active AS "isActive",
  TO_CHAR(u.valid_until, 'YYYY-MM-DD') AS "validUntil",
  u.must_change_password AS "mustChangePassword"
`

module.exports = function createAuth(pool) {
  const router = express.Router()

  async function log(userId, email, event, req) {
    try {
      await pool.query(
        `INSERT INTO public.auth_log (user_id, email, event, ip)
         VALUES ($1, $2, $3, $4)`,
        [userId, email, event, req.socket?.remoteAddress || null]
      )
    } catch {
      // The log must never stop a login.
    }
  }

  async function createSession(req, res, userId) {
    const token = crypto.randomBytes(32).toString('hex')

    await pool.query(
      `INSERT INTO public.sessions
         (token_hash, user_id, expires_at, ip, user_agent)
       VALUES ($1, $2, NOW() + ($3 || ' hours')::interval, $4, $5)`,
      [
        hashToken(token),
        userId,
        String(sessionHours),
        req.socket?.remoteAddress || null,
        String(req.headers['user-agent'] || '').slice(0, 300),
      ]
    )

    // Old, finished sessions are removed now and then.
    await pool.query('DELETE FROM public.sessions WHERE expires_at < NOW()')

    setSessionCookie(res, token, sessionHours * 3600)
    await pool.query(
      'UPDATE public.users SET last_login_at = NOW() WHERE id = $1',
      [userId]
    )
  }

  // Who is logged in (null when nobody / session finished).
  async function currentUser(req) {
    const token = readCookie(req, cookieName)

    if (!token) return null

    const result = await pool.query(
      `SELECT ${userSelect}
       FROM public.sessions s
       JOIN public.users u ON u.id = s.user_id
       JOIN public.roles r ON r.id = u.role_id
       WHERE s.token_hash = $1
         AND s.expires_at > NOW()
         AND u.is_active
         AND (u.valid_until IS NULL OR u.valid_until >= CURRENT_DATE)`,
      [hashToken(token)]
    )

    return result.rows[0] || null
  }

  async function describeUser(user) {
    const everyProgram =
      user.roleCode === 'SUPER_ADMIN' ||
      user.roleCode === 'COMPETENT_AUTHORITY'

    const programs = await pool.query(
      everyProgram
        ? `SELECT id::text AS id, code, name FROM public.programs
           ORDER BY sort_order`
        : `SELECT p.id::text AS id, p.code, p.name
           FROM public.user_programs up
           JOIN public.programs p ON p.id = up.program_id
           WHERE up.user_id = $1
           ORDER BY p.sort_order`,
      everyProgram ? [] : [user.id]
    )

    let locations = 'all'

    if (user.levelCode === 'LOCATION') {
      locations = user.locationId ? [user.locationId] : []
    } else if (user.levelCode === 'GUEST') {
      const rows = await pool.query(
        `SELECT location_id::text AS id FROM public.user_locations
         WHERE user_id = $1`,
        [user.id]
      )
      locations = rows.rows.map((row) => row.id)
    }

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      roleCode: user.roleCode,
      roleName: user.roleName,
      levelCode: user.levelCode,
      locationId: user.locationId,
      validUntil: user.validUntil,
      mustChangePassword: user.mustChangePassword,
      programs: programs.rows,
      locations,
    }
  }

  // ---- gate for every other /api route -----------------------------
  async function requireLogin(req, res, next) {
    try {
      const user = await currentUser(req)

      if (!user) {
        return res.status(401).json({
          message: 'Please sign in.',
        })
      }

      req.user = user
      next()
    } catch (error) {
      console.error('Session check failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to check the login.' })
    }
  }

  async function superAdminExists() {
    const result = await pool.query(
      `SELECT 1 FROM public.users u
       JOIN public.roles r ON r.id = u.role_id
       WHERE r.code = 'SUPER_ADMIN' AND NOT u.is_test
       LIMIT 1`
    )

    return result.rows.length > 0
  }

  // ---- routes -------------------------------------------------------
  router.get('/status', async (req, res) => {
    try {
      res.json({
        setupNeeded: !(await superAdminExists()),
        setupKeyRequired: Boolean(process.env.SETUP_KEY),
        devQuickLogin: devQuickLoginOn() && isLoopback(req),
      })
    } catch (error) {
      console.error('Status failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to reach the login service.' })
    }
  })

  router.get('/me', async (req, res) => {
    try {
      const user = await currentUser(req)

      if (!user) return res.status(401).json({ message: 'Please sign in.' })

      res.json({
        ...(await describeUser(user)),
        devQuickLogin: devQuickLoginOn() && isLoopback(req),
      })
    } catch (error) {
      console.error('Me failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to read the login.' })
    }
  })

  router.post('/login', async (req, res) => {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : ''
    const password =
      typeof req.body?.password === 'string' ? req.body.password : ''

    const wrong = {
      message: 'The email or password is not correct.',
    }

    if (!email || !password || password.length > 200) {
      return res.status(400).json(wrong)
    }

    try {
      const found = await pool.query(
        `SELECT u.id, u.password_hash, u.is_active, u.failed_attempts,
                u.locked_until, u.valid_until,
                (u.locked_until IS NOT NULL AND u.locked_until > NOW())
                  AS is_locked,
                CEIL(EXTRACT(EPOCH FROM (u.locked_until - NOW())) / 60)
                  AS lock_minutes,
                (u.valid_until IS NOT NULL
                  AND u.valid_until < CURRENT_DATE) AS is_expired
         FROM public.users u
         WHERE LOWER(u.email) = $1`,
        [email]
      )

      const user = found.rows[0]

      if (!user) {
        await verifyPassword(password, await dummyHash())
        await log(null, email, 'login_fail', req)
        return res.status(401).json(wrong)
      }

      if (user.is_locked) {
        await log(user.id, email, 'login_while_locked', req)
        return res.status(423).json({
          message:
            `Too many wrong tries. Try again in ${user.lock_minutes} ` +
            'minute(s), or ask an admin to unlock the account.',
        })
      }

      const correct = await verifyPassword(password, user.password_hash)

      if (!correct) {
        const attempts = user.failed_attempts + 1

        if (attempts >= maxFailedTries) {
          await pool.query(
            `UPDATE public.users
             SET failed_attempts = 0,
                 locked_until = NOW() + ($2 || ' minutes')::interval
             WHERE id = $1`,
            [user.id, String(lockMinutes)]
          )
          await log(user.id, email, 'locked', req)

          return res.status(423).json({
            message:
              `Too many wrong tries. The account is locked for ` +
              `${lockMinutes} minutes.`,
          })
        }

        await pool.query(
          'UPDATE public.users SET failed_attempts = $2 WHERE id = $1',
          [user.id, attempts]
        )
        await log(user.id, email, 'login_fail', req)

        return res.status(401).json(wrong)
      }

      if (!user.is_active) {
        return res.status(403).json({
          message: 'This account is switched off. Ask an admin.',
        })
      }

      if (user.is_expired) {
        return res.status(403).json({
          message: 'This account has expired. Ask an admin.',
        })
      }

      await pool.query(
        `UPDATE public.users
         SET failed_attempts = 0, locked_until = NULL
         WHERE id = $1`,
        [user.id]
      )
      await createSession(req, res, user.id)
      await log(user.id, email, 'login_ok', req)

      const me = await currentUserById(user.id)
      res.json({ ...(await describeUser(me)), devQuickLogin: false })
    } catch (error) {
      console.error('Login failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to sign in. Try again.' })
    }
  })

  async function currentUserById(id) {
    const result = await pool.query(
      `SELECT ${userSelect}
       FROM public.users u
       JOIN public.roles r ON r.id = u.role_id
       WHERE u.id = $1`,
      [id]
    )

    return result.rows[0]
  }

  router.post('/logout', async (req, res) => {
    try {
      const token = readCookie(req, cookieName)

      if (token) {
        const result = await pool.query(
          `DELETE FROM public.sessions WHERE token_hash = $1
           RETURNING user_id`,
          [hashToken(token)]
        )

        if (result.rows[0]) {
          await log(result.rows[0].user_id, null, 'logout', req)
        }
      }

      clearSessionCookie(res)
      res.json({ ok: true })
    } catch (error) {
      console.error('Logout failed. Code:', error.code)
      clearSessionCookie(res)
      res.status(500).json({ message: 'Unable to sign out.' })
    }
  })

  // ---- a person changes his OWN password ----------------------------
  router.post('/change-password', async (req, res) => {
    try {
      const user = await currentUser(req)

      if (!user) return res.status(401).json({ message: 'Please sign in.' })

      const current =
        typeof req.body?.currentPassword === 'string'
          ? req.body.currentPassword
          : ''
      const next =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword : ''

      const problem = passwordProblem(next)

      if (problem) return res.status(400).json({ message: problem })

      if (next === current) {
        return res.status(400).json({
          message: 'Choose a new password that is different from the old one.',
        })
      }

      const row = await pool.query(
        'SELECT password_hash FROM public.users WHERE id = $1',
        [user.id]
      )

      if (!(await verifyPassword(current, row.rows[0].password_hash))) {
        return res
          .status(400)
          .json({ message: 'The current password is not correct.' })
      }

      const hash = await hashPassword(next)

      await pool.query(
        `UPDATE public.users
         SET password_hash = $2, must_change_password = FALSE,
             failed_attempts = 0, locked_until = NULL, updated_at = NOW()
         WHERE id = $1`,
        [user.id, hash]
      )

      // Every OTHER browser of this person is signed out.
      await pool.query(
        'DELETE FROM public.sessions WHERE user_id = $1 AND token_hash <> $2',
        [user.id, hashToken(readCookie(req, cookieName))]
      )
      await log(user.id, user.email, 'password_change', req)

      res.json({ ok: true })
    } catch (error) {
      console.error('Change password failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to change the password.' })
    }
  })

  // ---- first-time setup of the Super Admin --------------------------
  router.get('/setup-staff', async (_req, res) => {
    try {
      if (await superAdminExists()) {
        return res.status(403).json({ message: 'Setup is already done.' })
      }

      const result = await pool.query(
        `SELECT s.id::text AS id, s.staff_name AS "staffName", s.email,
                s.designation
         FROM public.staff s
         WHERE s.status = 'Active'
           AND s.email IS NOT NULL
           AND NOT EXISTS (
             SELECT 1 FROM public.users u WHERE u.staff_id = s.id
           )
         ORDER BY s.staff_name`
      )

      res.json(result.rows)
    } catch (error) {
      console.error('Setup staff failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to load the Staff list.' })
    }
  })

  router.post('/setup', async (req, res) => {
    const staffId =
      typeof req.body?.staffId === 'string' ? req.body.staffId.trim() : ''
    const password =
      typeof req.body?.password === 'string' ? req.body.password : ''
    const setupKey =
      typeof req.body?.setupKey === 'string' ? req.body.setupKey : ''

    if (!/^[1-9]\d{0,17}$/.test(staffId)) {
      return res.status(400).json({ message: 'Select your Staff record.' })
    }

    const problem = passwordProblem(password)

    if (problem) return res.status(400).json({ message: problem })

    if (process.env.SETUP_KEY) {
      const a = Buffer.from(setupKey)
      const b = Buffer.from(process.env.SETUP_KEY)

      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(403).json({ message: 'The setup key is not correct.' })
      }
    }

    const client = await pool.connect()

    try {
      await client.query('BEGIN')
      // Only one setup at a time.
      await client.query('SELECT pg_advisory_xact_lock(4207001)')

      const exists = await client.query(
        `SELECT 1 FROM public.users u
         JOIN public.roles r ON r.id = u.role_id
         WHERE r.code = 'SUPER_ADMIN' AND NOT u.is_test LIMIT 1`
      )

      if (exists.rows.length > 0) {
        await client.query('ROLLBACK')
        return res.status(403).json({ message: 'Setup is already done.' })
      }

      const staff = await client.query(
        `SELECT id, staff_name, email FROM public.staff
         WHERE id = $1 AND status = 'Active' AND email IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM public.users WHERE staff_id = $1)`,
        [staffId]
      )

      if (staff.rows.length === 0) {
        await client.query('ROLLBACK')
        return res.status(400).json({
          message:
            'This Staff record cannot be used (it needs to be Active and ' +
            'to have an Email).',
        })
      }

      const hash = await hashPassword(password)

      const created = await client.query(
        `INSERT INTO public.users
           (staff_id, full_name, email, password_hash, role_id)
         SELECT $1, $2, LOWER($3), $4, r.id
         FROM public.roles r WHERE r.code = 'SUPER_ADMIN'
         RETURNING id`,
        [staff.rows[0].id, staff.rows[0].staff_name, staff.rows[0].email, hash]
      )

      await client.query('COMMIT')

      const userId = created.rows[0].id
      await createSession(req, res, userId)
      await log(userId, staff.rows[0].email, 'setup', req)

      const me = await currentUserById(userId)
      res.status(201).json({ ...(await describeUser(me)), devQuickLogin: false })
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {})

      if (error.code === '23505') {
        return res.status(409).json({
          message: 'This Email is already used by another login.',
        })
      }

      console.error('Setup failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to complete the setup.' })
    } finally {
      client.release()
    }
  })

  // ---- development quick sign-in ------------------------------------
  // Only when DEV_QUICK_LOGIN=on in server/.env AND the request comes
  // from this same computer. Only the test people can be used.
  function devOnly(req, res, next) {
    if (!devQuickLoginOn() || !isLoopback(req)) {
      return res.status(404).json({ message: 'Not found.' })
    }

    next()
  }

  router.get('/dev/users', devOnly, async (_req, res) => {
    try {
      const result = await pool.query(
        `SELECT u.id::text AS id, u.full_name AS "fullName", u.email,
                r.name AS "roleName"
         FROM public.users u
         JOIN public.roles r ON r.id = u.role_id
         WHERE u.is_test AND u.is_active
         ORDER BY r.sort_order, u.full_name`
      )

      res.json(result.rows)
    } catch (error) {
      console.error('Dev users failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to load the test users.' })
    }
  })

  router.post('/dev/login', devOnly, async (req, res) => {
    const userId =
      typeof req.body?.userId === 'string' ? req.body.userId.trim() : ''

    if (!/^[1-9]\d{0,17}$/.test(userId)) {
      return res.status(400).json({ message: 'Select a test user.' })
    }

    try {
      const found = await pool.query(
        `SELECT id, email FROM public.users
         WHERE id = $1 AND is_test AND is_active`,
        [userId]
      )

      if (found.rows.length === 0) {
        return res.status(404).json({ message: 'Test user not found.' })
      }

      // Switching user ends the earlier session of this browser.
      const old = readCookie(req, cookieName)
      if (old) {
        await pool.query('DELETE FROM public.sessions WHERE token_hash = $1', [
          hashToken(old),
        ])
      }

      await createSession(req, res, found.rows[0].id)
      await log(found.rows[0].id, found.rows[0].email, 'dev_login', req)

      const me = await currentUserById(found.rows[0].id)
      res.json({ ...(await describeUser(me)), devQuickLogin: true })
    } catch (error) {
      console.error('Dev login failed. Code:', error.code)
      res.status(500).json({ message: 'Unable to sign in.' })
    }
  })

  return { router, requireLogin, checkStartupSafety }
}
