const express = require('express');
const db = require('../db');
const { requireRole } = require('../auth');
const { badRequest, notFound, conflict } = require('../errors');

const router = express.Router();
const str = (v) => String(v == null ? '' : v).trim();

router.get('/recipient/requests', requireRole('RECIPIENT'), async (req, res) => {
  const rows = await db.query(
    `SELECT r.*,
            c.cloth_id AS c_cloth_id, c.title AS c_title, c.category AS c_category, c.size AS c_size,
            c.fit AS c_fit, c.\`condition\` AS c_condition, c.description AS c_description,
            c.image_url AS c_image_url, c.approval_status AS c_approval_status,
            c.availability_status AS c_availability_status, c.created_at AS c_created_at,
            d.dist_id AS d_dist_id, d.request_id AS d_request_id, d.handled_by_admin_id AS d_handled_by_admin_id,
            d.distribution_date AS d_distribution_date, d.quantity AS d_quantity, d.delivery_mode AS d_delivery_mode,
            d.status AS d_status, d.remarks AS d_remarks, d.created_at AS d_created_at,
            d.completed_at AS d_completed_at
     FROM requests r
     LEFT JOIN clothing c ON c.cloth_id = r.cloth_id
     LEFT JOIN distributions d ON d.request_id = r.request_id
     WHERE r.recipient_user_id = ?
     ORDER BY r.request_date DESC`,
    [req.user.user_id]
  );

  // Split the prefixed columns back into nested objects; donor details are never selected.
  const pick = (row, prefix) => {
    if (row[`${prefix}${prefix === 'c_' ? 'cloth_id' : 'dist_id'}`] == null) return null;
    const out = {};
    Object.keys(row).forEach((k) => {
      if (k.startsWith(prefix)) out[k.slice(prefix.length)] = row[k];
    });
    return out;
  };
  res.json(
    rows.map((row) => {
      const base = {};
      Object.keys(row).forEach((k) => {
        if (!k.startsWith('c_') && !k.startsWith('d_')) base[k] = row[k];
      });
      return { ...base, clothing: pick(row, 'c_'), distribution: pick(row, 'd_') };
    })
  );
});

router.post('/requests', requireRole('RECIPIENT'), async (req, res) => {
  const body = req.body || {};
  const clothId = str(body.cloth_id);

  const created = await db.withTransaction(async (conn) => {
    const [[item]] = await conn.query('SELECT * FROM clothing WHERE cloth_id = ? FOR UPDATE', [clothId]);
    if (!item) throw notFound('Clothing item not found.');
    if (item.approval_status !== 'APPROVED' || item.availability_status !== 'AVAILABLE') {
      throw conflict('This garment is no longer available for requests.');
    }
    const [dupes] = await conn.query(
      `SELECT request_id FROM requests
       WHERE recipient_user_id = ? AND cloth_id = ? AND status IN ('PENDING', 'APPROVED')`,
      [req.user.user_id, clothId]
    );
    if (dupes.length) throw conflict('You already have an active request for this garment.');

    const row = {
      request_id: await db.nextId(conn, 'requests', 'request_id', 'REQ-'),
      recipient_user_id: req.user.user_id,
      cloth_id: clothId,
      request_date: new Date(),
      status: 'PENDING',
      message: str(body.message).slice(0, 1000),
      distribution_preference: body.distribution_preference === 'DELIVERY' ? 'DELIVERY' : 'PICKUP',
      reviewed_by_admin_id: null,
      reviewed_at: null,
      review_remarks: ''
    };
    await conn.query(
      `INSERT INTO requests (request_id, recipient_user_id, cloth_id, request_date, status, message,
         distribution_preference, review_remarks)
       VALUES (?, ?, ?, ?, 'PENDING', ?, ?, '')`,
      [row.request_id, row.recipient_user_id, row.cloth_id, row.request_date, row.message,
        row.distribution_preference]
    );
    return row;
  });
  res.status(201).json(created);
});

router.patch('/requests/:id/cancel', requireRole('RECIPIENT'), async (req, res) => {
  const updated = await db.withTransaction(async (conn) => {
    const [[row]] = await conn.query(
      'SELECT * FROM requests WHERE request_id = ? AND recipient_user_id = ? FOR UPDATE',
      [req.params.id, req.user.user_id]
    );
    if (!row) throw notFound('Request not found.');
    if (row.status !== 'PENDING') throw conflict('Only pending requests can be cancelled directly.');
    row.status = 'CANCELLED';
    row.review_remarks = 'Cancelled by recipient before review.';
    await conn.query('UPDATE requests SET status = ?, review_remarks = ? WHERE request_id = ?', [
      row.status, row.review_remarks, row.request_id
    ]);
    return row;
  });
  res.json(updated);
});

router.patch('/requests/:id/review', requireRole('ADMIN'), async (req, res) => {
  const decision = req.body && req.body.decision;
  const remarks = str(req.body && req.body.remarks);
  if (!['APPROVED', 'REJECTED'].includes(decision)) throw badRequest('Decision must be APPROVED or REJECTED.');

  const updated = await db.withTransaction(async (conn) => {
    const [[row]] = await conn.query('SELECT * FROM requests WHERE request_id = ? FOR UPDATE', [req.params.id]);
    if (!row) throw notFound('Request not found.');
    if (row.status !== 'PENDING') throw conflict('This request has already been reviewed.');

    if (decision === 'APPROVED') {
      // Lock the garment so two requests for it can't both be approved.
      const [[item]] = await conn.query('SELECT * FROM clothing WHERE cloth_id = ? FOR UPDATE', [row.cloth_id]);
      if (!item || item.approval_status !== 'APPROVED' || item.availability_status !== 'AVAILABLE') {
        throw conflict('Cannot approve: this garment is already reserved or distributed.');
      }
      row.status = 'APPROVED';
      await conn.query("UPDATE clothing SET availability_status = 'RESERVED' WHERE cloth_id = ?", [row.cloth_id]);
    } else {
      if (!remarks) throw badRequest('Please add remarks explaining why the request is rejected.');
      row.status = 'REJECTED';
    }

    row.reviewed_by_admin_id = await db.getAdminIdForUser(conn, req.user.user_id);
    row.reviewed_at = new Date();
    row.review_remarks = remarks || 'Approved — ready for distribution scheduling.';
    await conn.query(
      `UPDATE requests SET status = ?, reviewed_by_admin_id = ?, reviewed_at = ?, review_remarks = ?
       WHERE request_id = ?`,
      [row.status, row.reviewed_by_admin_id, row.reviewed_at, row.review_remarks, row.request_id]
    );
    return row;
  });
  res.json(updated);
});

module.exports = router;
