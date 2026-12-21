# MarketPulse API Contract

Base URL: `/api`

## Standard Response Envelopes

### Success
```json
{
  "success": true,
  "data": {},
  "message": "Descriptive message"
}
```

### Error
```json
{
  "success": false,
  "message": "Error summary",
  "errors": []
}
```

## Endpoints

### Step 1: Health Check

#### `GET /api/health`
Public endpoint reporting service and database status.

- **Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "db": "connected"
  },
  "message": "Service healthy"
}
```

---

### Step 2: Authentication, Approval & User Management

Sanitized user shape (never includes `passwordHash`):
```json
{
  "id": "65f1a2b3c4d5e6f7a8b9c0d1",
  "name": "Asha Rao",
  "email": "asha@acme.in",
  "role": "Sales Representative",
  "status": "active",
  "team": null,
  "createdAt": "2026-12-07T00:00:00.000Z",
  "updatedAt": "2026-12-07T00:00:00.000Z"
}
```

Valid roles: `"Admin"`, `"Sales Manager"`, `"Sales Representative"`, `"Marketing Manager"`.  
Valid statuses: `"pending"`, `"active"`, `"inactive"`.

#### `POST /api/auth/register`
Public self-registration. Creates a user with `status: "pending"` and `role: null`. Never returns `passwordHash` or a JWT.

- **Request Body**
```json
{
  "name": "Asha Rao",
  "email": "asha@acme.in",
  "password": "Password123!"
}
```
- **Response `201 Created`**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "...",
      "name": "Asha Rao",
      "email": "asha@acme.in",
      "role": null,
      "status": "pending",
      "team": null
    }
  },
  "message": "Registration submitted. Account awaiting Admin approval."
}
```
- **Errors**: `400` validation failure; `409` email already registered.

#### `POST /api/auth/login`
Public login. Rejects `pending` (`403`, `"Account awaiting Admin approval"`) and `inactive` (`403`, `"Account disabled"`) users.

- **Request Body**
```json
{
  "email": "asha@acme.in",
  "password": "Password123!"
}
```
- **Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "token": "<jwt>",
    "user": {
      "id": "...",
      "name": "Asha Rao",
      "email": "asha@acme.in",
      "role": "Sales Representative",
      "status": "active",
      "team": null
    }
  },
  "message": "Login successful"
}
```
- **Errors**: `400` missing credentials; `401` invalid email or password; `403` pending or inactive account.

#### `POST /api/auth/logout`
Protected (`Bearer <token>`). Confirms logout; client discards stored JWT and any auth cookie is cleared.

- **Response `200 OK`**
```json
{
  "success": true,
  "data": null,
  "message": "Logged out successfully"
}
```

#### `GET /api/auth/me`
Protected (`Bearer <token>`). Returns current authenticated active user profile.

- **Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "...",
      "name": "Asha Rao",
      "email": "asha@acme.in",
      "role": "Sales Representative",
      "status": "active",
      "team": null
    }
  },
  "message": "Profile retrieved"
}
```
- **Errors**: `401` missing/invalid/expired token or non-active account.

#### `PATCH /api/auth/me`
Protected (`Bearer <token>`). Updates current user's `name`. Rejects attempts to change `role` or `status` (`403`).

- **Request Body**
```json
{
  "name": "Asha K. Rao"
}
```
- **Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "...",
      "name": "Asha K. Rao",
      "email": "asha@acme.in",
      "role": "Sales Representative",
      "status": "active",
      "team": null
    }
  },
  "message": "Profile updated"
}
```
- **Errors**: `400` invalid name; `401` unauthorized; `403` self-escalation (`role` or `status` in body).

#### `PATCH /api/auth/change-password`
Protected (`Bearer <token>`). Verifies `currentPassword` and hashes `newPassword`.

- **Request Body**
```json
{
  "currentPassword": "Password123!",
  "newPassword": "NewPassword456!"
}
```
- **Response `200 OK`**
```json
{
  "success": true,
  "data": null,
  "message": "Password updated successfully"
}
```
- **Errors**: `400` validation error; `401` incorrect `currentPassword`.

#### `GET /api/users`
Protected (`Admin` only). Lists users with optional filters and pagination. Never exposes `passwordHash`.

- **Query Parameters**: `status` (`pending` | `active` | `inactive`), `role`, `search` (matches `name` or `email`), `page` (default `1`), `limit` (default `20`).
- **Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "users": [],
    "pagination": {
      "total": 0,
      "page": 1,
      "limit": 20,
      "pages": 1
    }
  },
  "message": "Users retrieved"
}
```
- **Errors**: `401` unauthorized; `403` caller is not `Admin`.

