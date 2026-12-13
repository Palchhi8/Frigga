# Uptime Monitor

A full-stack MERN (MongoDB, Express, React, Node.js) website uptime monitoring application with scheduled health checks, automatic incident tracking, and a React dashboard showing uptime percentage, response times, and incident history.

## Features

- **User Authentication**: Register and log in with JWT-based authentication (`bcryptjs` password hashing, 7-day token expiry).
- **Monitor Management**: Add, pause/resume, and delete website monitors (up to 10 monitors per user, configurable check interval from 1 to 60 minutes).
- **SSRF Guard**: Rejects private/local hostnames and IPs (`localhost`, `0.0.0.0`, `127.x`, `10.x`, `192.168.x`, `172.16-31.x`) during URL validation.
- **Scheduled Checks**: Background `node-cron` scheduler runs every minute to check active monitors whose interval has elapsed.
- **Automatic Incident Tracking**: Opens an incident when a check fails (non-2xx/3xx status or network/timeout error) and resolves it automatically when the site recovers.
- **Dashboard & Analytics**: Table-like monitor list showing status dot and label, response time sparklines, 30-segment uptime bar with check tooltips, search, status filter tabs (`All`, `Up`, `Down`, `Paused`), sorting (`Status`, `Name`, `Response time`), 30-second background refresh, modals for adding and deleting monitors, action toasts, and a monitor detail page with 24-hour metrics, Recharts response-time chart (`Last 20` / `Last 50`), and a sticky-header incident table.
- **Data Retention**: MongoDB TTL index automatically expires check records after 30 days.

## Tech Stack

- **Backend**: Node.js (CommonJS), Express 4, Mongoose, JSON Web Token (`jsonwebtoken`), `bcryptjs`, `axios`, `node-cron`, `zod`, `cors`, `dotenv`
- **Testing**: Jest + Supertest
- **Frontend**: React 19 (Vite), `react-router-dom`, `axios`, `recharts`, plain CSS
- **Database**: MongoDB Atlas

## Architecture

### Project Structure

```text
Frigga/
├── .gitignore
├── README.md
├── docs/
│   └── screenshots/
│       └── .gitkeep
├── client/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── api/axios.js            # Axios instance with auth header & 401 redirect
│       ├── components/
│       │   ├── Modal.jsx           # Focus-trapped modal dialog (add/delete)
│       │   ├── MonitorCard.jsx     # Table-like monitor row with sparkline & 30-check bar
│       │   ├── Navbar.jsx
│       │   └── ProtectedRoute.jsx
│       ├── context/AuthContext.jsx # Auth state persisted in localStorage
│       ├── pages/
│       │   ├── Dashboard.jsx
│       │   ├── Login.jsx
│       │   ├── MonitorDetail.jsx
│       │   ├── NotFound.jsx
│       │   └── Register.jsx
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
└── server/
    ├── .env.example
    ├── package.json
    ├── src/
    │   ├── config/db.js
    │   ├── controllers/
    │   │   ├── auth.controller.js
    │   │   └── monitor.controller.js
    │   ├── middleware/
    │   │   ├── auth.js
    │   │   ├── errorHandler.js
    │   │   └── validate.js
    │   ├── models/
    │   │   ├── Check.js
    │   │   ├── Incident.js
    │   │   ├── Monitor.js
    │   │   └── User.js
    │   ├── routes/
    │   │   ├── auth.routes.js
    │   │   └── monitor.routes.js
    │   ├── services/
    │   │   ├── checker.js          # Single monitor HTTP check + incident open/close
    │   │   └── scheduler.js        # Every-minute cron runner for due monitors
    │   ├── utils/urlCheck.js       # Private/local host rejection
    │   ├── validators/
    │   │   ├── auth.schema.js
    │   │   └── monitor.schema.js
    │   ├── app.js                  # Express app (routes + error handling)
    │   ├── seed.js                 # Scoped demo user/monitors/checks/incidents seed
    │   └── server.js               # DNS setup, env validation, DB connect, scheduler, listen
    └── tests/
        ├── auth.test.js
        ├── checker.test.js
        ├── monitor.test.js
        └── setup.js
```

### Data Models

