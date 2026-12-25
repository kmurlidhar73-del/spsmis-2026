const crypto = require('node:crypto')

// Passwords are stored scrambled with scrypt (built into Node). Nobody,
// including the admins and us, can read a saved password.

const keyLength = 64
const cost = 16384

function scrypt(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      keyLength,
      { N: cost, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key))
    )
  })
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16)
  const key = await scrypt(password, salt)

  return `scrypt$${cost}$${salt.toString('hex')}$${key.toString('hex')}`
}

async function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false

  const parts = stored.split('$')

  if (parts.length !== 4 || parts[0] !== 'scrypt') return false

  const salt = Buffer.from(parts[2], 'hex')
  const expected = Buffer.from(parts[3], 'hex')
  const actual = await scrypt(password, salt)

  return (
    actual.length === expected.length &&
    crypto.timingSafeEqual(actual, expected)
  )
}

// Rule agreed with MITAN: at least 8 characters, no forced symbols.
function passwordProblem(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'The password must have at least 8 characters.'
  }

  if (password.length > 200) {
    return 'The password is too long (200 characters at most).'
  }

  return null
}

module.exports = { hashPassword, verifyPassword, passwordProblem }