#### `PATCH /api/users/:id/approve`
Protected (`Admin` only). Assigns `role` and sets `status` (`"active"` or `"inactive"`). Blocks demoting/deactivating the sole active `Admin` (`400`).

- **Request Body**
```json
{
  "role": "Sales Representative",
  "status": "active"
}
```
- **Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "...",
      "name": "Asha Rao",
      "email": "asha@acme.in",
      "role": "Sales Representative",
      "status": "active",
      "team": null
    }
  },
  "message": "User updated"
}
```
- **Errors**: `400` invalid role/status or sole active Admin protection; `401` unauthorized; `403` caller is not `Admin`; `404` user not found.


---

### Step 3: Teams, Companies & Contacts

#### Teams (`/api/teams`)

##### `GET /api/teams`
Protected (`Admin`, `Sales Manager`, `Sales Representative`, `Marketing Manager`). Lists teams with populated `manager` (`id`, `name`, `email`, `role`), `members` array, and `memberCount`.

- **Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "teams": [
      {
        "id": "...",
        "name": "Enterprise West",
        "manager": { "id": "...", "name": "Vikram Mehta", "email": "vikram@marketpulse.in", "role": "Sales Manager" },
        "members": [{ "id": "...", "name": "Asha Rao", "email": "asha@marketpulse.in", "role": "Sales Representative" }],
        "memberCount": 1
      }
    ]
  },
  "message": "Teams retrieved"
}
```

##### `POST /api/teams`
Protected (`Admin` only). Validates `managerId` has role `"Sales Manager"` and `memberIds` have role `"Sales Representative"`; syncs `User.team` on manager and members.

- **Request Body**: `{ "name": "Enterprise West", "managerId": "...", "memberIds": ["..."] }`
- **Response `201 Created`**: `{ "success": true, "data": { "team": { ... } }, "message": "Team created" }`
- **Errors**: `400` validation/role mismatch; `401` unauthorized; `403` non-Admin; `409` duplicate team name or manager already assigned.

##### `PATCH /api/teams/:id`
Protected (`Admin` only). Updates `name`, `managerId`, or `memberIds` (atomically syncs `User.team` across added/removed manager and reps).

- **Request Body**: `{ "name"?: "...", "managerId"?: "...", "memberIds"?: ["..."] }`
- **Response `200 OK`**: `{ "success": true, "data": { "team": { ... } }, "message": "Team updated" }`
- **Errors**: `400` invalid role/input; `403` non-Admin; `404` team/user not found; `409` duplicate team name or manager conflict.

##### `DELETE /api/teams/:id`
Protected (`Admin` only). Deletes team and clears `User.team = null` on former manager and members.

- **Response `200 OK`**: `{ "success": true, "data": null, "message": "Team deleted" }`
- **Errors**: `403` non-Admin; `404` team not found.

---

#### Companies (`/api/companies`)

##### `GET /api/companies`
Protected (all active roles). Server-side pagination, search, filter, and sorting. Excludes `archived: true` by default (`archived=true` optional).

- **Query Parameters**:
  - `page` (default `1`), `limit` (default `20`)
  - `search` (matches `name`, `industry`, `city`)
  - `size` (`Small` | `Medium` | `Large`)
  - `industry` (exact or partial case-insensitive match)
  - `minIntentScore` (number `0–100`)
  - `sortBy` (`name` | `intentScore` | `employeeCount` | `createdAt`, default `createdAt`)
  - `order` (`asc` | `desc`, default `desc`)
