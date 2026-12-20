const mysql = require('mysql2/promise');
const config = require('./config');

const pool = mysql.createPool({
  ...config.db,
  connectionLimit: 10,
  timezone: 'Z', // store and read DATETIME as UTC
  dateStrings: ['DATE'] // distribution_date stays 'YYYY-MM-DD' like the frontend expects
});

async function query(sql, params) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

/* Runs fn(conn) inside a transaction; commits on success, rolls back on any error. */
async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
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
