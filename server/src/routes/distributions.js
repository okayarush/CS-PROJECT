const express = require('express');
const db = require('../db');
const { requireRole } = require('../auth');
const { badRequest, notFound, conflict } = require('../errors');

const router = express.Router();
const str = (v) => String(v == null ? '' : v).trim();
const STATUSES = ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'CANCELLED'];
const TERMINAL = ['COMPLETED', 'FAILED', 'CANCELLED'];

router.post('/distributions', requireRole('ADMIN'), async (req, res) => {
  const body = req.body || {};
  const date = str(body.distribution_date);

  const created = await db.withTransaction(async (conn) => {
    const [[request]] = await conn.query('SELECT * FROM requests WHERE request_id = ? FOR UPDATE', [
      str(body.request_id)
    ]);
    if (!request) throw notFound('Approved request not found.');
    if (request.status !== 'APPROVED') {
      throw conflict('Only approved requests can be scheduled for distribution.');
    }
    const [existing] = await conn.query('SELECT dist_id FROM distributions WHERE request_id = ?', [
      request.request_id
    ]);
    if (existing.length) throw conflict('A distribution record already exists for this request.');
    if (!date) throw badRequest('Please select a distribution date.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
      throw badRequest('Distribution date must be a valid date (YYYY-MM-DD).');
    }

    const row = {
      dist_id: await db.nextId(conn, 'distributions', 'dist_id', 'DST-'),
      request_id: request.request_id,
      handled_by_admin_id: await db.getAdminIdForUser(conn, req.user.user_id),
      distribution_date: date,
      quantity: 1,
      delivery_mode: body.delivery_mode === 'DELIVERY' ? 'DELIVERY' : 'PICKUP',
      status: 'SCHEDULED',
      remarks: str(body.remarks) || 'Distribution scheduled.',
      created_at: new Date(),
      completed_at: null
    };
    await conn.query(
      `INSERT INTO distributions (dist_id, request_id, handled_by_admin_id, distribution_date, quantity,
         delivery_mode, status, remarks, created_at)
       VALUES (?, ?, ?, ?, 1, ?, 'SCHEDULED', ?, ?)`,
      [row.dist_id, row.request_id, row.handled_by_admin_id, row.distribution_date, row.delivery_mode,
        row.remarks, row.created_at]
    );
    return row;
  });
  res.status(201).json(created);
});

/* One transaction keeps distribution, request and garment statuses in step. */
router.patch('/distributions/:id/status', requireRole('ADMIN'), async (req, res) => {
  const newStatus = req.body && req.body.status;
  const remarks = str(req.body && req.body.remarks);
  if (!STATUSES.includes(newStatus)) throw badRequest(`Status must be one of: ${STATUSES.join(', ')}.`);

  const updated = await db.withTransaction(async (conn) => {
    const [[dist]] = await conn.query('SELECT * FROM distributions WHERE dist_id = ? FOR UPDATE', [req.params.id]);
    if (!dist) throw notFound('Distribution record not found.');
    if (TERMINAL.includes(dist.status)) throw conflict('This distribution is already in a final state.');

    const [[request]] = await conn.query('SELECT * FROM requests WHERE request_id = ? FOR UPDATE', [
      dist.request_id
    ]);
    const [[item]] = request
      ? await conn.query('SELECT * FROM clothing WHERE cloth_id = ? FOR UPDATE', [request.cloth_id])
      : [[null]];

    dist.status = newStatus;
    if (remarks) dist.remarks = remarks;

    if (newStatus === 'COMPLETED') {
      dist.completed_at = new Date();
      if (request) await conn.query("UPDATE requests SET status = 'FULFILLED' WHERE request_id = ?", [request.request_id]);
      if (item) await conn.query("UPDATE clothing SET availability_status = 'DISTRIBUTED' WHERE cloth_id = ?", [item.cloth_id]);
    } else if (newStatus === 'FAILED' || newStatus === 'CANCELLED') {
      if (request) await conn.query("UPDATE requests SET status = 'CANCELLED' WHERE request_id = ?", [request.request_id]);
      if (item && item.availability_status === 'RESERVED') {
        // Put the garment back on the marketplace.
        await conn.query("UPDATE clothing SET availability_status = 'AVAILABLE' WHERE cloth_id = ?", [item.cloth_id]);
      }
    }

    await conn.query('UPDATE distributions SET status = ?, remarks = ?, completed_at = ? WHERE dist_id = ?', [
      dist.status, dist.remarks, dist.completed_at, dist.dist_id
    ]);
    return dist;
  });
  res.json(updated);
});

module.exports = router;
