


# CareLink

## Project Name & Description

**CareLink** is a family care coordination dashboard for aging parents, built as a prototype.  Owners manage parent profiles, assign helpers, schedule medicine and doctor tasks, and share care notes. Helpers only see parents they are assigned to, can mark tasks done, and can add notes to the shared timeline.





## Live Demo

- **Frontend:** https://carelink-1-3rgk.onrender.com/login
- **Backend API:** https://carelink-7q14.onrender.com
- **Health Check:** https://carelink-7q14.onrender.com/api/health

**Demo Credentials**
- **Owner:** `owner@carelink.dev` / `password123`
- **Helper:** `helper@carelink.dev` / `password123`

> Note: Hosted on Render's free tier, so the backend may take ~30 seconds to wake up on the first request.


## Features & Functionality

- **Roles**: JWT-based login/register for `owner` and `helper` accounts.
- **Parent profiles**: owners create parents with an optional age and emergency contact.
- **Emergency contacts**: displayed on both owner and helper dashboards.
- **Helper assignment**: owners assign helpers by email; helpers only see parents linked to them.
- **Tasks**: medicine and doctor tasks with due date/time and optional daily repeat.
- **Lazy missed-task bucketing**: the dashboard buckets tasks into `missed`, `upcoming`, and `completed` using the current time on each load.
- **Idempotent daily repeating completion**: completing a pending repeating task creates one next-day pending copy; completing it again does not create duplicates.
- **Care notes timeline**: owner and assigned helpers can add notes; notes are listed newest first with author name, role, and timestamp.
- **Validation and errors**: Zod request validation, consistent JSON errors, and clear status codes (`400`, `401`, `403`, `404`, `409`).

## Technologies Used

- **Database**: MongoDB with Mongoose
- **Backend**: Node.js, Express.js
- **Frontend**: React (Vite), React Router, plain CSS
- **Auth**: JSON Web Tokens (JWT), bcryptjs
- **Validation**: Zod
- **Testing**: Vitest, Supertest, `mongodb-memory-server`

## Application Architecture

```text
client/ (React + Vite, react-router-dom)
   |  fetch JSON + Bearer token (src/api/client.js)
   v
server/ (Express API)
   |  routes -> validate / requireAuth / authorizeParent -> Mongoose models
   v
MongoDB
```

- **API groups**: `/api/auth` (register, login, me) and `/api/parents` (parent profiles, helper assignment, tasks/dashboard, care notes).
- **`authorizeParent`** middleware loads the parent from `req.params.parentId` (or `id`), validates the ObjectId, and allows access only when `req.user.id` is the parent's `ownerId` or is in `helperIds`; it attaches the loaded document as `req.parent`. `requireOwner` restricts owner-only actions.
- **`useParentData`** (client hook) loads the dashboard and notes for the selected parent, exposes retry/reload, refreshes the dashboard after task creation, and appends new notes. `TaskBuckets`, `NotesTimeline`, `ParentForm`, and `DashboardHeader` make up the shared UI components.

## Setup & Installation Instructions

Prerequisites: Node.js (with npm) and a MongoDB instance (local or MongoDB Atlas).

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

**`MONGO_URI` notes**: the default points to a local MongoDB database named `carelink`. To use MongoDB Atlas, replace it with your cluster connection string (including a database name such as `carelink`). If MongoDB is not running locally, start it or provide an Atlas URI before using `npm run dev`, `npm run seed`, or tests that use an external URI.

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

## Running the Application

Start the backend (terminal 1):

```bash
cd server
npm run dev
```

Optionally seed demo data (idempotent; re-running updates/upserts the same demo records):

```bash
cd server
npm run seed
```

Start the frontend (terminal 2):

```bash
cd client
npm run dev
```

Open the Vite URL shown in the terminal (default `http://localhost:5173`).

**Demo credentials** (available after `npm run seed`):

- Owner: `owner@carelink.dev` / `password123`
- Helper: `helper@carelink.dev` / `password123`

Run backend tests:

```bash
cd server
npm test
```

## Testing & Verification

- **Backend**: `npm test` in `server/` runs **17 passing tests** across 3 files (`health.test.js`, `auth.test.js`, `carelink.test.js`) with Vitest and Supertest. Coverage includes health, register/login/me, parent creation, helper assignment and visibility/authorization, task creation, dashboard bucketing, repeating-task completion idempotency, care notes, validation errors, and invalid ObjectIds.
- **Test database**: tests use `TEST_MONGO_URI` (or `MONGO_URI`) if set, otherwise they start an in-memory MongoDB via `mongodb-memory-server`. Tests clear collections between cases, so only point those variables at a disposable test database.
- **Frontend**: `npm run build` in `client/` completes a Vite production build successfully.
- **Seed**: `npm run seed` in `server/` upserts the demo users, parent, 3 tasks, and 2 care notes without duplicating them on repeat runs.

## Known Limitations

- Missed-task detection is lazy and happens only when the dashboard is loaded; there are no live alerts, push notifications, or cron jobs.
- Daily repeats create the next occurrence only when the current pending task is completed, with `dueAt` shifted by exactly 24 hours.
- Prototype-level auth and UI: JWTs are stored in `localStorage`, there are no refresh tokens, password reset, or email verification flows, and editing/deleting parents, tasks, or notes is not implemented.
- Not a replacement for professional medical care or emergency services.

## Screenshots / Demo

Screenshots and a demo recording are to be added before submission.

- Drop screenshots in `docs/screenshots/` and embed them here (suggested: Login/Register, Owner dashboard, Helper dashboard).
- Add the demo recording link here: `[Demo video — to be added]`.

## AI Development Experience (Code0)

I used the **CodeZero (`Code0`)** VS Code extension (connected via OpenRouter) for targeted code reviews and a focused refactor on the completed CareLink prototype. Full notes are recorded in [`docs/code0-log.md`](docs/code0-log.md):

- **Parent access guard audit (`authorizeParent.js`):** Flagged the `req.params.id` fallback, `403` vs. `404` ID-enumeration difference, and missing `isValidObjectId(userId)` check.
- **Task completion race-condition audit (`tasks.js`):** Identified that concurrent `repeatDaily` completions can bypass the non-atomic `wasPending` check and proposed an atomic `findOneAndUpdate` gated on `status: "pending"`, plus noted the UTC 24h vs. DST trade-off.
- **Dashboard hook refactor (`useParentData.js`):** Replaced unguarded requests with `dashboardRequestRef`, `completingTaskRef`, and `addingNoteRef` refs to drop stale parent responses and ignore double-clicks without altering the hook's return shape or breaking local form error handling.