- **Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "companies": [],
    "intentSummary": {
      "total": 0,
      "tiers": { "High": 0, "Medium": 0, "Low": 0 },
      "scoreBuckets": []
    },
    "pagination": { "total": 0, "page": 1, "limit": 20, "pages": 1 }
  },
  "message": "Companies retrieved"
}
```

##### `POST /api/companies`
Protected (`Admin`, `Sales Manager`, `Sales Representative`, `Marketing Manager`). Backend computes `size` from `employeeCount` via `config/rules.js` (`1–49` Small, `50–249` Medium, `250+` Large) and ignores any client-sent `size` or `intentScore`.

- **Request Body**: `{ "name": "Acme Tech", "industry": "SaaS", "website"?: "https://acme.in", "city"?: "Bengaluru", "country"?: "India", "employeeCount": 120 }`
- **Response `201 Created`**: `{ "success": true, "data": { "company": { ... } }, "message": "Company created" }`
- **Errors**: `400` validation error (`employeeCount < 1`, missing required fields).

##### `GET /api/companies/:id`
Protected (all active roles). Returns company details and linked `contacts` list.

- **Response `200 OK`**: `{ "success": true, "data": { "company": { ... }, "contacts": [] }, "message": "Company retrieved" }`
- **Errors**: `404` company not found.

##### `PATCH /api/companies/:id`
Protected (`Admin`, `Sales Manager`, `Sales Representative`, `Marketing Manager`). Updates editable fields; recalculates `size` automatically when `employeeCount` changes. Rejects direct edits to `size` or `intentScore` (`400`).

- **Response `200 OK`**: `{ "success": true, "data": { "company": { ... } }, "message": "Company updated" }`
- **Errors**: `400` direct `size`/`intentScore` edit or invalid input; `404` company not found.

##### `DELETE /api/companies/:id`
Protected (`Admin`, `Sales Manager`). Soft-archives company (`archived: true`) per AD-16; preserves contacts, activities, and history.

- **Response `200 OK`**: `{ "success": true, "data": { "company": { ... } }, "message": "Company archived" }`
- **Errors**: `403` role not permitted; `404` company not found.

---

#### Contacts (`/api/contacts`)

##### `GET /api/contacts`
Protected (all active roles). Server-side pagination (`page`, `limit`), `search` (`name`, `email`, `jobTitle`), and `companyId` filter. Excludes contacts belonging to archived companies unless `includeArchived=true`.

- **Response `200 OK`**: `{ "success": true, "data": { "contacts": [], "pagination": { "total": 0, "page": 1, "limit": 20, "pages": 1 } }, "message": "Contacts retrieved" }`

##### `POST /api/contacts`
Protected (`Admin`, `Sales Manager`, `Sales Representative`, `Marketing Manager`). Validates `company` exists and is not archived; enforces unique `email`.

- **Request Body**: `{ "company": "<companyId>", "name": "Priya Nair", "email": "priya@acme.in", "phone"?: "+91-9876543210", "jobTitle"?: "VP Operations" }`
- **Response `201 Created`**: `{ "success": true, "data": { "contact": { ... } }, "message": "Contact created" }`
- **Errors**: `400` archived company or validation failure; `404` company not found; `409` duplicate email.

##### `PATCH /api/contacts/:id`
Protected (`Admin`, `Sales Manager`, `Sales Representative`, `Marketing Manager`). Updates contact details; enforces unique `email` (`409`) and active target company if `company` changes.

- **Response `200 OK`**: `{ "success": true, "data": { "contact": { ... } }, "message": "Contact updated" }`

##### `DELETE /api/contacts/:id`
Protected (`Admin`, `Sales Manager`, `Sales Representative`). Hard-deletes contact per AD-16 (blocks with `400` when open leads reference this contact once Leads exist).

- **Response `200 OK`**: `{ "success": true, "data": null, "message": "Contact deleted" }`
- **Errors**: `400` open leads linked; `403` role not permitted; `404` contact not found.


---

### Step 4: Leads Pipeline & Notes Timeline

#### Leads (`/api/leads`)

Role visibility enforced on all lead reads/updates:
- `Admin` & `Marketing Manager`: all leads.
- `Sales Manager`: leads assigned to self or any `Sales Representative` in their `Team`.
- `Sales Representative`: leads where `assignedTo === currentUser.id`.

Allowed stages (`AD-6`): `"New"`, `"Contacted"`, `"Qualified"`, `"Proposal"`, `"Negotiation"`, `"Converted"`, `"Lost"`.  
Terminal stages: `"Converted"`, `"Lost"` (cannot transition unless reopened by `Admin`).

##### `GET /api/leads`
Protected (all active roles). Server-side pagination, role-scoped filtering, and sorting.

- **Query Parameters**:
  - `page` (default `1`), `limit` (default `20`)
  - `stage` (one of the 7 stages)
  - `companyId`, `assignedTo`
  - `search` (matches `title`)
  - `sortBy` (`createdAt` | `estimatedValue` | `updatedAt`, default `createdAt`)
  - `order` (`asc` | `desc`, default `desc`)
- **Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "leads": [],
    "openPipelineValue": 0,
    "stageSummary": [],
    "pagination": { "total": 0, "page": 1, "limit": 20, "pages": 1 }
  },
  "message": "Leads retrieved"
}
```

