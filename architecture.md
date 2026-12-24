# MarketPulse: Architecture

Technical design decisions. [readme.md](readme.md) covers setup, features, and running the stack; this document records architectural structure and resolved decisions (`AD-1` through `AD-28`).

## 1. High-Level Architecture
Three-layer MERN application:

```
Frontend (React + Vite + Tailwind)
  pages, components, forms, dashboard, navigation
        ↕  Axios (HTTP + JWT) & Socket.IO client
Backend (Node.js + Express + Socket.IO)
  REST APIs, JWT auth, RBAC, services, scheduled job
        ↕  Mongoose ODM
Database (MongoDB)
  users, teams, companies, contacts, leads, notes,
  activities, campaigns, campaignAccounts, tasks, notifications
```

### Communication
- **Frontend to backend:** Shared Axios client (`frontend/src/api/axiosClient.js`) attaching `Authorization: Bearer <token>` and normalizing API errors, paired with TanStack Query in-memory stale-while-revalidate (SWR) caching (`frontend/src/lib/queryClient.js`).
- **Demo website to backend:** Unauthenticated CORS-enabled `fetch` tracker (`demo-site/src/tracker/tracker.js`) calling `/api/activities/track` and `/api/activities/identify`.
- **Real-time notifications & cache invalidation:** Socket.IO (`backend/config/socket.js`) authenticates JWT in `handshake.auth.token`, verifies active status, joins rooms `user:<userId>` and `authenticated`, pushes `notification:new` events persisted in MongoDB, and broadcasts zero-PII `cache:invalidate` signals to keep cached views fresh across clients.

### External integrations
None required. Demo company identification matches work email addresses against seeded CRM `Contact` records (`POST /api/activities/identify`).

## 2. Folder Structure
- `backend/`: `config/` (`db.js`, `rules.js`, `socket.js`, `cors.js`), `models/`, `controllers/`, `routes/`, `middleware/`, `services/`, `jobs/`, `seed/`, `utils/`, `tests/`, `app.js`, `server.js`.
- `frontend/`: `src/api/`, `src/components/`, `src/context/`, `src/hooks/`, `src/layouts/`, `src/lib/` (`queryClient.js`, `cacheInvalidation.js`), `src/pages/`, `src/utils/`, `public/_redirects`.
- `demo-site/`: `src/components/`, `src/pages/`, `src/tracker/`, `public/_redirects`.
- `docs/`: [api-contract.md](docs/api-contract.md) and [MarketPulse.postman_collection.json](docs/MarketPulse.postman_collection.json).

Backend request flow: `route -> middleware (JWT auth, role guard, error handler) -> controller -> service -> model`.

## 3. Data Model
Eleven Mongoose models in `backend/models/`: `User`, `Team`, `Company`, `Contact`, `Lead`, `Note`, `Activity`, `Campaign`, `CampaignAccount`, `Task`, and `Notification`. Indexes across every model are defined in schema definitions and synchronized by `backend/seed/seed.js` (`syncIndexes()`).

## 4. Security Design
- `bcryptjs` password hashing (`passwordHash` omitted from queries/serializers).
- JWT bearer authentication on all private routes (`middleware/auth.middleware.js`).
- Role-based authorization (`Admin`, `Sales Manager`, `Sales Representative`, `Marketing Manager`) with team-scoped Lead/Task/Note isolation in `backend/services/` (`team.service.js`, `lead.service.js`, `task.service.js`, `note.service.js`).
- Helmet security headers and multi-origin CORS parsing (`backend/config/cors.js`) for comma-separated `CLIENT_URL` and `DEMO_SITE_URL`.
- Environment variables via `.env` (never committed; documented in `.env.example` per app).

## 5. Architectural Decisions
Date: 2026-12-05 (Finalized: 2026-12-07). Status: Implemented & Accepted.

### AD-1: Intent scoring runs on the backend only
Buying intent scoring lives solely in `backend/services/scoring.service.js`. Client apps display backend-returned scores.

### AD-2: Layered backend (`routes -> middleware -> controllers -> services -> models`)
Routes declare endpoints and auth middleware only; controllers map HTTP inputs/outputs; business rules live exclusively inside `backend/services/`.

### AD-3: Score normalization
Activity weights sum into `scoreBreakdown.rawTotal`, capped at `rules.maxIntentScore` (`100`).

### AD-4: Repeated-visit bonus & session page-view deduplication
Page visits (`homepage_visit`, `product_visit`, `pricing_visit`) award points at most once per `(sessionId, type)` (`SESSION_TIMEOUT_MINUTES`, default `30`), while `repeatVisitBonus` (`+10`) awards once per company when `3+` distinct `sessionId` visits occur within `VISIT_WINDOW_DAYS` (`7`).

### AD-5: Duplicate activity prevention
`Activity.activityId` carries a unique MongoDB index; duplicate submissions return `200 OK` `{ deduplicated: true }` without adding score.

### AD-6: Lead stages
Supported stages: `New`, `Contacted`, `Qualified`, `Proposal`, `Negotiation`, `Converted`, `Lost`. Non-terminal stages may move forward or backward; terminal stages (`Converted`, `Lost`) can only be reopened by `Admin`.

