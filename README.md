
# CareLink

A family care coordination dashboard for aging parents. Owners manage parent profiles, assign helpers, schedule medicine and doctor tasks, and share care notes. Helpers see only the parents assigned to them, mark tasks done, and add notes to the shared timeline.

---

## Live Demo

| Resource | Link |
| :--- | :--- |
| **Frontend** | https://carelink-1-3rgk.onrender.com/login |
| **Backend API** | https://carelink-7q14.onrender.com |
| **Health Check** | https://carelink-7q14.onrender.com/api/health |

> Hosted on Render's free tier—the backend may take ~30 seconds to wake up on the first request.

### Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Owner** | `owner@carelink.dev` | `password123` |
| **Helper** | `helper@carelink.dev` | `password123` |

---

## Screenshots

### Live App
![CareLink Live](https://github.com/sohansourab/carelink/blob/main/live.png?raw=true)

### Login
![CareLink Login](https://github.com/sohansourab/carelink/blob/main/login.png?raw=true)

### Owner Dashboard
![CareLink Owner Dashboard](https://github.com/sohansourab/carelink/blob/main/dashboard_owner.png?raw=true)

---

## Features

- **Roles & Auth:** JWT-based registration and login for `owner` and `helper` accounts with `bcryptjs` password hashing.
- **Parent Profiles:** Owners create profiles with optional age and emergency contact details, visible on both dashboards.
- **Helper Assignment:** Owners assign helpers by email; helpers only see parents linked to their account.
- **Tasks & Scheduling:** Medicine and doctor tasks with due date/time and optional daily repeat.
- **Lazy Missed-Task Bucketing:** The dashboard buckets tasks into `missed`, `upcoming`, and `completed` using the current time on each load.
- **Idempotent Repeating Completion:** Completing a pending daily-repeat task creates one next-day pending copy (`+24h`); repeating the request does not create duplicates.
- **Care Notes Timeline:** Owners and assigned helpers can add notes, displayed newest first with author name, role badge, and timestamp.
- **Validation & Error Handling:** Zod request validation, consistent JSON error payloads, and clear status codes (`400`, `401`, `403`, `404`, `409`).

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React (Vite), React Router, plain CSS |
| **Backend** | Node.js, Express.js |
| **Database** | MongoDB, Mongoose |
| **Auth & Validation** | JWT, bcryptjs, Zod |
| **Testing** | Vitest, Supertest, `mongodb-memory-server` |

## Architecture

![flow](https://github.com/sohansourab/carelink/blob/main/CareLink%20%E2%80%94%20System%20Architecture.png)

- **API Routes:** `/api/auth` (register, login, me) and `/api/parents` (parent profiles, helper assignment, tasks/dashboard, care notes).
- **`authorizeParent` Middleware:** Loads the parent from `req.params.parentId` (or `id`), validates the ObjectId, allows access only when `req.user.id` matches `ownerId` or appears in `helperIds`, and attaches `req.parent`. `requireOwner` restricts owner-only actions.
- **`useParentData` Hook:** Loads dashboard data and notes for the selected parent, exposes retry/reload, refreshes after task updates, and guards against stale parent-switch responses and duplicate in-flight mutations via refs (`dashboardRequestRef`, `completingTaskRef`, `addingNoteRef`). Shared UI lives in `TaskBuckets`, `NotesTimeline`, `ParentForm`, and `DashboardHeader`.

## Setup & Installation

**Prerequisites:** Node.js (with npm) and a MongoDB instance (local or MongoDB Atlas).

### Backend

```bash
cd server
cp .env.example .env
npm install
```

`server/.env.example`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/carelink
JWT_SECRET=dev-secret-change-me
CLIENT_ORIGIN=http://localhost:5173
```

> Replace `MONGO_URI` with a MongoDB Atlas connection string (including a database name such as `/carelink`) if MongoDB is not running locally.

### Frontend

```bash
cd client
cp .env.example .env
npm install
```

`client/.env.example`:

```env
VITE_API_URL=http://localhost:5000/api
```

## Running Locally

1. **Start the backend** (terminal 1):
   ```bash
   cd server
   npm run dev
   ```

2. **Seed demo data** (optional, idempotent):
   ```bash
   cd server
   npm run seed
   ```
   Creates `owner@carelink.dev` and `helper@carelink.dev` (password: `password123`), one parent profile (**Margaret Carter**), 3 tasks, and 2 care notes.

3. **Start the frontend** (terminal 2):
   ```bash
   cd client
   npm run dev
   ```
   Open the URL printed by Vite (default `http://localhost:5173`).

## Testing & Verification

- **Backend tests:** Run `npm test` in `server/` (17 passing tests across `health.test.js`, `auth.test.js`, and `carelink.test.js` using Vitest and Supertest). Covers health, auth, parent creation, helper assignment and scoping, task creation, dashboard bucketing, repeating-task idempotency, care notes, validation errors, and invalid ObjectIds.
- **Test database:** Uses `TEST_MONGO_URI` (or `MONGO_URI`) if provided; otherwise starts an isolated in-memory MongoDB via `mongodb-memory-server`. Collections are cleared between cases—only point test URIs at a disposable database.
- **Frontend build:** Run `npm run build` in `client/` to verify the Vite production bundle.
- **Seed idempotency:** Re-running `npm run seed` upserts the same demo records without duplicates.

## Known Limitations

- Missed-task detection is lazy and runs only when the dashboard is loaded (no live alerts, push notifications, or cron jobs).
- Daily repeating tasks generate the next occurrence only when the current pending task is completed, shifted by exactly 24 hours (UTC).
- Prototype-level auth and CRUD: JWTs are stored in `localStorage`; refresh tokens, password reset, email verification, and editing/deleting existing parents, tasks, or notes are not implemented.
- Not a replacement for professional medical care or emergency services.

## AI Development Experience (Code0)

Used the **CodeZero (`Code0`)** VS Code extension (connected via OpenRouter) for targeted code reviews and a focused refactor on the completed prototype. Full notes are recorded in [`docs/code0-log.md`](docs/code0-log.md):

- **Parent access guard audit (`authorizeParent.js`):** Flagged the `req.params.id` fallback, `403` vs. `404` ID-enumeration difference, and missing `isValidObjectId(userId)` check.
- **Task completion race-condition audit (`tasks.js`):** Identified that concurrent `repeatDaily` completions can bypass the non-atomic `wasPending` check and proposed an atomic `findOneAndUpdate` gated on `status: "pending"`, plus noted the UTC 24h vs. DST trade-off.
- **Dashboard hook refactor (`useParentData.js`):** Replaced unguarded requests with `dashboardRequestRef`, `completingTaskRef`, and `addingNoteRef` refs to drop stale parent responses and ignore double-clicks without altering the hook's return shape or breaking local form error handling.
```

