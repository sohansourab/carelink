<div align="center">

# CareLink
![CareLink](https://github.com/sohansourab/carelink/blob/main/logo.png)

## **Family care coordination for aging parents**

Owners manage parent profiles, assign helpers, schedule medicine and doctor tasks, and share care notes. Helpers see only the parents assigned to them, mark tasks done, and contribute to the shared timeline.

![Frontend](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-087EA4)
![Backend](https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-3C873A)
![Database](https://img.shields.io/badge/Database-MongoDB-47A248)
![Testing](https://img.shields.io/badge/Testing-Vitest%20%2B%20Supertest-6E9F18)

[Live Demo](https://carelink-1-3rgk.onrender.com) ·
[API Health](https://carelink-7q14.onrender.com/api/health) ·
[Features](#features) ·
[Setup](#setup--installation) ·
[Testing](#testing--verification) ·
[Code0 Notes](#ai-development-experience-code0)

</div>

---

## Live Demo

| Resource | Link |
| :--- | :--- |
| **Frontend** | [carelink-1-3rgk.onrender.com](https://carelink-1-3rgk.onrender.com) |
| **Backend API** | [carelink-7q14.onrender.com](https://carelink-7q14.onrender.com) |
| **Health Check** | [carelink-7q14.onrender.com/api/health](https://carelink-7q14.onrender.com/api/health) |

> [!NOTE]
> Hosted on Render's free tier—the backend may take ~30 seconds to wake up on the first request.

### Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Owner** | `owner@carelink.dev` | `password123` |
| **Helper** | `helper@carelink.dev` | `password123` |

---

## Screenshots

### Live App
![CareLink Live Application](https://github.com/sohansourab/carelink/blob/main/dashboard.png)

### Login
![CareLink Login](https://github.com/sohansourab/carelink/blob/main/login.png?raw=true)

### Owner Dashboard
![CareLink Owner Dashboard](https://github.com/sohansourab/carelink/blob/main/dashboard_owner.png?raw=true)

---

## Features

| Capability | Details |
| :--- | :--- |
| **Roles & Auth** | JWT-based registration and login for `owner` and `helper` accounts with `bcryptjs` password hashing. |
| **Parent Profiles** | Owners create profiles with optional age and emergency contact details, visible on both dashboards. |
| **Helper Assignment** | Owners assign helpers by email; helpers only see parents linked to their account. |
| **Tasks & Scheduling** | Medicine and doctor tasks with due date/time and optional daily repeat. |
| **Lazy Missed-Task Bucketing** | The dashboard buckets tasks into `missed`, `upcoming`, and `completed` using the current time on each load. |
| **Idempotent Repeating Completion** | Completing a pending daily-repeat task creates one next-day pending copy (`+24h`); repeating the request does not create duplicates. |
| **Care Notes Timeline** | Owners and assigned helpers can add notes, displayed newest first with author name, role badge, and timestamp. |
| **Validation & Error Handling** | Zod request validation, consistent JSON error payloads, and clear status codes (`400`, `401`, `403`, `404`, `409`). |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React (Vite), React Router, plain CSS |
| **Backend** | Node.js, Express.js |
| **Database** | MongoDB, Mongoose |
| **Auth & Validation** | JWT, `bcryptjs`, Zod |
| **Testing** | Vitest, Supertest, `mongodb-memory-server` |

---

## Architecture

![CareLink System Architecture](https://github.com/sohansourab/carelink/blob/main/CareLink%20%E2%80%94%20System%20Architecture.png)

### Key Components

- **API Routes**
  - `/api/auth` — registration, login, and current-user lookup.
  - `/api/parents` — parent profiles, helper assignment, tasks/dashboard, and care notes.

- **`authorizeParent` Middleware**  
  Loads the parent from `req.params.parentId` (or `id`), validates the ObjectId, allows access only when `req.user.id` matches `ownerId` or appears in `helperIds`, and attaches `req.parent`. `requireOwner` restricts owner-only actions.

- **`useParentData` Hook**  
  Loads dashboard data and notes for the selected parent, exposes retry/reload, refreshes after task updates, and guards against stale parent-switch responses and duplicate in-flight mutations via refs (`dashboardRequestRef`, `completingTaskRef`, `addingNoteRef`). Shared UI lives in `TaskBuckets`, `NotesTimeline`, `ParentForm`, and `DashboardHeader`.

---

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

> [!IMPORTANT]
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

---

## Running Locally

### 1. Start the Backend

```bash
cd server
npm run dev
```

### 2. Seed Demo Data (Optional, Idempotent)

```bash
cd server
npm run seed
```

Creates `owner@carelink.dev` and `helper@carelink.dev` (password: `password123`), one parent profile (**Margaret Carter**), 3 tasks, and 2 care notes.

### 3. Start the Frontend

```bash
cd client
npm run dev
```

Open the URL printed by Vite (default: `http://localhost:5173`).

---

## Testing & Verification

| Check | Command | What It Verifies |
| :--- | :--- | :--- |
| **Backend tests** | `cd server && npm test` | 17 passing tests across `health.test.js`, `auth.test.js`, and `carelink.test.js` using Vitest and Supertest. Covers health, auth, parent creation, helper assignment and scoping, task creation, dashboard bucketing, repeating-task idempotency, care notes, validation errors, and invalid ObjectIds. |
| **Test database** | — | Uses `TEST_MONGO_URI` (or `MONGO_URI`) if provided; otherwise starts an isolated in-memory MongoDB via `mongodb-memory-server`. Collections are cleared between cases. |
| **Frontend build** | `cd client && npm run build` | Verifies the Vite production bundle compiles successfully. |
| **Seed idempotency** | `cd server && npm run seed` | Confirms re-running the seed upserts the same demo records without duplicates. |

> [!WARNING]
> Test runs clear collections between cases—only point `TEST_MONGO_URI` or `MONGO_URI` at a disposable test database.

---

## Known Limitations

- **Lazy missed-task detection:** Runs only when the dashboard is loaded; there are no live alerts, push notifications, or cron jobs.
- **Daily repeat generation:** The next occurrence is created only when the current pending task is completed, shifted by exactly 24 hours (UTC).
- **Prototype-level auth and CRUD:** JWTs are stored in `localStorage`; refresh tokens, password reset, email verification, and editing/deleting existing parents, tasks, or notes are not implemented.
- **Medical disclaimer:** CareLink is not a replacement for professional medical care or emergency services.

---

## AI Development Experience (Code0)

Used the **CodeZero (`Code0`)** VS Code extension (connected via OpenRouter) for targeted code reviews and a focused refactor on the completed prototype. Full notes are recorded in [`docs/code0-log.md`](docs/code0-log.md).

| Focus Area | What Code0 Contributed |
| :--- | :--- |
| **Parent access guard audit** (`authorizeParent.js`) | Flagged the `req.params.id` fallback, the `403` vs. `404` ID-enumeration difference, and the missing `isValidObjectId(userId)` check. |
| **Task completion race-condition audit** (`tasks.js`) | Identified that concurrent `repeatDaily` completions can bypass the non-atomic `wasPending` check; proposed an atomic `findOneAndUpdate` gated on `status: "pending"`; noted the UTC 24-hour vs. DST trade-off. |
| **Dashboard hook refactor** (`useParentData.js`) | Replaced unguarded requests with `dashboardRequestRef`, `completingTaskRef`, and `addingNoteRef` refs to drop stale parent responses and ignore double-clicks, without altering the hook's return shape or breaking local form error handling. |
