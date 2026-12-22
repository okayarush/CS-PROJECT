const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const config = require('./config');
const { readSession } = require('./auth');
const { notFound, errorHandler } = require('./errors');
const { query } = require('./db');

const app = express();
app.disable('x-powered-by');

/* ---------- REST API ---------- */
const api = express.Router();

/* CORS: lets the frontend run on another local port (e.g. Live Server on :5500) and still
   send the login cookie. Local origins (outside production) and CORS_ORIGINS are allowed. */
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):\d+$/;
api.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowLocal = !config.isProduction && LOCAL_ORIGIN.test(origin || '');
  if (origin && (allowLocal || config.corsOrigins.includes(origin))) {
    res.set({
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '600'
    });
  }
  res.vary('Origin');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});

api.use(express.json({ limit: '8mb' })); // garment photos arrive as base64 (5 MB image ≈ 6.7 MB)
api.use(cookieParser());
api.use(readSession);

/* Used by /backendsetup to show whether the server and database are ready. */
api.get('/health', async (req, res) => {
  const db = { engine: 'postgres', connected: false, seeded: false, users: 0, error: null };
  // Only an error name, never the message: enough for the setup page to suggest a fix.
  const NAMES = { '28P01': 'AUTH_FAILED', '3D000': 'NO_DATABASE', '42P01': 'NO_TABLES' };
  if (!config.db.url) {
    db.error = 'NO_DATABASE_URL';
  } else {
    try {
      const [row] = await query('SELECT COUNT(*) AS n FROM users');
      db.connected = true;
      db.users = Number(row.n);
      db.seeded = db.users > 0;
    } catch (err) {
      db.error = NAMES[err.code] || err.code || 'UNKNOWN';
      db.connected = err.code === '42P01'; // reached Postgres, tables just missing
    }
  }
  res.set('Cache-Control', 'no-store').json({ ok: true, service: 'revogue-api', db });
});
api.use(require('./routes/auth'));
api.use(require('./routes/clothing'));
api.use(require('./routes/requests'));
api.use(require('./routes/distributions'));
api.use(require('./routes/admin'));
api.use(require('./routes/database'));
api.use((req, res, next) => next(notFound(`No API route for ${req.method} ${req.originalUrl}`)));
api.use(errorHandler);

app.use('/api', api);

/* ---------- Uploaded garment photos ---------- */
app.use('/uploads', express.static(config.paths.uploads, { fallthrough: false, index: false }));

/* ---------- Frontend ---------- */
// Tells config.js it is running against this server, so it switches to live mode.
app.get('/js/backend-flag.js', (req, res) => {
  res.type('application/javascript').set('Cache-Control', 'no-store').send('window.REVOGUE_BACKEND = true;\n');
});

// Never serve the server's own files (including .env) as static content.
app.use('/server', (req, res) => res.status(404).end());
app.use(express.static(config.paths.frontendRoot, { dotfiles: 'deny' }));
app.get('/github', (req, res) => res.redirect('https://github.com/okayarush/CS-PROJECT'));

app.use((req, res) => res.status(404).sendFile(path.join(config.paths.frontendRoot, 'index.html')));

module.exports = app;
