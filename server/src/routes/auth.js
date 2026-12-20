const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { issueSession, clearSession, requireRole, toSessionUser } = require('../auth');
const { badRequest, unauthorized, notFound, conflict } = require('../errors');

const router = express.Router();
const RECIPIENT_TYPES = ['INDIVIDUAL', 'ORGANIZATION'];
const str = (v) => String(v == null ? '' : v).trim();

router.post('/auth/register', async (req, res) => {
  const body = req.body || {};
  const email = str(body.email).toLowerCase();
  const name = str(body.name);
  const phone = str(body.phone);
  const address = str(body.address);
  if (!name || !email || !body.password || !phone || !address) {
    throw badRequest('Please fill in all required registration fields.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Please enter a valid email address.');
  if (String(body.password).length < 6) throw badRequest('Password must be at least 6 characters.');

  const role = body.role === 'RECIPIENT' ? 'RECIPIENT' : 'DONOR'; // ADMIN can never self-register
  const recipientType =
    role === 'RECIPIENT' ? (RECIPIENT_TYPES.includes(body.recipient_type) ? body.recipient_type : 'INDIVIDUAL') : null;
  const passwordHash = await bcrypt.hash(String(body.password), 10);

  const user = await db.withTransaction(async (conn) => {
    const [existing] = await conn.query('SELECT user_id FROM users WHERE email = ? FOR UPDATE', [email]);
    if (existing.length) throw conflict('An account with this email already exists.');
    const newUser = {
      user_id: await db.nextId(conn, 'users', 'user_id', 'U'),
      name, email, phone, address, role,
      recipient_type: recipientType
    };
    await conn.query(
      `INSERT INTO users (user_id, name, email, password_hash, phone, address, role, recipient_type)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [newUser.user_id, name, email, passwordHash, phone, address, role, recipientType]
    );
    return newUser;
  });

  issueSession(res, user);
  res.status(201).json(toSessionUser(user));
});

router.post('/auth/login', async (req, res) => {
  const email = str(req.body && req.body.email).toLowerCase();
  const password = String((req.body && req.body.password) || '');
  const [user] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw unauthorized('Invalid email or password.');
  }
  issueSession(res, user);
  res.json(toSessionUser(user));
});

router.post('/auth/logout', (req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

router.patch('/auth/profile', requireRole(), async (req, res) => {
  const body = req.body || {};
  const [user] = await db.query('SELECT * FROM users WHERE user_id = ?', [req.user.user_id]);
  if (!user) throw notFound('Account not found.');

  if (str(body.name)) user.name = str(body.name);
  if (str(body.phone)) user.phone = str(body.phone);
  if (str(body.address)) user.address = str(body.address);
  if (user.role === 'RECIPIENT' && RECIPIENT_TYPES.includes(body.recipient_type)) {
    user.recipient_type = body.recipient_type;
  }

  await db.query('UPDATE users SET name = ?, phone = ?, address = ?, recipient_type = ? WHERE user_id = ?', [
    user.name, user.phone, user.address, user.recipient_type, user.user_id
  ]);
  res.json(toSessionUser(user));
});

module.exports = router;
