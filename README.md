# Uptime Monitor

A full-stack MERN (MongoDB, Express, React, Node.js) website uptime monitoring application with scheduled health checks, automatic incident tracking, and a clean operations dashboard. Users register websites to monitor on a configurable interval, track response times and 24-hour uptime, and automatically open and resolve outage incidents when a target goes down and recovers.

- **Repository**: https://github.com/Palchhi8/Frigga
- **Demo account** *(after running `npm run seed`)*: `demo@example.com` / `demo1234`

## Contents

- [Problem and User Workflow](#problem-and-user-workflow)
- [Features and Functionality](#features-and-functionality)
- [Technologies Used](#technologies-used)
- [Application Architecture](#application-architecture)
- [Setup and Installation](#setup-and-installation)
- [How to Run](#how-to-run)
- [Testing and Debugging](#testing-and-debugging)
- [Screenshots](#screenshots)
- [AI Development Experience (Code0)](#ai-development-experience-code0)
- [Known Limitations](#known-limitations)

---

## Problem and User Workflow

Small teams often find out their site is down from customers, not from their own tools. This app checks sites automatically, keeps a history of every check, and records each outage as an incident.

1. Register or log in to an account.
2. Add a website URL with a check interval (1 to 60 minutes).
3. The server checks each active URL on schedule and saves each result.
4. An incident opens when a check fails and closes when the site recovers.
5. The dashboard shows current status, response times, and uptime, and the detail page shows the response-time chart and incident history.

---

## Features and Functionality

- **User Authentication**: Registration and login with `bcryptjs` password hashing and 7-day JWT authentication.
- **Monitor Management**: Add, pause/resume, and delete website monitors (up to 10 monitors per user, configurable check interval from `1` to `60` minutes).
- **SSRF Protection**: Rejects private and local hostnames (`localhost`, `0.0.0.0`, `127.x`, `10.x`, `192.168.x`, `172.16–31.x`) during Zod URL validation.
- **Scheduled Health Checks**: Background `node-cron` scheduler runs every minute to check active monitors whose interval has elapsed.
- **Automatic Incident Tracking**: Opens an incident when a check fails (HTTP status outside `200–399`, timeout, or network error) and resolves it automatically when the site recovers.
- **Operations Dashboard**:
  - Summary strip showing total, up, down, and paused monitor counts.
  - Table-style monitor list with status dot and label, inline SVG response-time sparkline, 30-segment recent-check bar with tooltips, latest response time, and relative last-checked timestamp.
  - Instant search, status filter tabs (`All`, `Up`, `Down`, `Paused`), sorting (`Status`, `Name`, `Response time`), 30-second background refresh, accessible add/delete modals, and action toasts.
- **Monitor Detail Page**: 24-hour uptime percentage, average/latest response time, total incidents, interactive Recharts response-time line chart (`Last 20` / `Last 50` checks), and sticky-header incident table.
- **Data Retention**: MongoDB TTL index automatically expires check records after 30 days.

---

## Technologies Used

| Layer | Technologies |
| --- | --- |
| **Backend** | Node.js (CommonJS), Express 4, Mongoose, `jsonwebtoken`, `bcryptjs`, `axios`, `node-cron`, `zod`, `cors`, `dotenv` |
| **Database** | MongoDB Atlas |
| **Testing** | Jest, Supertest |
| **Frontend** | React 19 (Vite), `react-router-dom`, `axios`, `recharts`, plain CSS (`IBM Plex Sans` & `IBM Plex Mono`) |

---

## Application Architecture

### Folder Structure

```text
Frigga/
├── .gitignore
├── README.md
├── docs/
│   ├── demo.mp4
│   └── screenshots/
│       ├── dashboard.png
│       ├── monitor-detail.png
│       ├── add-monitor.png
│       └── mobile.png
├── client/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── api/axios.js            # Axios instance with Bearer token header & 401 redirect
│       ├── components/
│       │   ├── Modal.jsx           # Focus-trapped modal dialog (add/delete)
│       │   ├── MonitorCard.jsx     # Monitor row with sparkline, 30-check bar & row menu
│       │   ├── Navbar.jsx          # Sticky top bar with user name & log out button
│       │   └── ProtectedRoute.jsx  # Redirects unauthenticated users to /login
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
    │   │   ├── auth.js             # Verifies JWT and attaches req.userId
    │   │   ├── errorHandler.js     # Logs errors; hides 5xx details behind generic message
    │   │   └── validate.js         # Zod request body validation (keeps trimmed/lowercased data)
    │   ├── models/
    │   │   ├── Check.js
    │   │   ├── Incident.js
    │   │   ├── Monitor.js
    │   │   └── User.js
    │   ├── routes/
    │   │   ├── auth.routes.js
    │   │   └── monitor.routes.js   # Includes router.param('id') ObjectId check
    │   ├── services/
    │   │   ├── checker.js          # HTTP check + Check & Incident creation/resolution
    │   │   └── scheduler.js        # Every-minute cron job for due monitors
    │   ├── utils/urlCheck.js       # Rejects private/local hostnames and IPs
    │   ├── validators/
    │   │   ├── auth.schema.js
    │   │   └── monitor.schema.js
    │   ├── app.js                  # Express app (routes, /api 404, error handler)
    │   ├── seed.js                 # Scoped demo data seeder
    │   └── server.js               # DNS setup, env check, DB connection, scheduler, listen
    └── tests/
        ├── auth.test.js
        ├── checker.test.js
        ├── monitor.test.js
        └── setup.js                # Isolated MONGO_URI_TEST guard + per-test cleanup
```

### Data Models

| Model | Key Fields & Indexes |
| --- | --- |
| **User** | `name`, `email` (unique, lowercase), `passwordHash`, timestamps |
| **Monitor** | `user` (ref `User`), `name`, `url`, `intervalMinutes` (`1–60`, default `5`), `status` (`up` / `down` / `unknown`), `lastCheckedAt` (default `null`), `isActive`, timestamps |
| **Check** | `monitor` (ref `Monitor`), `isUp`, `statusCode`, `responseTimeMs`, `error`, timestamps; compound index `{ monitor: 1, createdAt: -1 }` and 30-day TTL index on `createdAt` |
| **Incident** | `monitor` (ref `Monitor`), `startedAt`, `resolvedAt` (`null` while open), `reason`, timestamps |

### API Endpoints

| Method & Route | Auth | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | Server health check (`{ status: "ok" }`) |
| `POST /api/auth/register` | Public | Register a new user and return JWT + user profile |
| `POST /api/auth/login` | Public | Authenticate user and return JWT + user profile |
| `GET /api/monitors` | JWT | List monitors owned by the authenticated user |
| `POST /api/monitors` | JWT | Create a monitor (max 10 per user) |
| `PUT /api/monitors/:id` | JWT | Update monitor details or pause/resume (`isActive`) |
| `DELETE /api/monitors/:id` | JWT | Delete monitor and its checks/incidents |
| `GET /api/monitors/:id/checks` | JWT | Latest 50 checks for the monitor |
| `GET /api/monitors/:id/incidents` | JWT | Incident history for the monitor |
| `GET /api/monitors/:id/stats` | JWT | Last 24h `uptimePercentage`, `avgResponseTimeMs`, and `totalIncidents` |

### Background Monitoring Flow

1. `server.js` configures DNS (`8.8.8.8`, `1.1.1.1`) for MongoDB Atlas SRV lookup, verifies `JWT_SECRET`, opens the Mongoose connection, and starts the HTTP server and scheduler.
2. `services/scheduler.js` runs every minute via `node-cron`, queries active monitors whose `lastCheckedAt` is `null` or older than `intervalMinutes`, and runs `checkMonitor` via `Promise.allSettled`.
3. `services/checker.js` sends an `axios.get` request (`10s` timeout), treats status `200–399` as up, saves a `Check`, opens an `Incident` on failure if none is open (or resolves an open `Incident` on recovery), and updates the monitor's `status` and `lastCheckedAt`.

---

## Setup and Installation

### Prerequisites

- Node.js (tested on v24.13.1)
- A MongoDB Atlas account

### 1. Create a MongoDB Atlas Database

Create a free MongoDB Atlas cluster, add a database user, allow your IP under Network Access, and use one database name for `MONGO_URI` and a different one for `MONGO_URI_TEST`.

### 2. Clone the Repository

```powershell
git clone https://github.com/Palchhi8/Frigga.git
cd Frigga
```

### 3. Configure Environment Variables

Copy `server/.env.example` to `server/.env` and set these variables:

```env
PORT=
MONGO_URI=
MONGO_URI_TEST=
JWT_SECRET=
```

Optional in `client/.env` (defaults to `http://localhost:5000/api` if unset):

```env
VITE_API_URL=
```

### 4. Install Dependencies

```powershell
cd server
npm install

cd ..\client
npm install
```

---

## How to Run

### Start the Backend (port `5000` by default)

```powershell
cd server
npm run dev
```

Or without `nodemon`:

```powershell
cd server
npm start
```

### Start the Frontend (port `5173`)

```powershell
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

### Seed Demo Data

Demo account: `demo@example.com` / `demo1234`. Populates (and resets only) the demo user's monitors, checks, and incidents:

```powershell
cd server
npm run seed
```

### Run Backend Tests

Ensure `MONGO_URI_TEST` in `server/.env` points to a dedicated test database (not your main database):

```powershell
cd server
npm test
```

---

## Testing and Debugging

Backend integration tests run with Jest and Supertest (`npm test` in `server/`), covering 3 suites and 10 tests:

- `server/tests/auth.test.js` (5 tests): `register success`, `duplicate email returns 409`, `login success`, `wrong password returns 401`, and `protected route without a token returns 401`.
- `server/tests/monitor.test.js` (4 tests): `create valid monitor`, `invalid URL returns 400`, `localhost rejected 400`, and `cannot access another user's monitor`.
- `server/tests/checker.test.js` (1 test): `a failed check opens an incident and a later successful check closes it` (with `axios` mocked).

All suites run against a separate `MONGO_URI_TEST` database. A guard in `server/tests/setup.js` throws an error and refuses to run if `MONGO_URI_TEST` is missing or equal to `MONGO_URI`, and `afterEach` clears all collections in the test database.

### Bugs Found and Fixed

1. Malformed emails were accepted because the validation result was discarded.
2. Registration did not update the auth state, so new users were sent back to the login page.
3. Invalid monitor ids returned 500 instead of 404.
4. New monitors waited a full interval before their first check.
5. Deleting a monitor left its checks and incidents behind.
6. The MongoDB Atlas SRV lookup failed on my network until public DNS servers were set.
7. The generated client had no Vite entry file, and some folders were created in the wrong place, so imports broke until I moved them and fixed the paths.

---

## Screenshots

- **Demo video**: [Watch end-to-end demo walkthrough (MP4)](docs/demo.mp4)

![Dashboard monitor list](docs/screenshots/dashboard.png)
*Dashboard showing the summary strip, filter tabs, sparklines, and 30-segment uptime bars.*

![Monitor detail view](docs/screenshots/monitor-detail.png)
*Monitor detail page with 24-hour stats, Recharts response time chart, and ongoing incident.*

![Add monitor modal](docs/screenshots/add-monitor.png)
*Add monitor modal with inline field validation.*

![Mobile responsive layout](docs/screenshots/mobile.png)
*Responsive single-column monitor layout at 390px mobile width.*

---

## AI Development Experience (Code0)

I used the Code0 VS Code extension with the OpenRouter `"Auto (free)"` model. Large prompts failed with `"tool call arguments must be valid JSON"`, so I split the work into small prompts of one or two files. The free quota of 50 requests per day ran out after the audit, and the remaining work is described under "Other tools and manual work".

### Code0 Tasks

1. **Backend generation**
   - *What I asked*: Generate the Mongoose models, auth routes and controllers, monitor CRUD, Zod validators, checker, scheduler, and seed script in small prompts.
   - *How it helped*: Produced the Mongoose schemas, JWT auth flow, and check and incident logic.
   - *What I verified and fixed myself*: Code0 created `utils/` and `validators/` at the repository root instead of `server/src/`, so I moved them and fixed the `require` paths, including a stale `../../../validators` import in `monitor.routes.js`.
   - *Outcome*: A layered backend under `server/src/`.

2. **Test generation**
   - *What I asked*: Generate Jest and Supertest suites for auth, monitors, and the checker.
   - *How it helped*: Produced the test files for registration, login, route protection, monitor validation, ownership, and incident opening and closing.
   - *What I verified and fixed myself*: I ran the suites against a separate `MONGO_URI_TEST` database that I created in Atlas, so tests could not touch real data, and confirmed that they pass.
   - *Outcome*: 3 test suites and 10 tests passing (`auth.test.js`, `monitor.test.js`, `checker.test.js`).

3. **Frontend generation**
   - *What I asked*: Generate the React pages, components, `AuthContext`, `axios` wrapper, and styling.
   - *How it helped*: Produced the React pages and components with Recharts.
   - *What I verified and fixed myself*: The generated `client/` had no `package.json`, Vite config, or `src/main.jsx`, so I scaffolded a temporary Vite app, copied its config into `client/`, deleted the temporary folder, and wrote `main.jsx` myself.
   - *Outcome*: A working Vite and React app on `http://localhost:5173`.

4. **Read-only code audit of `server/` and `client/`**
   - *What I asked*: Find bugs and missing pieces before submission.
   - *How it helped*: It flagged real problems, including register bypassing `AuthContext`, missing `try/catch` in the auth controller and scheduler, a fallback JWT secret, unvalidated ObjectIds, a seed script that wiped whole collections, and the wrong error state in `MonitorDetail`.
   - *What I verified and fixed myself*: I reviewed each finding, chose which to fix and which to list as known limitations, and applied or reviewed the fixes.
   - *Outcome*: A prioritised fix list that became the final round of changes.

### Other Tools and Manual Work

- I used a chat assistant (Claude) for planning, choosing the project idea, writing prompts for Code0, explaining errors, and reviewing audit reports. I ran, tested, and reviewed every change.
- After the Code0 quota ran out, the audit fixes, the UI redesign, the final cleanup, and the verification passes were done with Antigravity (Gemini) and by hand.
- Fixed by me directly: the missing `server/.env`, the MongoDB Atlas SRV DNS failure using `dns.setServers`, the missing Vite entry file, and the malformed-email validation bug.

---

## Known Limitations

- **SSRF protection is string-based only**: Hostnames are checked with `urlCheck.js` string matching; DNS rebinding or hostnames resolving to private IPs are not blocked at socket connect time.
- **JWT stored in `localStorage` with no revocation**: Tokens cannot be revoked server-side before their 7-day expiry and are accessible to JavaScript in the browser.
- **No rate limiting**: Auth and monitor endpoints do not enforce request rate limits.
- **Open CORS**: `cors()` currently allows requests from any origin.
- **Email enumeration on registration**: `POST /api/auth/register` returns `409 Email already exists` when an account already exists.
- **Dashboard polling overhead**: Every 30 seconds, the dashboard fires one extra `GET /api/monitors/:id/checks` request per monitor to display the latest response time, sparkline, and 30-segment bar.
- **In-process scheduler**: `node-cron` runs inside the API server process, so running multiple API replicas would duplicate checks.
- **Raw client error messages**: Client errors (`< 500`) return `err.message` directly in JSON responses (while `>= 500` errors return `"Something went wrong"`).
- **Unhandled process errors exit the server**: `unhandledRejection` and `uncaughtException` handlers in `server.js` log the error and terminate the process (`process.exit(1)`).