##### `POST /api/leads`
Protected (`Admin`, `Sales Manager`, `Sales Representative`).

- **Request Body**: `{ "company": "<companyId>", "contact"?: "<contactId>", "assignedTo"?: "<userId>", "campaign"?: "<campaignId>", "title": "ERP Rollout", "stage"?: "New", "estimatedValue"?: 150000, "source"?: "Manual" }`
- **Rules**:
  - `company` must exist and not be `archived`; if `contact` is provided, `contact.company` must match `company`.
  - If `estimatedValue` is omitted, auto-fills `defaultPriceListINR[company.size]` (`Small: 50000`, `Medium: 150000`, `Large: 400000`) with `valueManuallyAdjusted: false`; if provided, sets `valueManuallyAdjusted: true`.
  - Defaults `assignedTo` to caller (`Sales Representative` always defaults/scoping to self).
  - Initializes `stageHistory` with `{ stage: initialStage, changedBy: req.user.id, changedAt }`.
- **Response `201 Created`**: `{ "success": true, "data": { "lead": { ... } }, "message": "Lead created" }`
- **Errors**: `400` archived company, contact/company mismatch, invalid stage/value; `403` role not permitted; `404` company/contact/assignee not found.

##### `GET /api/leads/:id`
Protected (within role visibility scope). Returns populated lead (`company`, `contact`, `assignedTo`, `campaign`, `stageHistory.changedBy`) and linked `notes`.

- **Response `200 OK`**: `{ "success": true, "data": { "lead": { ... }, "notes": [] }, "message": "Lead retrieved" }`
- **Errors**: `403` outside role scope; `404` lead not found.

##### `PATCH /api/leads/:id`
Protected (`Admin`, `Sales Manager`, `Sales Representative` — within visibility scope). Updates `title`, `contact`, `assignedTo`, `estimatedValue` (sets `valueManuallyAdjusted: true`), or `stage`.

- **Rules**: Terminal stages (`Converted`, `Lost`) reject stage changes with `400` unless caller is `Admin`. Every stage change appends to `stageHistory`.
- **Response `200 OK`**: `{ "success": true, "data": { "lead": { ... } }, "message": "Lead updated" }`

##### `DELETE /api/leads/:id`
Protected (`Admin`, `Sales Manager` — within visibility scope). Deletes lead and cleans up orphaned lead-only notes (`company: null, contact: null`).

- **Response `200 OK`**: `{ "success": true, "data": null, "message": "Lead deleted" }`

---

#### Notes (`/api/notes`)

##### `GET /api/notes`
Protected (all active roles). Sorted newest-first (`createdAt: -1`).

- **Query Parameters**: `companyId`, `leadId`, `contactId`, `type` (`note` | `call` | `email` | `meeting`), `page` (default `1`), `limit` (default `20`).
- **Response `200 OK`**: `{ "success": true, "data": { "notes": [], "pagination": { "total": 0, "page": 1, "limit": 20, "pages": 1 } }, "message": "Notes retrieved" }`

##### `POST /api/notes`
Protected (all active roles). Body: `{ "company"?: "<companyId>", "lead"?: "<leadId>", "contact"?: "<contactId>", "type": "call", "text": "Discussed pricing" }`.

- **Rules**: At least one target (`company`, `lead`, or `contact`) required (`400`). When `lead` is provided, backend auto-attaches `lead.company` (and `lead.contact` if present and not overridden) so the note appears on the Company timeline automatically.
- **Response `201 Created`**: `{ "success": true, "data": { "note": { ... } }, "message": "Note created" }`

##### `DELETE /api/notes/:id`
Protected (note author or `Admin`).

- **Response `200 OK`**: `{ "success": true, "data": null, "message": "Note deleted" }`
- **Errors**: `403` not author and not `Admin`; `404` note not found.


---

### Step 5: Demo Website & Activity Tracking

#### Public Tracking Endpoints (`/api/activities` — No JWT, CORS allowed for `DEMO_SITE_URL`)

