const path = require('path');
const crypto = require('crypto');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  jwtSecret = crypto.randomBytes(48).toString('hex');
  console.warn('[revogue] JWT_SECRET is not set: using a random one, so logins reset when the server restarts.');
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'revogue'
  },
  jwtSecret,
  // Extra browser origins allowed to call the API (comma-separated). Outside production any
  // http://localhost:<port> and http://127.0.0.1:<port> is allowed, so VS Code Live Server just works.
  corsOrigins: String(process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  allowDemoReset: String(process.env.ALLOW_DEMO_RESET || 'true').toLowerCase() === 'true',
  isProduction: process.env.NODE_ENV === 'production',
  paths: {
    frontendRoot: path.join(__dirname, '..', '..'),
    serverRoot: path.join(__dirname, '..'),
    uploads: path.join(__dirname, '..', 'uploads')
  }
};
