const express = require('express');
const db = require('../db');

const router = express.Router();

const TABLES = ['users', 'admins', 'clothing', 'requests', 'distributions'];
const ORDER = { users: 'user_id', admins: 'admin_id', clothing: 'cloth_id', requests: 'request_id', distributions: 'dist_id' };
const MAX_ROWS = 50;

const short = (v, n) => (typeof v === 'string' && v.length > n ? `${v.slice(0, n)}…` : v);

/* Personal data is masked before it leaves the server: this page is public. */
function mask(table, row) {
  const r = { ...row };
  if (table === 'users') {
    const [local = '', domain = ''] = String(r.email || '').split('@');
    r.name = `${String(r.name || '').charAt(0)}•••`;
    r.email = `${local.charAt(0)}•••@${domain}`;
    r.password_hash = `${String(r.password_hash || '').slice(0, 7)}…`;
    r.phone = '•••';
    r.address = '•••';
  }
  if (table === 'clothing') {
    r.description = short(r.description, 40);
    r.image_url = short(r.image_url, 40);
  }
  if (table === 'requests') {
    r.message = short(r.message, 40);
    r.review_remarks = short(r.review_remarks, 40);
  }
  if (table === 'distributions') r.remarks = short(r.remarks, 40);
  return r;
}

/* Read-only view of the real tables: structure, constraints and (masked) rows. */
router.get('/database/overview', async (req, res) => {
  const columns = await db.query(
    `SELECT table_name, column_name, data_type, character_maximum_length AS max_len, is_nullable, column_default
       FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = ANY(?)
      ORDER BY table_name, ordinal_position`,
    [TABLES]
  );
  const constraints = await db.query(
    `SELECT conrelid::regclass::text AS table_name, contype AS type, pg_get_constraintdef(oid) AS definition
       FROM pg_constraint
      WHERE connamespace = 'public'::regnamespace AND conrelid::regclass::text = ANY(?)
      ORDER BY conrelid::regclass::text, contype`,
    [TABLES]
  );

  const tables = [];
  for (const name of TABLES) {
    const [{ n }] = await db.query(`SELECT count(*) AS n FROM ${name}`);
    const rows = await db.query(`SELECT * FROM ${name} ORDER BY ${ORDER[name]} LIMIT ${MAX_ROWS}`);
    tables.push({
      name,
      row_count: Number(n),
      columns: columns.filter((c) => c.table_name === name).map(({ table_name, ...c }) => c),
      constraints: constraints.filter((c) => c.table_name === name).map(({ table_name, ...c }) => c),
      rows: rows.map((r) => mask(name, r))
    });
  }
  res.json({ engine: 'PostgreSQL', host: 'Neon', max_rows: MAX_ROWS, tables });
});

module.exports = router;