Valid `type` values: `"homepage_visit"`, `"product_visit"`, `"pricing_visit"`, `"brochure_download"`, `"contact_form"`.

##### `POST /api/activities/track`
Public. Records a visitor activity event from `demo-site/`, deduplicates by `activityId` (AD-5), and identifies/attributes `Contact` & active `Company` (AD-17).

- **Request Body**
```json
{
  "activityId": "uuid-or-unique-event-id",
  "type": "pricing_visit",
  "sessionId": "sess_...",
  "anonymousVisitorId": "anon_...",
  "email": "priya@acme.in",
  "campaignTag": "q1-erp-launch",
  "pageUrl": "/pricing",
  "metadata": { "plan": "Medium" },
  "occurredAt": "2026-12-07T00:00:00.000Z"
}
```
- **Deduplication (`200 OK`)**: If `activityId` already exists:
```json
{
  "success": true,
  "data": { "deduplicated": true },
  "message": "Activity already recorded"
}
```
- **Response `201 Created`**:
```json
{
  "success": true,
  "data": {
    "activity": {
      "id": "...",
      "activityId": "...",
      "company": "...",
      "contact": "...",
      "campaignTag": "q1-erp-launch",
      "anonymousVisitorId": "anon_...",
      "type": "pricing_visit",
      "sessionId": "sess_...",
      "pageUrl": "/pricing",
      "metadata": {},
      "occurredAt": "2026-12-07T00:00:00.000Z",
      "pointsAwarded": 0
    },
    "identified": true
  },
  "message": "Activity tracked"
}
```
- **Errors**: `400` invalid `type` or missing `activityId`/`sessionId`/`anonymousVisitorId`.

##### `POST /api/activities/identify`
Public. Links a work `email` to an active `Contact` & `Company` and retroactively attributes earlier anonymous activities sharing `sessionId` or `anonymousVisitorId`.

- **Request Body**: `{ "email": "priya@acme.in", "sessionId": "sess_...", "anonymousVisitorId": "anon_..." }`
- **Response `200 OK`**:
```json
{
  "success": true,
  "data": {
    "identified": true,
    "contactName": "Priya Nair",
    "companyName": "Acme India"
  },
  "message": "Visitor identified"
}
```
- If email does not match any active Contact: `{ "success": true, "data": { "identified": false }, "message": "Visitor remains anonymous" }`.

---

#### Protected CRM Activity Endpoints (JWT Required, All Active Roles)

##### `GET /api/activities`
Protected. Lists tracked activities sorted newest-first (`occurredAt: -1`).

- **Query Parameters**: `page` (default `1`), `limit` (default `20`), `companyId`, `contactId`, `type`, `identifiedOnly` (`true` | `false`), `campaignTag`.
- **Response `200 OK`**: `{ "success": true, "data": { "activities": [], "pagination": { "total": 0, "page": 1, "limit": 20, "pages": 1 } }, "message": "Activities retrieved" }`

##### `GET /api/companies/:id/activities`
Protected. Paginated chronological activity feed for a single company, populating `contact` (`name`, `email`, `jobTitle`) and `pointsAwarded`.

- **Query Parameters**: `page` (default `1`), `limit` (default `20`), `type`.
- **Response `200 OK`**: `{ "success": true, "data": { "activities": [], "pagination": { "total": 0, "page": 1, "limit": 20, "pages": 1 } }, "message": "Company activities retrieved" }`
- **Errors**: `404` company not found.


---

### Step 6: Buying Intent Scoring Engine

