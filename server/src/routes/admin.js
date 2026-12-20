const express = require('express');
const db = require('../db');
const config = require('../config');
const { requireRole } = require('../auth');
const { forbidden } = require('../errors');
const { seedDatabase } = require('../seed');

const router = express.Router();
const byId = (rows, key) => new Map(rows.map((r) => [r[key], r]));

/* Everything the admin dashboard shows, in the same shape as demo mode. */
router.get('/admin/overview', requireRole('ADMIN'), async (req, res) => {
  const [users, clothing, requests, distributions] = await Promise.all([
    db.query('SELECT user_id, name, email, phone, address, role, recipient_type, created_at FROM users'),
    db.query('SELECT * FROM clothing ORDER BY created_at DESC'),
    db.query('SELECT * FROM requests ORDER BY request_date DESC'),
    db.query('SELECT * FROM distributions ORDER BY created_at DESC')
  ]);

  const usersById = byId(users, 'user_id');
  const clothingById = byId(clothing, 'cloth_id');
  const requestsById = byId(requests, 'request_id');
  const distByRequest = byId(distributions, 'request_id');

  res.json({
    listings: clothing.map((c) => {
      const donor = usersById.get(c.donor_user_id);
      return { ...c, donor_name: donor ? donor.name : 'Unknown Donor', donor_code: c.donor_user_id };
    }),
    requests: requests.map((r) => {
      const recipient = usersById.get(r.recipient_user_id);
      return {
        ...r,
        recipient_name: recipient ? recipient.name : 'Unknown Recipient',
        recipient_type: recipient ? recipient.recipient_type : 'INDIVIDUAL',
        clothing: clothingById.get(r.cloth_id) || null,
        distribution: distByRequest.get(r.request_id) || null
      };
    }),
    distributions: distributions.map((d) => {
      const request = requestsById.get(d.request_id);
      const recipient = request ? usersById.get(request.recipient_user_id) : null;
      return {
        ...d,
        request: request || null,
        clothing: request ? clothingById.get(request.cloth_id) || null : null,
        recipient_name: recipient ? recipient.name : 'Unknown Recipient',
        recipient_address: recipient ? recipient.address : ''
      };
    }),
    users: users.map((u) => ({
      user_id: u.user_id,
      name: u.name,
      email: u.email,
      role: u.role,
      recipient_type: u.recipient_type,
      created_at: u.created_at,
      listingsCount: clothing.filter((c) => c.donor_user_id === u.user_id).length,
      requestsCount: requests.filter((r) => r.recipient_user_id === u.user_id).length
    }))
  });
});

/* Dashboard "Reset" button: restores the seed data. Disable with ALLOW_DEMO_RESET=false. */
router.post('/admin/reset', requireRole('ADMIN'), async (req, res) => {
  if (!config.allowDemoReset) throw forbidden('Demo reset is disabled on this server.');
  const counts = await db.withTransaction((conn) => seedDatabase(conn));
  res.json({ ok: true, counts });
});

module.exports = router;
