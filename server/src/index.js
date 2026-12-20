const app = require('./app');
const config = require('./config');
const { pool } = require('./db');

async function start() {
  try {
    await pool.query('SELECT 1 FROM users LIMIT 1');
  } catch (err) {
    // Keep running so /backendsetup can show what is missing; API calls will fail until fixed.
    console.warn(`[revogue] MySQL database "${config.db.database}" is not ready: ${err.message}`);
    console.warn('[revogue] Start MySQL, check server/.env, then run: npm run db:setup');
  }

  const server = app.listen(config.port, () => {
    console.log(`[revogue] API ready on http://localhost:${config.port}/api`);
    console.log(`[revogue] Setup checks: open /backendsetup/ from Live Server, or http://localhost:${config.port}/backendsetup/`);
  });

  const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
