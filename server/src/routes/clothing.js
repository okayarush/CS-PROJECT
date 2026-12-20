const express = require('express');
const db = require('../db');
const { requireRole } = require('../auth');
const { badRequest, notFound, conflict } = require('../errors');
const { storeGarmentImage, removeStoredImage } = require('../images');

const router = express.Router();
const str = (v) => String(v == null ? '' : v).trim();

/* Public listing columns: no donor id or contact details ever leave the server here. */
const MARKET_COLUMNS = `cloth_id, title, category, size, fit, \`condition\`, description, image_url,
  approval_status, availability_status, created_at`;

router.get('/clothing', async (req, res) => {
  const rows = await db.query(
    `SELECT ${MARKET_COLUMNS} FROM clothing
     WHERE approval_status = 'APPROVED' AND availability_status = 'AVAILABLE'
     ORDER BY created_at DESC`
  );
  res.json(rows);
});

router.get('/stats/public', async (req, res) => {
  const [counts] = await db.query(
    `SELECT
       (SELECT COUNT(*) FROM clothing) AS total,
       (SELECT COUNT(*) FROM clothing WHERE approval_status = 'APPROVED') AS approved,
       (SELECT COUNT(*) FROM distributions WHERE status = 'COMPLETED') AS fulfilled`
  );
  // Same baseline numbers as demo mode, plus live counts.
  res.json({
    itemsDonated: 1240 + Number(counts.total),
    peopleHelped: 890 + Number(counts.fulfilled),
    wasteSavedTons: Number((3.1 + Number(counts.approved) * 0.02).toFixed(1))
  });
});

router.get('/donor/clothing', requireRole('DONOR'), async (req, res) => {
  // Each listing joined with its live request (if any) and that request's distribution.
  const rows = await db.query(
    `SELECT c.*,
            r.status            AS active_request_status,
            d.status            AS distribution_status,
            d.delivery_mode     AS distribution_mode,
            d.distribution_date AS distribution_date
     FROM clothing c
     LEFT JOIN requests r ON r.request_id = (
       SELECT r2.request_id FROM requests r2
       WHERE r2.cloth_id = c.cloth_id AND r2.status IN ('PENDING', 'APPROVED', 'FULFILLED')
       ORDER BY r2.request_date DESC LIMIT 1
     )
     LEFT JOIN distributions d ON d.request_id = r.request_id
     WHERE c.donor_user_id = ?
     ORDER BY c.created_at DESC`,
    [req.user.user_id]
  );
  res.json(rows);
});

router.post('/clothing', requireRole('DONOR'), async (req, res) => {
  const body = req.body || {};
  if (body.condition !== 'GOOD') {
    throw badRequest('Only clothing in GOOD condition can be submitted to Revogue.');
  }
  const title = str(body.title);
  const description = str(body.description);
  if (!title || !body.category || !body.size || !description || !body.image_url) {
    throw badRequest('Please complete all required fields and upload a garment photograph.');
  }

  let savedImage = null;
  try {
    const item = await db.withTransaction(async (conn) => {
      const clothId = await db.nextId(conn, 'clothing', 'cloth_id', 'CL-');
      savedImage = await storeGarmentImage(body.image_url, clothId);
      const row = {
        cloth_id: clothId,
        donor_user_id: req.user.user_id,
        title,
        category: str(body.category),
        size: str(body.size),
        fit: str(body.fit) || 'Unisex',
        condition: 'GOOD',
        description,
        image_url: savedImage,
        approval_status: 'PENDING', // every new listing waits for admin review
        availability_status: 'UNAVAILABLE',
        reviewed_by_admin_id: null,
        reviewed_at: null,
        review_remarks: '',
        created_at: new Date()
      };
      await conn.query(
        `INSERT INTO clothing (cloth_id, donor_user_id, title, category, size, fit, \`condition\`,
           description, image_url, approval_status, availability_status, review_remarks, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'GOOD', ?, ?, 'PENDING', 'UNAVAILABLE', '', ?)`,
        [row.cloth_id, row.donor_user_id, row.title, row.category, row.size, row.fit,
          row.description, row.image_url, row.created_at]
      );
      return row;
    });
    res.status(201).json(item);
  } catch (err) {
    if (savedImage) await removeStoredImage(savedImage);
    throw err;
  }
});

router.patch('/clothing/:id/review', requireRole('ADMIN'), async (req, res) => {
  const decision = req.body && req.body.decision;
  const remarks = str(req.body && req.body.remarks);
  if (!['APPROVED', 'REJECTED'].includes(decision)) throw badRequest('Decision must be APPROVED or REJECTED.');

  const item = await db.withTransaction(async (conn) => {
    const [[row]] = await conn.query('SELECT * FROM clothing WHERE cloth_id = ? FOR UPDATE', [req.params.id]);
    if (!row) throw notFound('Listing not found.');
    if (row.approval_status !== 'PENDING') throw conflict('This listing has already been reviewed.');
    if (decision === 'REJECTED' && !remarks) {
      throw badRequest('Please provide a rejection remark so the donor knows why.');
    }

    row.approval_status = decision;
    row.availability_status = decision === 'APPROVED' ? 'AVAILABLE' : 'UNAVAILABLE';
    row.reviewed_by_admin_id = await db.getAdminIdForUser(conn, req.user.user_id);
    row.reviewed_at = new Date();
    row.review_remarks = remarks || 'Approved for marketplace listing.';

    await conn.query(
      `UPDATE clothing SET approval_status = ?, availability_status = ?, reviewed_by_admin_id = ?,
         reviewed_at = ?, review_remarks = ?
       WHERE cloth_id = ?`,
      [row.approval_status, row.availability_status, row.reviewed_by_admin_id, row.reviewed_at,
        row.review_remarks, row.cloth_id]
    );
    return row;
  });
  res.json(item);
});

module.exports = router;