### AD-7: No Multer file uploads
Brochure download is tracked as an activity telemetry event (`brochure_download`) rather than uploaded file storage.

### AD-8: Teams model added
`Team` links a `Sales Manager` to `Sales Representative` members (`User.team`), enabling manager pipeline visibility and team-bounded Lead/Task assignments.

### AD-9: Demo website is a separate app
`demo-site/` runs independently (port `5174` locally; Cloudflare Pages in production) with zero CRM login state.

### AD-10: Registration needs Admin approval
Self-registered accounts start with `status: "pending"` and `role: null`. Admins approve and assign roles via `PATCH /api/users/:id/approve`. Initial staff and pending evaluator accounts are seeded by `backend/seed/seed.js`.

### AD-11: Notes model
`Note` attaches to `company`, `lead`, and/or `contact` with `type` (`note`, `call`, `email`, `meeting`). Notes attached to a Lead auto-link its Company and verify lead visibility scope.

### AD-12: Lead value and revenue pipeline
Leads default `estimatedValue` from `rules.defaultPriceListINR` (`Small: 50000`, `Medium: 150000`, `Large: 400000`) unless overridden (`valueManuallyAdjusted: true`). Open pipeline sums non-terminal leads.

### AD-13: Campaign target
Campaigns track `contact_form` enquiries matching `campaignTag` against `goalEnquiries`, firing `campaign_target_reached` once to `campaign.createdBy`.

### AD-14: Company size
`Small` (`1–49`), `Medium` (`50–249`), `Large` (`250+`) computed server-side from `employeeCount` via `backend/config/rules.js`.

### AD-15: Currency
Monetary figures are stored as plain numbers and formatted in INR (`₹`) via `frontend/src/utils/formatCurrency.js`.

### AD-16: Archive instead of delete
Companies and campaigns soft-archive (`archived: true`), preserving leads, contacts, and activity history while excluding archived records from standard list queries.

### AD-17: Sessions and visitor identification
Work email lookup (`POST /api/activities/identify` or `track` with `email`) attributes prior anonymous activities sharing `sessionId` or `anonymousVisitorId` to the active `Contact` and `Company`.

### AD-18: Scores never decrease; high-intent notification
`calculateCompanyScore` uses `Math.max(company.intentScore || 0, cappedTotal)` serialized per company (`runSerializedForCompany`) and fires `high_intent` atomically once when crossing `>= 70`.

### AD-19: Notifications
All 5 triggers (`high_intent`, `lead_assigned`, `lead_status_changed`, `campaign_target_reached`, `task_due_soon`) persist to MongoDB and dispatch over Socket.IO. `taskDueSoon.job.js` runs on server startup (Render cold-start catch-up) and periodically every `TASK_CHECK_INTERVAL_MINUTES`.

### AD-20: Configurable time rules & idempotent seeding
All thresholds live in `backend/config/rules.js` and environment variables. `backend/seed/seed.js` (`npm run seed`, optional `--reset`) deterministically upserts all collections including 10-day backdated activities.

### AD-21: Frontend libraries & code style
Tailwind CSS, Lucide icons, and custom CSS analytics visualizations (`OverviewCharts.jsx`), formatted with Prettier and checked by ESLint.

### AD-22: Hosting
MongoDB Atlas (database), Render Web Service (backend + Socket.IO; `/api/health` readiness endpoint, comma-separated CORS origins), and Cloudflare Pages (CRM + demo-site with `public/_redirects` SPA fallback).

### AD-23: Frontend HTTP client
Single `axiosClient.js` instance handling JWT header injection and centralized error message normalization.

### AD-24 & AD-25: API contract & module delivery
Every route, envelope, and permission matches [docs/api-contract.md](docs/api-contract.md) and [docs/MarketPulse.postman_collection.json](docs/MarketPulse.postman_collection.json).

### AD-26: Toggleable latency observability (production diagnostics)
Backend latency profiling lives in `backend/utils/latencyLogger.js` with thresholds configured in `backend/config/rules.js` and environment variables. It leaves API response bodies unchanged and logs no query values, tokens, emails, or PII.

- **Instrumented layers:** HTTP request middleware (`app.js`), Mongoose ops (`Query.exec`, `Aggregate.exec`, `Model.save`, `Model.insertMany` via `config/db.js`), `protect` auth middleware (`auth` span), `bcryptjs` (`auth.bcryptHash`, `auth.bcryptCompare`), intent scoring (`scoring.queueWait`, `scoring.calc`), MongoDB connection (`db.connect` / `db.connect.error`), and `taskDueSoon.job.js` (`job.taskDueSoon`).
- **Response headers (when enabled):** `X-Request-Id` and `Server-Timing: total;dur=..., db;dur=..., app;dur=...`.
- **Log events (single-line JSON):** `http.request`, `http.request.slow`, `http.request.aborted`, `db.query.slow`, `db.connect`, `db.connect.error`, `job.taskDueSoon`.
- **On/off controls (restart/redeploy after changing env vars):**
  - `LATENCY_LOGS_ENABLED` (default `true`): master switch. Set `false` to turn off all latency logs, `Server-Timing` / `X-Request-Id` headers, `AsyncLocalStorage` context, and Mongoose timing overhead.
  - `LOG_ALL_REQUESTS` (default `true` outside `NODE_ENV=test`): set `false` to keep slow/aborted/DB warnings active while suppressing normal `http.request` info logs.
  - `SLOW_REQUEST_MS` (default `500`): threshold for `http.request.slow` and slow `job.taskDueSoon` warnings.
  - `SLOW_DB_QUERY_MS` (default `100`): threshold for `db.query.slow` warnings.