- **User**: `name`, `email` (unique, lowercase), `passwordHash`, timestamps
- **Monitor**: `user` (ref `User`), `name`, `url`, `intervalMinutes` (1–60, default 5), `status` (`up` / `down` / `unknown`), `lastCheckedAt` (default `null`), `isActive`, timestamps
- **Check**: `monitor` (ref `Monitor`), `isUp`, `statusCode`, `responseTimeMs`, `error`, timestamps (compound index on `{ monitor, createdAt }` and 30-day TTL index on `createdAt`)
- **Incident**: `monitor` (ref `Monitor`), `startedAt`, `resolvedAt` (`null` while open), `reason`, timestamps

### API Routes

- `GET /api/health` — Health check (`{ status: "ok" }`)
- `POST /api/auth/register` — Register a new user and return JWT + user profile
- `POST /api/auth/login` — Authenticate user and return JWT + user profile
- `GET /api/monitors` — List monitors owned by the authenticated user
- `POST /api/monitors` — Create a monitor (max 10 per user)
- `PUT /api/monitors/:id` — Update monitor details or pause/resume (`isActive`)
- `DELETE /api/monitors/:id` — Delete monitor and its checks/incidents
- `GET /api/monitors/:id/checks` — Latest 50 checks for the monitor
- `GET /api/monitors/:id/incidents` — Incident history for the monitor
- `GET /api/monitors/:id/stats` — Last 24h `uptimePercentage`, `avgResponseTimeMs`, and `totalIncidents`

### Background Monitoring Flow

1. `server.js` configures DNS (`8.8.8.8`, `1.1.1.1`) for MongoDB Atlas SRV lookup, validates `JWT_SECRET`, opens the Mongoose connection, and starts the HTTP server and scheduler.
2. `services/scheduler.js` runs every minute via `node-cron`, finds active monitors where `lastCheckedAt` is `null` or `lastCheckedAt + intervalMinutes <= now`, and invokes `checkMonitor` via `Promise.allSettled`.
3. `services/checker.js` sends an `axios.get` request (10s timeout), records response time and status (`200–399` is `up`), saves a `Check`, opens an `Incident` if down with no open incident, resolves any open `Incident` on recovery, and updates the monitor's `status` and `lastCheckedAt`.

## Setup

### Prerequisites

- Node.js (v20+ / tested on v24)
- MongoDB Atlas connection string (a separate database URI is recommended for `MONGO_URI_TEST` because tests clear collections after each test)

### 1. Configure Environment Variables

Copy `server/.env.example` to `server/.env` and set these variables:

```env
PORT=
MONGO_URI=
MONGO_URI_TEST=
JWT_SECRET=
```

Optional in `client/.env` (defaults to the local backend if unset):

```env
VITE_API_URL=
```

### 2. Install Dependencies

```powershell
cd server
npm install

cd ..\client
npm install
```

## How to Run

### Start the Backend (port 5000 by default)

```powershell
cd server
npm run dev
```

Or without `nodemon`:

```powershell
cd server
npm start
```

### Start the Frontend (port 5173)

