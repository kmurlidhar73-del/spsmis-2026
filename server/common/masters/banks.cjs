const express = require('express')
const addDeleteRoute = require('./delete-route.cjs')

module.exports = function createBankRouter(pool) {
  const router = express.Router()

  const columns = `
    id::text AS id,
    bank_code AS "bankCode",
    name,
    ifsc_code AS "ifscCode",
    branch_name AS "branchName",
    remark
  `

  function validate(body) {
    const name =
      typeof body?.name === 'string' ? body.name.trim() : ''

    const ifscCode =
      typeof body?.ifscCode === 'string'
        ? body.ifscCode.trim().toUpperCase()
        : ''

    const branchName =
      typeof body?.branchName === 'string'
        ? body.branchName.trim()
        : ''

    const remark =
      typeof body?.remark === 'string' ? body.remark.trim() : ''

    if (!name || !ifscCode || !branchName) {
      return {
        error: 'Enter Bank Name, IFSC Code and Branch Name.',
      }
    }

    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
      return {
        error:
          'Enter a valid 11-character IFSC Code. The fifth character must be zero.',
      }
    }

    return { name, ifscCode, branchName, remark }
  }

  function handleError(error, res) {
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'This IFSC Code already exists.',
      })
    }

    console.error('Bank operation failed. Code:', error.code)

    return res.status(500).json({
      message: 'Unable to complete the Bank request. Please try again.',
    })
  }

  router.get('/', async (_req, res) => {
    try {
      const result = await pool.query(`
        SELECT ${columns}
        FROM public.banks
        ORDER BY name, branch_name, id
      `)

      res.json(result.rows)
    } catch (error) {
      handleError(error, res)
    }
  })

  router.post('/', async (req, res) => {
    const values = validate(req.body)

    if (values.error) {
      return res.status(400).json({ message: values.error })
    }

    try {
      const result = await pool.query(
        `INSERT INTO public.banks
           (name, ifsc_code, branch_name, remark)
         VALUES ($1, $2, $3, $4)
         RETURNING ${columns}`,
        [
          values.name,
          values.ifscCode,
          values.branchName,
          values.remark,
        ]
      )

      res.status(201).json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  router.put('/:id', async (req, res) => {
    const id = req.params.id

    if (
      !/^[1-9]\d*$/.test(id) ||
      id.length > 19 ||
      BigInt(id) > 9223372036854775807n
    ) {
      return res.status(400).json({
        message: 'Invalid Bank record ID.',
      })
    }

    const values = validate(req.body)

    if (values.error) {
      return res.status(400).json({ message: values.error })
    }

    try {
      const result = await pool.query(
        `UPDATE public.banks
         SET name = $1,
             ifsc_code = $2,
             branch_name = $3,
             remark = $4
         WHERE id = $5
         RETURNING ${columns}`,
        [
          values.name,
          values.ifscCode,
          values.branchName,
          values.remark,
          id,
        ]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'Bank record not found.',
        })
      }

      res.json(result.rows[0])
    } catch (error) {
      handleError(error, res)
    }
  })

  addDeleteRoute(router, pool, { table: 'public.banks', label: 'Bank' })

  return router
}