- **Verification:** `backend/tests/latencyLogger.test.js` covers slow/normal HTTP logs, Mongoose instrumentation, and `enabled: false` disabling.

### AD-27: Client-side caching & real-time cache invalidation (TanStack Query + Socket.IO)
Server state uses TanStack Query as an in-memory SWR cache on the frontend paired with real-time Socket.IO invalidation from backend services.

- **In-memory cache & RBAC safety:** Cache lives strictly in memory (never persisted to `localStorage`/`sessionStorage`) and is cleared completely on logout or `401` responses to prevent cross-user or role-change data leakage.
- **Tiered `staleTime` policy (`gcTime`: 10 min):**
  - Static (`teams`, `users`): `5 min`
  - Catalog (`companies`, `contacts`, `campaigns`): `2 min`
  - Dynamic (`leads`, `tasks`, `activities`, `overview`, `notes`): `60 s`
- **Live notifications:** Notifications remain live via dedicated `notification:new` Socket.IO pushes and are never stale-cached or routed through `cache:invalidate`.
- **Socket.IO `cache:invalidate` protocol:** Authenticated sockets join the shared `authenticated` room alongside `user:<userId>`. After successful DB writes, backend services call `emitCacheInvalidation(resources, { entityId, userIds })` emitting `{ resources, entityId?, timestamp }` with zero PII or entity fields. The frontend batches incoming invalidations with a `150 ms` debounce (`frontend/src/lib/cacheInvalidation.js`).
- **Optimistic Kanban updates:** `LeadsPage.jsx` applies optimistic in-place drag/stage updates backed by a per-lead FIFO mutation queue with isolated rollback on failure.
- **Verification:** `backend/tests/cacheInvalidation.test.js` (Socket.IO auth, room targeting, deduplication, zero-PII contract, service emissions) and `frontend/src/lib/cache.test.js`.

### AD-28: Collaborative Git workflow & conflict prevention
MarketPulse is maintained by two developers who are new to Git, so repository workflow is structured to keep changes isolated, readable, and safe before reaching `main`.

- **Sync-first rule:** Before starting any task, pull the latest `origin/main` (`git pull --rebase origin main` on a clean working tree) so work never diverges silently from teammate commits.
- **Branch isolation & clean commits:** Perform non-trivial work on short-lived descriptive branches (`feat/...`, `fix/...`), merge cleanly into `main`, and keep `main` deploy-ready (Render + Cloudflare Pages auto-build from `main`). Destructive history rewrites (`git push --force`, `git reset --hard`) on `main` are prohibited.
- **Module & chokepoint ownership:** Partition concurrent tasks by app (`backend/`, `frontend/`, `demo-site/`) or feature module. Shared chokepoints (`frontend/src/App.jsx`, `frontend/src/index.css`, `backend/config/rules.js`, `backend/app.js`, `docs/api-contract.md`, `package*.json`) should only be modified sequentially after syncing.
- **Noise-free diffs:** Run Prettier (`npm run format`) and ESLint (`npm run lint`) in modified apps before committing, and never stage secrets (`.env`), build artifacts (`dist/`), or scratch folders (`temp/`).
- **Mandatory pre-push gate:** Every sync or merge into `main` must pass `backend/` lint + Jest tests, `frontend/` lint + Vite build, and `demo-site/` lint + Vite build.
- **Agent responsibility:** AI coding agents working from `AGENTS.md` proactively handle branch hygiene, safe syncs, formatting, conflict checks, and verification, and explain any manual Git steps in plain language.

## 6. Resolved Design Items
All open items from initial planning are resolved:
1. **API Contract & Postman Collection:** Finalized in [docs/api-contract.md](docs/api-contract.md) and [docs/MarketPulse.postman_collection.json](docs/MarketPulse.postman_collection.json).
2. **Application Workflow & UI Components:** Implemented across `frontend/src/pages/` and `demo-site/src/pages/` with React Router + SPA fallback (`_redirects`).
3. **Frontend Architecture:** Organized into `api/`, `components/`, `context/`, `hooks/`, `layouts/`, `pages/`, and `utils/`.
4. **Socket.IO Notification Design:** JWT handshake auth + `user:<userId>` room + `notification:new` push + MongoDB inbox (`GET /api/notifications`).
5. **Lead Stage Rules:** Non-terminal stages allow forward/backward moves; `Converted` and `Lost` require `Admin` to reopen.
6. **Database Models:** All 11 Mongoose schemas (`User`..`Notification`) implemented, indexed, and verified by `seed.js` (`syncIndexes()`) and Jest suites.
