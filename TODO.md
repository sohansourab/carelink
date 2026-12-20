# CareLink — v2 Feature Roadmap & TODO

## Progress

| Phase | Progress | Bar | Completed |
| --- | --- | --- | --- |
| Phase 1: Reliability & Security Hardening | 100% | ██████████ | 4/4 |
| Phase 2: Essential CRUD & Usability | 100% | ██████████ | 6/6 |
| Phase 3: Better Scheduling & Timezones | 100% | ██████████ | 4/4 |
| Phase 4: Proactive Alerts & Standout Features | 100% | ██████████ | 5/5 |
| Phase 5: Auth Upgrade | 100% | ██████████ | 2/2 |
| **Overall** | **100%** | **██████████** | **21/21** |

---

## Phase 1: Reliability & Security Hardening (Zero UI Disruption)
- [x] **Atomic repeating-task completion** (`server/src/routes/tasks.js`): Replace the non-atomic `wasPending` check with an atomic `findOneAndUpdate({ _id, status: "pending" }, ...)` so concurrent double-clicks cannot spawn duplicate next-day tasks. Add a Vitest concurrency test.
- [x] **Tighten `authorizeParent` guard** (`server/src/middleware/authorizeParent.js`): Validate `isValidObjectId(req.user.id)`, drop the `req.params.id` fallback if unused, and standardize `404` vs `403` behavior.
- [x] **Auth rate limiting**: Add `express-rate-limit` to `/api/auth/login` and `/api/auth/register`.
- [x] **Verify**: `cd server && npm test` (all 17+ tests passing).

## Phase 2: Essential CRUD & Usability (Additive Endpoints)
- [x] **Unassign helper** (Owner only): Add `DELETE /api/parents/:parentId/helpers/:helperId` and a remove button next to assigned helpers.
- [x] **Edit & delete tasks**: Add `PATCH /api/parents/:parentId/tasks/:taskId` and `DELETE /api/parents/:parentId/tasks/:taskId` with owner-only authorization and Zod validation.
- [x] **Edit & delete care notes**: Allow note author (or owner) to edit/delete their own notes with optimistic/safe UI refresh.
- [x] **Edit parent profile**: Let owners update name, age, and emergency contact details.
- [x] **Task filters & search**: Filter tasks by type (`Medicine` / `Doctor`) and add pagination/load-more on the Care Notes timeline.
- [x] **Verify**: `cd server && npm test && cd ../client && npm run build`.

## Phase 3: Better Scheduling & Timezones
- [x] **Parent timezone support**: Add optional IANA `timezone` field (default `Asia/Kolkata` or `UTC`) to the Parent model.
- [x] **Timezone-aware daily repeats**: Compute next occurrence in the parent's local wall-clock time instead of raw `+24h` UTC.
- [x] **One-tap snooze**: Let helpers snooze an upcoming task by 30/60 minutes and auto-log a brief care note.
- [x] **Verify**: Add unit tests for repeat rollover and snooze logic.

## Phase 4: Proactive Alerts & Standout Features
- [x] **Adherence summary chart**: Add a 7-day / 30-day completion rate view using a lightweight chart (e.g., Recharts).
- [x] **Printable doctor-visit summary**: Add a clean print/PDF view combining missed meds, upcoming appointments, and recent care notes.
- [x] **Scheduled missed-task alerts**: Add a cron job (`node-cron` or Render Cron Job) sending email/notification reminders for overdue tasks.
- [x] **Medication refill tracker**: Add optional `pillCount` and `refillThreshold` fields on medicine tasks with a low-stock badge.
- [x] **Helper invite links**: Let owners generate a time-limited invite token so new helpers can register and auto-link in one step.

## Phase 5: Auth Upgrade (Last — Touches Client + Server Together)
- [x] **HttpOnly cookie auth + refresh token**: Migrate JWT storage away from `localStorage`, configure CORS `credentials: true` on Express and `fetch` credentials on the client, and re-verify on Render (cross-site cookie settings matter if frontend and backend stay on different subdomains).
- [x] **Password reset & email verification** (optional): Wire up transactional email (e.g., Resend).

---

## Merge Checklist (Before Merging to `main`)
- [ ] `cd server && npm test` passes with zero failures.
- [ ] `cd client && npm run build` completes cleanly.
- [ ] Manual smoke test with both `owner@carelink.dev` and `helper@carelink.dev`.
- [ ] Any new environment variables added to Render Dashboard *before* merging.
