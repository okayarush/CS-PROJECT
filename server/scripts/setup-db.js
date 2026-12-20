/*
 * Creates the database (if needed), recreates all tables from sql/schema.sql,
 * and loads the demo seed data. Safe to re-run: it starts from scratch each time.
 *   npm run db:setup
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../src/config');
const { seedDatabase } = require('../src/seed');

async function main() {
  const { database, ...serverOpts } = config.db;
  if (!/^\w+$/.test(database)) throw new Error(`DB_NAME "${database}" may only contain letters, digits and _.`);

  const conn = await mysql.createConnection({ ...serverOpts, multipleStatements: true, timezone: 'Z' });
  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${database}\``);
    await conn.query(fs.readFileSync(path.join(__dirname, '..', 'sql', 'schema.sql'), 'utf8'));
    const counts = await seedDatabase(conn);
    console.log(`Database "${database}" is ready:`, counts);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Database setup failed:', err.message);
  if (err.code === 'ECONNREFUSED') console.error('Is MySQL running, and do DB_HOST/DB_PORT in server/.env match it?');
  if (err.code === 'ER_ACCESS_DENIED_ERROR') console.error('Check DB_USER and DB_PASSWORD in server/.env.');
  process.exit(1);
});