```powershell
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

### Seed Demo Data

Demo account: `demo@example.com` / `demo1234` — populate or reset the demo user (`3` monitors, `300` checks, `2` incidents) with:

```powershell
cd server
npm run seed
```

### Run Backend Tests

Ensure `MONGO_URI_TEST` in `server/.env` points to a dedicated test database (not your main database, because `tests/setup.js` clears all collections after each test):

```powershell
cd server
npm test
```

## Screenshots / Demo

![Dashboard monitor list](docs/screenshots/dashboard.png)
*Dashboard showing the summary strip, filter tabs, sparklines, and 30-segment uptime bars.*

![Monitor detail view](docs/screenshots/monitor-detail.png)
*Monitor detail page with 24-hour stats, Recharts response time chart, and incident history.*

![Add monitor modal](docs/screenshots/add-monitor.png)
*Add monitor modal with inline field validation.*

![Mobile responsive layout](docs/screenshots/mobile.png)
*Responsive single-column monitor layout on mobile width.*

## Known Limitations

- **SSRF protection is string-based only**: Hostnames are checked with `urlCheck.js` string matching; DNS rebinding or hostnames resolving to private IPs are not blocked at socket connect time.
- **JWT stored in `localStorage` with no revocation**: Tokens cannot be revoked server-side before their 7-day expiry and are accessible to JavaScript in the browser.
- **No rate limiting**: Auth and monitor endpoints do not enforce request rate limits.
- **Open CORS**: `cors()` currently allows requests from any origin.
- **Email enumeration on registration**: `POST /api/auth/register` returns `409 Email already exists` when an account already exists.
- **Dashboard polling overhead**: Every 30 seconds, the dashboard fires one extra `GET /api/monitors/:id/checks` request per monitor to display the latest response time.
- **In-process scheduler**: `node-cron` runs inside the API server process, so running multiple API replicas would duplicate checks.
- **Raw error messages**: Client errors (`< 500`) return `err.message` directly in JSON responses (while `>= 500` errors return `"Something went wrong"`).
- **Unhandled process errors exit the server**: `unhandledRejection` and `uncaughtException` handlers in `server.js` log the error and terminate the process (`process.exit(1)`).

## AI Development Experience (Code0 & Follow-up Fixes)

This project was built primarily using the **Code0** VS Code extension (OpenRouter `Auto (free)` model) in small staged prompts, combined with manual debugging and a final audit pass.

### Code0 Development Activities

1. **Staged Backend & Test Generation**
   - *What I asked*: Generate Express models, routes, controllers, middleware, Zod validators, `checker.js`, `scheduler.js`, `seed.js`, and Jest + Supertest suites in small 1–2 file prompts (after larger multi-file prompts hit `"tool call arguments must be valid JSON"` errors).
   - *How it helped*: Scaffolded the Mongoose schemas, JWT auth flow, check/incident logic, and test files quickly in clean CommonJS modules.
   - *What I verified & fixed myself*: Code0 placed `utils/` and `validators/` at the repository root instead of inside `server/src/`, so I moved them and fixed the `require` paths (including a stale `../../../validators` import in `monitor.routes.js`).
   - *Outcome*: Structured backend under `server/src/` with separated routes, controllers, services, validators, and tests.

2. **React Frontend Generation**
   - *What I asked*: Generate the React pages (`Login`, `Register`, `Dashboard`, `MonitorDetail`, `NotFound`), components (`Navbar`, `MonitorCard`, `ProtectedRoute`), `AuthContext`, `axios` wrapper, and plain CSS styling.
   - *How it helped*: Built a clean, readable React UI with Recharts integration and responsive CSS without heavy UI libraries.
   - *What I verified & fixed myself*: The generated `client/` folder was missing `package.json`, Vite config, and `src/main.jsx`. I scaffolded a temporary Vite app (`client-temp`), copied the config/dependencies into `client/`, and wrote `src/main.jsx` myself.
   - *Outcome*: Working Vite + React frontend loading at `http://localhost:5173`.

3. **Environment & MongoDB Atlas Connectivity Debugging**
   - *What I asked*: Troubleshooted missing config and MongoDB Atlas SRV lookup failures (`querySrv ECONNREFUSED`).
   - *How it helped*: Narrowed down DNS SRV resolution issues on Windows and missing environment configuration.
   - *What I verified & fixed myself*: Created `server/.env` and added `dns.setServers(['8.8.8.8', '1.1.1.1'])` in `server.js` (and later in `seed.js` and `tests/setup.js`) so Atlas SRV lookups resolve reliably.
   - *Outcome*: Server and seed script connect cleanly to MongoDB Atlas.

4. **Email Validation Bug Fix**
   - *What I asked*: Tighten registration email validation after observing malformed emails being accepted at `/api/auth/register`.
   - *How it helped*: Updated `server/src/validators/auth.schema.js` with a trimmed, lowercased regex-checked email schema.
   - *What I verified & fixed myself*: Tested malformed emails like `bad@email` and verified `400 Enter a valid email address` is returned once `validate.js` assigns `req.body = result.data`.
   - *Outcome*: Invalid emails are rejected cleanly and normalized values persist to MongoDB.

5. **Read-Only Code Audit**
   - *What I asked*: Run a read-only audit across `server/` and `client/` to identify edge-case bugs, missing `.gitignore`/`.env.example`, and state sync issues before submission.
   - *How it helped*: Flagged 14 concrete fixes (such as `Register.jsx` bypassing `AuthContext`, missing `try/catch` in `auth.controller.js` and `scheduler.js`, `JWT_SECRET` `'secret'` fallback, missing `ObjectId` route validation, `seed.js` wiping all collections, and `MonitorDetail.jsx` error vs. 404 precedence).
   - *Outcome*: Produced a prioritized fix checklist. Because the Code0 free daily quota (50 requests/day) was exhausted after the audit, the audit fixes, `.gitignore` / `.env.example` setup, cleanup, seed run, and endpoint verification were completed with Antigravity (Gemini) and manual verification.