#### Scoring Rules (`backend/config/rules.js`)
- `homepage_visit`: `+5` (scored at most once per `sessionId`)
- `product_visit`: `+10` (scored at most once per `sessionId`)
- `pricing_visit`: `+20` (scored at most once per `sessionId`)
- `brochure_download`: `+15`
- `contact_form`: `+30`
- **Per-Session Page-View Deduplication**: Page-visit types (`homepage_visit`, `product_visit`, `pricing_visit`) award points at most once per `(sessionId, type)` within the 30-minute tracker session (`SESSION_TIMEOUT_MINUTES`). Reloading or revisiting the same page type in the same session awards `0` points (`pointsAwarded: 0`); `demo-site/` tracker also skips re-sending already-visited page-view types for the active `sessionId`. Explicit conversion actions (`brochure_download`, `contact_form`) score per event, and a new `sessionId` scores page-view types again.
- `repeatVisitBonus`: `+10` awarded **once per company** when the company has `3+` distinct `sessionId` visits within a rolling `7-day` window (`VISIT_WINDOW_DAYS=7`, `REPEAT_VISIT_THRESHOLD=3`, evaluated relative to latest activity `occurredAt`).
- **Normalization & Monotonicity (`AD-3`, `AD-18`)**: `intentScore = Math.max(previousScore, Math.min(100, rawTotal))`. Score is capped at `100` and never decreases.
- **Intent Tiers**: `Low` (`0–39`), `Medium` (`40–69`), `High` (`70–100`).
- **High-Intent Trigger (`AD-18`, `AD-19`)**: Crossing `>= 70` for the first time atomically sets `highIntentNotified: true` once and fires `notificationHook.onHighIntentCompany(company)`.

#### Company Payload & Filter Additions
All Company objects returned by `GET /api/companies`, `GET /api/companies/:id`, `POST /api/companies`, and `PATCH /api/companies/:id` include:
```json
{
  "intentScore": 80,
  "intentTier": "High",
  "scoreBreakdown": {
    "homepage_visit": 5,
    "product_visit": 10,
    "pricing_visit": 20,
    "brochure_download": 15,
    "contact_form": 30,
    "repeat_visit_bonus": 0,
    "rawTotal": 80
  },
  "highIntentNotified": true
}
```
`GET /api/companies` also accepts `maxIntentScore` alongside `minIntentScore` for tier range filtering (`Low` `0–39`, `Medium` `40–69`, `High` `70–100`).

#### `POST /api/companies/:id/recalculate-score`
Protected (`Admin`, `Sales Manager`). Recomputes company intent score from tracked `Activity` records.

- **Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "intentScore": 80,
    "tier": "High",
    "scoreBreakdown": {
      "homepage_visit": 5,
      "product_visit": 10,
      "pricing_visit": 20,
      "brochure_download": 15,
      "contact_form": 30,
      "repeat_visit_bonus": 0,
      "rawTotal": 80
    },
    "repeatBonusAwarded": false,
    "highIntentTriggered": true
  },
  "message": "Intent score recalculated"
}
```
- **Errors**: `403` role not permitted; `404` company not found.


---

### Step 7: Marketing Campaigns & Attribution

Valid statuses: `"draft"`, `"active"`, `"paused"`, `"completed"`.  
Valid `targetCompanySize`: `"Small"`, `"Medium"`, `"Large"`.

#### `GET /api/campaigns`
Protected (all active roles). Server-side pagination, filtering, and computed enquiry goal metrics. Excludes `archived: true` by default.

- **Query Parameters**: `page` (default `1`), `limit` (default `20`), `status`, `targetCompanySize`, `search` (matches `name` or `campaignTag`).
- **Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "campaigns": [
      {
        "id": "...",
        "name": "Q1 Manufacturing ERP Push",
        "campaignTag": "q1-mfg-erp",
        "goalEnquiries": 10,
        "targetCompanySize": "Medium",
        "startDate": "2026-12-01T00:00:00.000Z",
        "endDate": "2027-01-31T00:00:00.000Z",
        "status": "active",
        "targetReachedNotified": false,
        "archived": false,
        "enquiriesCount": 3,
        "progressPercent": 30,
        "targetedCompaniesCount": 8,
        "demoSiteUrl": "http://localhost:5174?campaign=q1-mfg-erp"
      }
    ],
    "pagination": { "total": 1, "page": 1, "limit": 20, "pages": 1 }
  },
  "message": "Campaigns retrieved"
}
```

#### `POST /api/campaigns`
Protected (`Admin`, `Marketing Manager`). Creates campaign and optionally links initial `companyIds` into `CampaignAccount`.

- **Request Body**: `{ "name": "...", "campaignTag": "q1-mfg-erp", "goalEnquiries": 10, "targetCompanySize": "Medium", "startDate": "2026-12-01", "endDate": "2027-01-31", "status"?: "active", "companyIds"?: ["..."] }`
- **Response `201 Created`**: `{ "success": true, "data": { "campaign": { ... } }, "message": "Campaign created" }`
- **Errors**: `400` invalid dates (`endDate < startDate`), `goalEnquiries < 1`, or validation failure; `403` role not permitted; `409` duplicate `campaignTag`.

