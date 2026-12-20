# Revogue backend (Node.js + Express + PostgreSQL)

The REST API behind `js/api-client.js`. Live at https://revogue.vercel.app, where it runs as a
Vercel serverless function (`api/index.js`) on a Neon PostgreSQL database. Garment photos go to
Vercel Blob.

## Run it locally

Needs Node.js 20+. The database is hosted on Neon, so there is nothing else to install.

```bash
npm install                        # from the project folder
cp server/.env.example server/.env # then set DATABASE_URL and JWT_SECRET
npm run db:setup                   # creates the tables + demo data, only if the database is empty
npm start                          # http://localhost:3000
```

`DATABASE_URL` is in Vercel: project **revogue** → **Storage** → **revogue-db** → `.env.local` tab.
Your laptop and the live site share that database, so local changes show up online too.
`npm run db:reset` wipes everything and restores the demo data.

**Using VS Code Live Server?** Keep the server running, open the project with Live Server,
and go to `/backendsetup/`. That page checks the server and database and turns on live mode
for the app on Live Server's port. Opening `http://localhost:3000` instead works without that step.

Demo logins (password `demo123`): `admin@revogue.demo`, `arush@revogue.demo` (donor),
`maya@revogue.demo` (recipient).

## How the app picks a mode

- Deployed (any non-local address): always live, API on the same domain.
- Served by `npm start`: always live.
- Live Server on localhost: demo data in the browser, unless `/backendsetup/` turned live mode on.

## Layout

| Path | What it does |
| --- | --- |
| `../api/index.js` | Vercel entry point: hands every `/api/*` request to the Express app |
| `sql/schema.sql` | Tables: users, admins, clothing, requests, distributions |
| `scripts/setup-db.js` | `db:setup` (safe, only on an empty database) and `db:reset` |
| `src/app.js` | Express app: CORS for local ports, `/api` routes, static frontend |
| `src/db.js` | `pg` connection pool and transaction helper |
| `src/auth.js` | JWT in an HTTP-only cookie, `requireRole()` guard |
| `src/routes/*.js` | The 16 endpoints, same rules and messages as `js/storage-service.js` |
| `src/seed.js` | Loads `js/seed-data.js`, hashes passwords with bcrypt |
| `src/images.js` | Garment photos: Vercel Blob when deployed, `uploads/garments/` locally |

## Endpoints

| Method | Path | Who |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Public |
| PATCH | `/api/auth/profile` | Logged in |
| GET | `/api/clothing`, `/api/stats/public` | Public |
| GET | `/api/donor/clothing` | Donor |
| POST | `/api/clothing` | Donor |
| PATCH | `/api/clothing/:id/review` | Admin |
| GET | `/api/recipient/requests` | Recipient |
| POST | `/api/requests` | Recipient |
| PATCH | `/api/requests/:id/cancel` | Recipient |
| PATCH | `/api/requests/:id/review` | Admin |
| POST | `/api/distributions` | Admin |
| PATCH | `/api/distributions/:id/status` | Admin |
| GET | `/api/admin/overview` | Admin |
| POST | `/api/admin/reset` | Admin (dashboard Reset button; off with `ALLOW_DEMO_RESET=false`) |
| GET | `/api/health` | Public (server and database status, used by `/backendsetup/`) |

Status changes that touch several tables (approving a request, completing a distribution)
run in one PostgreSQL transaction with row locks (`SELECT ... FOR UPDATE`), so two admins
can't double-book a garment.

Errors come back as `{ "message": "..." }` with a 4xx/5xx status, which the frontend shows as a toast.

## Vercel settings

| Variable | Set by |
| --- | --- |
| `DATABASE_URL` (and other `POSTGRES_*`/`PG*` values) | the Neon integration (revogue-db) |
| `BLOB_READ_WRITE_TOKEN` | the Blob store (revogue-photos) |
| `JWT_SECRET` | added by hand; the API refuses to start without it |
| `ALLOW_DEMO_RESET` | `true`, so the demo admin can restore the seed data |
