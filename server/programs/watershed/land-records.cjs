const express = require('express')

module.exports = function (pool) {
  const router = express.Router()

  function validId(value) {
    return (
      (typeof value === 'string' || typeof value === 'number') &&
      /^[1-9]\d*$/.test(String(value))
    )
  }

  function validateRecord(body) {
    const landType =
      typeof body?.landType === 'string' ? body.landType : ''

    const villageId =
      body?.villageId !== undefined && body?.villageId !== null
        ? String(body.villageId)
        : ''

    const landOwner =
      typeof body?.landOwner === 'string'
        ? body.landOwner.trim()
        : ''

    const category =
      typeof body?.category === 'string'
        ? body.category.trim()
        : ''

    const area = body?.areaHa

    const khasraNo =
      typeof body?.khasraNo === 'string'
        ? body.khasraNo.trim()
        : ''

    const rangeName =
      typeof body?.rangeName === 'string'
        ? body.rangeName.trim()
        : ''

    const beat =
      typeof body?.beat === 'string'
        ? body.beat.trim()
        : ''

    const compartmentNo =
      typeof body?.compartmentNo === 'string'
        ? body.compartmentNo.trim()
        : ''

    const remarks =
      typeof body?.remarks === 'string'
        ? body.remarks.trim()
        : ''

    if (!['private', 'revenue', 'forest'].includes(landType)) {
      return { error: 'Select Private, Revenue or Forest.' }
    }

    if (!validId(villageId)) {
      return { error: 'Select a valid Village.' }
    }

    if (!landOwner) {
      return { error: 'Enter Land / Owner Name.' }
    }

    if (
      area === undefined ||
      area === null ||
      area === '' ||
      !Number.isFinite(Number(area)) ||
      Number(area) <= 0
    ) {
      return { error: 'Enter a valid Area in hectares.' }
    }

    if (!category) {
      return { error: 'Select a Category.' }
    }

    if (landType !== 'forest' && !khasraNo) {
      return { error: 'Enter Survey / Khasra Number.' }
    }

    if (
      landType === 'forest' &&
      (!rangeName || !beat || !compartmentNo)
    ) {
      return {
        error: 'Enter Range, Beat and Compartment Number for Forest land.',
      }
    }

    return {
      landType,
      villageId,
      landOwner,
      areaHa: Number(area),
      category,
      khasraNo: landType === 'forest' ? null : khasraNo,
      rangeName: landType === 'forest' ? rangeName : null,
      beat: landType === 'forest' ? beat : null,
      compartmentNo:
        landType === 'forest' ? compartmentNo : null,
      remarks,
    }
  }

  const recordColumns = `
    lr.id::text AS id,
    LPAD(lr.code::text, 6, '0') AS code,
    lr.location_id::text AS "locationId",
    lr.location_sps_code AS "locationSpsCode",
    lr.village_id::text AS "villageId",
    lr.panchayat_id::text AS "panchayatId",
    lr.land_type AS "landType",
    lr.khasra_no AS "khasraNo",
    lr.land_owner AS "landOwner",
    lr.area_ha AS "areaHa",
    lr.category,
    lr.range_name AS "rangeName",
    lr.beat,
    lr.compartment_no AS "compartmentNo",
    lr.remarks,
    v.name AS "villageName",
    p.name AS "panchayatName"
  `

  async function getVillage(locationId, villageId) {
    const result = await pool.query(
      `SELECT
         id,
         panchayat_id,
         location_sps_code
       FROM public.villages
       WHERE id = $1
         AND location_id = $2`,
      [villageId, locationId]
    )

    return result.rows[0] || null
  }

  // GET: List Land Records for one Location
  router.get('/', async (req, res) => {
    const locationId = req.query.locationId

    if (!validId(locationId)) {
      return res.status(400).json({
        message: 'A valid Location ID is required.',
      })
    }

    try {
      const result = await pool.query(
        `SELECT ${recordColumns}
         FROM public.land_records lr
         JOIN public.villages v
           ON v.id = lr.village_id
          AND v.location_id = lr.location_id
          AND v.location_sps_code = lr.location_sps_code
         JOIN public.panchayats p
           ON p.id = lr.panchayat_id
          AND p.location_id = lr.location_id
          AND p.location_sps_code = lr.location_sps_code
         WHERE lr.location_id = $1
         ORDER BY lr.code ASC`,
        [locationId]
      )

      res.json(result.rows)
    } catch (error) {
      console.error('Land Record GET failed:', error)
      res.status(500).json({
        message: 'Unable to load Land Records.',
      })
    }
  })

  // POST: Create a new Land Record
  router.post('/', async (req, res) => {
    const locationId = req.body?.locationId

    if (!validId(locationId)) {
      return res.status(400).json({
        message: 'A valid Location ID is required.',
      })
    }

    const values = validateRecord(req.body)

    if (values.error) {
      return res.status(400).json({
        message: values.error,
      })
    }

    try {
      const village = await getVillage(
        locationId,
        values.villageId
      )

      if (!village) {
        return res.status(400).json({
          message: 'The selected Village does not belong to this Location.',
        })
      }

      const result = await pool.query(
        `INSERT INTO public.land_records (
           code,
           location_id,
           location_sps_code,
           village_id,
           panchayat_id,
           land_type,
           khasra_no,
           land_owner,
           area_ha,
           category,
           range_name,
           beat,
           compartment_no,
           remarks
         )
         VALUES (
           LPAD(nextval('public.land_record_code_seq')::text, 6, '0'),
           $1, $2, $3, $4, $5, $6, $7,
           $8, $9, $10, $11, $12, $13
         )
         RETURNING id`,
        [
          locationId,
          village.location_sps_code,
          values.villageId,
          village.panchayat_id,
          values.landType,
          values.khasraNo,
          values.landOwner,
          values.areaHa,
          values.category,
          values.rangeName,
          values.beat,
          values.compartmentNo,
          values.remarks,
        ]
      )

      const saved = await pool.query(
        `SELECT ${recordColumns}
         FROM public.land_records lr
         JOIN public.villages v
           ON v.id = lr.village_id
          AND v.location_id = lr.location_id
          AND v.location_sps_code = lr.location_sps_code
         JOIN public.panchayats p
           ON p.id = lr.panchayat_id
          AND p.location_id = lr.location_id
          AND p.location_sps_code = lr.location_sps_code
         WHERE lr.id = $1`,
        [result.rows[0].id]
      )

      res.status(201).json(saved.rows[0])
    } catch (error) {
      console.error('Land Record POST failed:', error)
      res.status(500).json({
        message: 'Unable to save Land Record.',
      })
    }
  })

  // PUT: Update an existing Land Record
  router.put('/:id', async (req, res) => {
    const { id } = req.params
    const locationId = req.body?.locationId

    if (!validId(id) || !validId(locationId)) {
      return res.status(400).json({
        message: 'Invalid Land Record or Location ID.',
      })
    }

    const values = validateRecord(req.body)

    if (values.error) {
      return res.status(400).json({
        message: values.error,
      })
    }

    try {
      const village = await getVillage(
        locationId,
        values.villageId
      )

      if (!village) {
        return res.status(400).json({
          message: 'The selected Village does not belong to this Location.',
        })
      }

      const result = await pool.query(
        `UPDATE public.land_records
         SET location_sps_code = $1,
             village_id = $2,
             panchayat_id = $3,
             land_type = $4,
             khasra_no = $5,
             land_owner = $6,
             area_ha = $7,
             category = $8,
             range_name = $9,
             beat = $10,
             compartment_no = $11,
             remarks = $12,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $13
           AND location_id = $14
         RETURNING id`,
        [
          village.location_sps_code,
          values.villageId,
          village.panchayat_id,
          values.landType,
          values.khasraNo,
          values.landOwner,
          values.areaHa,
          values.category,
          values.rangeName,
          values.beat,
          values.compartmentNo,
          values.remarks,
          id,
          locationId,
        ]
      )

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: 'Land Record not found.',
        })
      }

      const updated = await pool.query(
        `SELECT ${recordColumns}
         FROM public.land_records lr
         JOIN public.villages v
           ON v.id = lr.village_id
          AND v.location_id = lr.location_id
          AND v.location_sps_code = lr.location_sps_code
         JOIN public.panchayats p
           ON p.id = lr.panchayat_id
          AND p.location_id = lr.location_id
          AND p.location_sps_code = lr.location_sps_code
         WHERE lr.id = $1
           AND lr.location_id = $2`,
        [id, locationId]
      )

      res.json(updated.rows[0])
    } catch (error) {
      console.error('Land Record PUT failed:', error)
      res.status(500).json({
        message: 'Unable to update Land Record.',
      })
    }
  })

  return router
}
