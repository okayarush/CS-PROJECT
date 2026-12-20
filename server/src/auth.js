const jwt = require('jsonwebtoken');
const config = require('./config');
const { unauthorized, forbidden } = require('./errors');

const COOKIE_NAME = 'revogue_token';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function issueSession(res, user) {
  const token = jwt.sign({ sub: user.user_id, role: user.role }, config.jwtSecret, { expiresIn: '7d' });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction,
    maxAge: MAX_AGE_MS
  });
}

function clearSession(res) {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: 'lax', secure: config.isProduction });
}

/* Attaches req.user = { user_id, role } when a valid token is present. Never rejects. */
function readSession(req, res, next) {
  const token = req.cookies[COOKIE_NAME];
  if (token) {
    try {
      const payload = jwt.verify(token, config.jwtSecret);
      req.user = { user_id: payload.sub, role: payload.role };
    } catch (e) {
      req.user = null;
    }
  }
  next();
}

/* requireRole() = any logged-in user; requireRole('ADMIN') = admins only. */
function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) return next(unauthorized('Please log in to continue.'));
    if (role && req.user.role !== role) {
      return next(forbidden(`This action is restricted to ${role.toLowerCase()} accounts.`));
    }
    next();
  };
}

/* The user fields the frontend keeps as its session (never the password hash). */
function toSessionUser(u) {
  return {
    user_id: u.user_id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    address: u.address,
    role: u.role,
    recipient_type: u.recipient_type || null
  };
}

module.exports = { issueSession, clearSession, readSession, requireRole, toSessionUser };
