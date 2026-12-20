/*
 * npm run db:setup  -> creates the tables and demo data, but only if the database is empty.
 * npm run db:reset  -> drops every table and starts again from the demo data.
 * The live site and local development share one database, so setup never wipes data by accident.
 */
const fs = require('fs');
const path = require('path');
const config = require('../src/config');
const db = require('../src/db');
const { seedDatabase } = require('../src/seed');

const reset = process.argv.includes('--reset');

async function main() {
  if (!config.db.url) {
    throw Object.assign(new Error('DATABASE_URL is not set in server/.env.'), { code: 'NO_DATABASE_URL' });
  }

  if (!reset) {
    const [exists] = await db.query("SELECT to_regclass('public.users') IS NOT NULL AS present");
    if (exists.present) {
      const [{ n }] = await db.query('SELECT COUNT(*) AS n FROM users');
      if (n > 0) {
        console.log(`The database is already set up (${n} accounts). Nothing changed.`);
        console.log('To wipe it and restore the demo data, run: npm run db:reset');
        return;
      }
    }
  }

  const schema = fs.readFileSync(path.join(__dirname, '..', 'sql', 'schema.sql'), 'utf8');
  const counts = await db.withTransaction(async (conn) => {
    await conn.query(schema);
    return seedDatabase(conn);
  });
  console.log(`Database is ready${reset ? ' (reset)' : ''}:`, counts);
}

main()
  .catch((err) => {
    console.error('Database setup failed:', err.message);
    if (err.code === 'NO_DATABASE_URL') console.error('Copy DATABASE_URL from Vercel (Storage -> revogue-db) into server/.env.');
    if (err.code === '28P01') console.error('The password in DATABASE_URL was refused. Copy the URL again from Vercel.');
    if (err.code === 'ENOTFOUND' || err.code === 'ECONNREFUSED') console.error('Cannot reach the database. Check DATABASE_URL and your internet connection.');
    process.exitCode = 1;
  })
  .finally(() => db.pool.end());
