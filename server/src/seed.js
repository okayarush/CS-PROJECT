const fs = require('fs');
const path = require('path');
const vm = require('vm');
const bcrypt = require('bcryptjs');
const config = require('./config');

/* Reuse the frontend's js/seed-data.js so demo mode and the database start identical. */
function loadSeedState() {
  const file = path.join(config.paths.frontendRoot, 'js', 'seed-data.js');
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
  return sandbox.window.Revogue.SeedData.createSeedState();
}

const toDate = (v) => (v ? new Date(v) : null);

async function insertRows(conn, table, rows, columns) {
  if (!rows.length) return;
  const cols = columns.map((c) => `"${c}"`).join(', ');
  const tuple = `(${columns.map(() => '?').join(', ')})`;
  const placeholders = rows.map(() => tuple).join(', ');
  const values = rows.flatMap((row) => columns.map((c) => (row[c] === undefined ? null : row[c])));
  await conn.query(`INSERT INTO ${table} (${cols}) VALUES ${placeholders}`, values);
}

/* Clears all tables and loads the seed data. Expects the schema to exist already. */
async function seedDatabase(conn) {
  const state = loadSeedState();

  const users = await Promise.all(
    state.users.map(async (u) => ({
      ...u,
      // Seed passwords are plain text in seed-data.js ('demo123'); hash them before storing.
      password_hash: await bcrypt.hash(u.password_hash, 10),
      created_at: toDate(u.created_at)
    }))
  );

  // Children first, so every foreign key stays satisfied.
  for (const t of ['distributions', 'requests', 'clothing', 'admins', 'users']) {
    await conn.query(`DELETE FROM ${t}`);
  }

  await insertRows(conn, 'users', users, [
    'user_id', 'name', 'email', 'password_hash', 'phone', 'address', 'role', 'recipient_type', 'created_at'
  ]);
  await insertRows(
    conn,
    'admins',
    state.admins.map((a) => ({ ...a, created_at: toDate(a.created_at) })),
    ['admin_id', 'user_id', 'created_at']
  );
  await insertRows(
    conn,
    'clothing',
    state.clothing.map((c) => ({ ...c, reviewed_at: toDate(c.reviewed_at), created_at: toDate(c.created_at) })),
    [
      'cloth_id', 'donor_user_id', 'title', 'category', 'size', 'fit', 'condition', 'description', 'image_url',
      'approval_status', 'availability_status', 'reviewed_by_admin_id', 'reviewed_at', 'review_remarks', 'created_at'
    ]
  );
  await insertRows(
    conn,
    'requests',
    state.requests.map((r) => ({ ...r, request_date: toDate(r.request_date), reviewed_at: toDate(r.reviewed_at) })),
    [
      'request_id', 'recipient_user_id', 'cloth_id', 'request_date', 'status', 'message',
      'distribution_preference', 'reviewed_by_admin_id', 'reviewed_at', 'review_remarks'
    ]
  );
  await insertRows(
    conn,
    'distributions',
    state.distributions.map((d) => ({ ...d, created_at: toDate(d.created_at), completed_at: toDate(d.completed_at) })),
    [
      'dist_id', 'request_id', 'handled_by_admin_id', 'distribution_date', 'quantity', 'delivery_mode',
      'status', 'remarks', 'created_at', 'completed_at'
    ]
  );

  return {
    users: users.length,
    clothing: state.clothing.length,
    requests: state.requests.length,
    distributions: state.distributions.length
  };
}

module.exports = { seedDatabase, loadSeedState };
