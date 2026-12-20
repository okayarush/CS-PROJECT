const { Pool, types } = require('pg');
const config = require('./config');

// DATE columns stay 'YYYY-MM-DD' strings, like the frontend expects.
types.setTypeParser(1082, (value) => value);
// COUNT(*) comes back as BIGINT; our counts are small, so return plain numbers.
types.setTypeParser(20, (value) => Number(value));

// Neon URLs say sslmode=require, which pg already enforces as full certificate checks.
// Say verify-full outright: same behaviour, and it stays strict in future pg versions.
const connectionString = config.db.url
  ? config.db.url.replace(/sslmode=(require|prefer|verify-ca)\b/, 'sslmode=verify-full')
  : undefined;

const pool = new Pool({
  connectionString,
  max: config.dbPoolSize,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 8000
});
pool.on('error', (err) => console.error('[revogue] idle database client error:', err.message));

/* Route SQL uses "?" placeholders; Postgres wants $1, $2, ... */
function toPg(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

async function query(sql, params) {
  const result = await pool.query(toPg(sql), params);
  return result.rows;
}

/* A transaction-bound connection whose query() returns [rows], so route code reads the same
   for single queries and transactions. */
function wrapClient(client) {
  return {
    async query(sql, params) {
      const result = await client.query(toPg(sql), params);
      return [result.rows];
    }
  };
}

/* Runs fn(conn) inside a transaction; commits on success, rolls back on any error. */
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(wrapClient(client));
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/* Same scheme as the demo engine: highest numeric part (min 100) + 1, keeping the prefix. */
async function nextId(conn, table, column, prefix) {
  const [rows] = await conn.query(`SELECT ${column} AS id FROM ${table}`);
  let maxNum = 100;
  rows.forEach(({ id }) => {
    const num = parseInt(String(id).replace(/\D/g, ''), 10);
    if (!Number.isNaN(num) && num >= maxNum) maxNum = num;
  });
  return `${prefix}${maxNum + 1}`;
}

async function getAdminIdForUser(conn, userId) {
  const [rows] = await conn.query('SELECT admin_id FROM admins WHERE user_id = ?', [userId]);
  return rows.length ? rows[0].admin_id : 'ADM-01';
}

module.exports = { pool, query, withTransaction, nextId, getAdminIdForUser };