#### `GET /api/campaigns/:id`
Protected (all active roles). Returns campaign details, populated `targetedCompanies`, `stats` (`totalVisits`, `brochureDownloads`, `enquiriesCount`), attributed `leads`, and `demoSiteUrl`.

- **Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "campaign": { ... },
    "targetedCompanies": [],
    "stats": { "totalVisits": 0, "brochureDownloads": 0, "enquiriesCount": 0 },
    "leads": [],
    "demoSiteUrl": "http://localhost:5174?campaign=q1-mfg-erp"
  },
  "message": "Campaign retrieved"
}
```
- **Errors**: `404` campaign not found.

#### `PATCH /api/campaigns/:id`
Protected (`Admin`, `Marketing Manager`). Updates editable fields (`name`, `goalEnquiries`, `targetCompanySize`, `startDate`, `endDate`, `status`, `campaignTag`). Rejects `campaignTag` change (`400`) once any activity is attributed to preserve attribution integrity.

- **Response `200 OK`**: `{ "success": true, "data": { "campaign": { ... } }, "message": "Campaign updated" }`

#### `DELETE /api/campaigns/:id`
Protected (`Admin`, `Marketing Manager`). Soft-archives campaign (`archived: true`) per AD-16; preserves `CampaignAccount` links, activities, and leads.

- **Response `200 OK`**: `{ "success": true, "data": { "campaign": { ... } }, "message": "Campaign archived" }`

#### `POST /api/campaigns/:id/accounts`
Protected (`Admin`, `Marketing Manager`). Bulk-links active companies (`{ companyIds: [...] }`) or all active companies matching `targetCompanySize` (`{ addAllMatchingSize: true }`), ignoring duplicates.

- **Response `200 OK`**: `{ "success": true, "data": { "addedCount": 4, "targetedCompanies": [] }, "message": "Target accounts updated" }`

#### `DELETE /api/campaigns/:id/accounts/:companyId`
Protected (`Admin`, `Marketing Manager`). Removes a company from the campaign's target list.

- **Response `200 OK`**: `{ "success": true, "data": null, "message": "Target company removed" }`


---

### Step 8: Tasks, Real-Time Notifications & Socket.IO

#### Tasks (`/api/tasks`)

Valid statuses: `"pending"`, `"in_progress"`, `"completed"`.

Role-based visibility:
- `Admin` & `Marketing Manager`: all tasks.
- `Sales Manager`: tasks assigned to or created by self or team representatives.
- `Sales Representative`: tasks where `assignedTo === currentUser.id` or `createdBy === currentUser.id`.

##### `GET /api/tasks`
Protected (all active roles). Sorted by `dueDate: 1` (earliest due first).

- **Query Parameters**: `page` (default `1`), `limit` (default `20`), `status`, `companyId`, `leadId`, `assignedTo`, `overdue` (`true` | `false`).
- **Response `200 OK`**:
```json
{
  "success": true,
  "data": {
    "tasks": [],
    "pagination": { "total": 0, "page": 1, "limit": 20, "pages": 1 }
  },
  "message": "Tasks retrieved"
}
```

##### `POST /api/tasks`
Protected (all active roles). Body: `{ "title": "Follow up pricing", "assignedTo": "<userId>", "company"?: "<companyId>", "lead"?: "<leadId>", "dueDate": "2026-12-08T10:00:00.000Z", "status"?: "pending" }`. Sets `createdBy: req.user.id`.

- **Response `201 Created`**: `{ "success": true, "data": { "task": { ... } }, "message": "Task created" }`
- **Errors**: `400` invalid `dueDate` or inactive `assignedTo`; `404` target user/company/lead not found.

##### `PATCH /api/tasks/:id`
Protected (`assignedTo`, `createdBy`, team `Sales Manager`, or `Admin`). Updates `title`, `assignedTo`, `dueDate`, or `status`.

- **Response `200 OK`**: `{ "success": true, "data": { "task": { ... } }, "message": "Task updated" }`
- **Errors**: `403` outside permission scope; `404` task not found.

##### `DELETE /api/tasks/:id`
Protected (`createdBy`, `Sales Manager` of team, or `Admin`). Hard-deletes task per AD-16.

- **Response `200 OK`**: `{ "success": true, "data": null, "message": "Task deleted" }`

---

#### Notifications (`/api/notifications`)

##### `GET /api/notifications`
Protected. Lists current user's notifications (`recipient: req.user.id`) sorted newest-first (`createdAt: -1`).

- **Query Parameters**: `page` (default `1`), `limit` (default `20`).
- **Response `200 OK`**
```json
{
  "success": true,
  "data": {
    "notifications": [],
    "unreadCount": 0,
    "pagination": { "total": 0, "page": 1, "limit": 20, "pages": 1 }
  },
  "message": "Notifications retrieved"
}
```

##### `PATCH /api/notifications/:id/read`
Protected (recipient only). Marks single notification `isRead: true`.

- **Response `200 OK`**: `{ "success": true, "data": { "notification": { ... } }, "message": "Notification marked as read" }`
- **Errors**: `403` not recipient; `404` notification not found.

##### `PATCH /api/notifications/read-all`
Protected. Marks all unread notifications for current user as `isRead: true`.

- **Response `200 OK`**: `{ "success": true, "data": { "modifiedCount": 0 }, "message": "All notifications marked as read" }`

---

#### Socket.IO Contract & Triggers (`AD-19`, `AD-27`)
- **Handshake Auth**: Client passes JWT via `auth: { token }`. Server verifies JWT, confirms active user, and joins rooms `user:<userId>` and `authenticated`. Unauthenticated or inactive connections are rejected.
- **Server-to-Client Event (`notification:new`)**: Emits the saved serialized `Notification` document to `user:<userId>`.
- **Server-to-Client Event (`cache:invalidate`)**: Broadcast to `authenticated` (or targeted `user:<userId>` rooms when `userIds` is specified) after successful backend writes. Contains zero PII or entity fields:
```json
{
  "resources": ["leads", "companies", "overview"],
  "entityId": "65f1a2b3c4d5e6f7a8b9c0d1",
  "timestamp": "2026-12-21T05:45:00.000Z"
}
```
  - `entityId` is optional and omitted when not scoped to a single entity.
  - **Valid `resources`**: `"leads"`, `"companies"`, `"contacts"`, `"campaigns"`, `"tasks"`, `"activities"`, `"teams"`, `"users"`, `"notes"`, `"overview"`.
  - **Mutation-to-resource invalidation map** (notifications stay dedicated to `notification:new` and never emit `cache:invalidate`):
    - Companies (`create`, `update`, `archive`): `["companies", "overview"]` + `entityId`
    - Intent scoring (score persisted): `["companies", "overview"]` + `entityId`
    - Activities (non-deduplicated `track`, matched `identify`): `["activities", "companies", "campaigns", "overview"]`
    - Contacts (`create`, `update`, `delete`): `["contacts", "companies"]` + `entityId`
    - Leads (`create`, `update`, `delete`): `["leads", "companies", "overview"]` + `entityId`
    - Notes (`create`, `delete`): `["notes", "leads", "companies"]`
    - Tasks (`create`, `update`, `delete`): `["tasks", "overview"]` + `entityId`
    - Campaigns (`create`, `update`, `archive`, `addTargets`, `removeTarget`): `["campaigns", "overview"]` + `entityId`
    - Teams (`create`, `update`, `delete`, member/manager clear): `["teams", "users"]`
    - Users (`approve` / role / status updates): `["users", "teams"]`
    - Auth (`register`, `updateMe`): `["users"]`
- **Notification Triggers (Persisted + Socket.IO)**:
  1. `high_intent`: Company `intentScore` first reaches `>= 70` -> notifies company's active lead owner(s) and their `Sales Manager`(s) (falls back to active `Admin`s if unassigned).
  2. `lead_assigned`: Lead created or reassigned to another user -> notifies `lead.assignedTo`.
  3. `lead_status_changed`: Lead `stage` changes -> notifies `lead.assignedTo` (if changed by someone else), and if changed by a `Sales Representative`, also notifies their team's `Sales Manager`.
  4. `campaign_target_reached`: Campaign `enquiriesCount` first reaches `goalEnquiries` -> notifies `campaign.createdBy`.
  5. `task_due_soon`: Scheduled job checks `status !== "completed"`, `dueSoonNotified: false`, and `dueDate` within `[now, now + TASK_DUE_SOON_HOURS]` (`24h` default). Sets `dueSoonNotified: true` and notifies `task.assignedTo` once (also runs immediately on server boot).
