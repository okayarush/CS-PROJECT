# Revogue backend (Node.js + Express + MySQL)

The REST API behind `js/api-client.js`. The app switches from demo mode (localStorage) to
this backend when the server serves the page, or when `/backendsetup/` has turned live mode on
in your browser. The Vercel deployment is unaffected and stays in demo mode.

## Run it

Needs Node.js 20+ and MySQL 8+.

```bash
cd server
npm install
cp .env.example .env      # then set DB_PASSWORD and JWT_SECRET
npm run db:setup          # creates the "revogue" database, tables, and demo data
npm start                 # http://localhost:3000
```

**Using VS Code Live Server?** Keep the server running, open the project with Live Server,
and go to `/backendsetup/`. That page checks the server and database and turns on live mode
for the app on Live Server's port. Opening `http://localhost:3000` instead works without that step.

Demo logins (password `demo123`): `admin@revogue.demo`, `arush@revogue.demo` (donor),
`maya@revogue.demo` (recipient). Running `npm run db:setup` again resets everything.

## Layout

| Path | What it does |
| --- | --- |
| `sql/schema.sql` | Tables: users, admins, clothing, requests, distributions |
| `src/app.js` | Express app: CORS for local ports, `/api` routes, uploaded photos, static frontend |
| `src/auth.js` | JWT in an HTTP-only cookie, `requireRole()` guard |
| `src/routes/*.js` | The 16 endpoints, same rules and messages as `js/storage-service.js` |
| `src/seed.js` | Loads `js/seed-data.js`, hashes passwords with bcrypt |
| `src/images.js` | Saves uploaded garment photos to `uploads/garments/` |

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
run in one MySQL transaction with row locks, so two admins can't double-book a garment.

Errors come back as `{ "message": "..." }` with a 4xx/5xx status, which the frontend shows as a toast.
