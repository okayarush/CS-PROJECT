const path = require('path');
const crypto = require('crypto');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const isDeployed = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  // A random secret differs between serverless instances, so logins would break at random.
  if (isDeployed) throw new Error('JWT_SECRET must be set in the deployment environment variables.');
  jwtSecret = crypto.randomBytes(48).toString('hex');
  console.warn('[revogue] JWT_SECRET is not set: using a random one, so logins reset when the server restarts.');
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  db: {
    // PostgreSQL connection string. On Vercel the Neon integration sets DATABASE_URL
    // (it already includes sslmode=require). Locally, put the same value in server/.env.
    url: process.env.DATABASE_URL || process.env.POSTGRES_URL || null
  },
  dbPoolSize: Number(process.env.DB_POOL_SIZE) || 5,
  // Vercel Blob stores garment photos when deployed (serverless functions can't keep files).
  blobToken: process.env.BLOB_READ_WRITE_TOKEN || null,
  isVercel: Boolean(process.env.VERCEL),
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
