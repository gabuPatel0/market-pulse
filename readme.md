# MarketPulse

B2B sales and marketing intelligence platform built on the MERN stack with real-time buying intent scoring, campaign attribution, pipeline management, and live Socket.IO notifications.

## Project Overview
MarketPulse centralizes B2B accounts, contacts, and leads, tracks visitor activity on an accompanying ERP demo website (`demo-site/`), computes backend buying-intent scores (`0–100`), attributes marketing campaigns, and surfaces live KPIs, charts, tasks, and alerts for four operational roles: `Admin`, `Sales Manager`, `Sales Representative`, and `Marketing Manager`.

The repository contains three applications:
- `backend/`: Express REST API, Mongoose models, buying intent scoring engine, due-soon task scheduler, and Socket.IO server.
- `frontend/`: React + Tailwind CSS + Recharts CRM and analytics dashboard.
- `demo-site/`: Public NovaERP vendor site with tracking script (`src/tracker/tracker.js`) sending telemetry to MarketPulse.

## Features
1. **Authentication & RBAC:** Registration (`pending` until Admin approval), bcrypt password hashing, JWT bearer auth, password change, and role/team scoping.
2. **Teams, Companies & Contacts:** Auto-sized companies (`Small`, `Medium`, `Large`), soft-archive support (`archived: true`), and work-email contacts.
3. **Leads Pipeline & Notes Timeline:** 7 lead stages (`New`, `Contacted`, `Qualified`, `Proposal`, `Negotiation`, `Converted`, `Lost`), INR default pricing by company size (`₹50,000` / `₹1,50,000` / `₹4,00,000`), `stageHistory`, and multi-type notes (`note`, `call`, `email`, `meeting`).
4. **Website Activity Tracking:** Public `/api/activities/track` and `/api/activities/identify` endpoints deduplicated by unique `activityId`, with retroactive session attribution.
5. **Buying Intent Scoring:** Backend-only scoring (`0–100`, monotonic, per-session page-view deduplication, configurable `7-day` / `3-session` repeat-visit bonus).
6. **Campaign Management:** Campaign tracking links (`?campaign=<tag>`), target account linking, and live enquiry progress bars.
7. **Tasks & Real-Time Notifications:** Due-soon background check (`24h` window + server boot catch-up) and live Socket.IO `notification:new` events.
8. **Analytics Dashboard:** Real MongoDB KPIs, Recharts stage/intent visualizations, overdue follow-ups, and active campaign tracking.

### Buying intent scoring
| Activity | Points |
| --- | --- |
| Homepage visit | +5 (once per session) |
| Product page visit | +10 (once per session) |
| Pricing page visit | +20 (once per session) |
| Brochure download | +15 |
| Contact form submission | +30 |
| Repeated visits (3+ distinct sessions within 7 days, awarded once) | +10 |

Scores are capped at `100` and never decrease. Tiers: **Low** (`0–39`), **Medium** (`40–69`), **High** (`70–100`). Full architectural reasoning is in [architecture.md](architecture.md).

## Tech Stack
| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, Tailwind CSS, React Router, Axios, Recharts |
| Backend | Node.js >=20, Express 4, Socket.IO |
| Database | MongoDB with Mongoose 8 |
| Auth & Security | JWT, bcryptjs, Helmet, CORS |
| Tooling | Jest, Supertest, ESLint, Prettier, Postman |
| Hosting | MongoDB Atlas, Render (backend), Cloudflare Pages (frontends + SPA `_redirects`) |

## Diagrams

### 1. System architecture
```mermaid
flowchart LR
    subgraph Browser
        FE["Platform frontend<br/>React + Tailwind + Recharts"]
        DEMO["Demo website<br/>NovaERP + tracking script"]
    end
    subgraph Render["Backend (Node.js + Express)"]
        API["REST API<br/>routes - middleware - controllers - services"]
        SOCK["Socket.IO server"]
        JOB["Scheduled job<br/>task due soon"]
    end
    DB[("MongoDB Atlas<br/>via Mongoose")]
    FE -- "HTTP / Axios + JWT" --> API
    DEMO -- "activity events" --> API
    API --> DB
    JOB --> DB
    SOCK -. "real-time notifications" .-> FE
    API --> SOCK
    JOB --> SOCK
```

### 2. Backend request flow
```mermaid
sequenceDiagram
    participant C as Client
    participant R as Route
    participant M as Middleware
    participant K as Controller
    participant S as Service
    participant D as Model / MongoDB
    C->>R: HTTP request
    R->>M: check JWT, role, team or own rule
    M->>K: allowed
    K->>S: validated input
    S->>D: query or update
    D-->>S: data
    S-->>K: result
    K-->>C: JSON response (errors go to central errorHandler)
```

### 3. Lead stages
Lead stages support forward and backward pipeline transitions; terminal stages (`Converted`, `Lost`) can only be reopened by an `Admin`.
```mermaid
stateDiagram-v2
    [*] --> New
    New --> Contacted
    Contacted --> Qualified
    Qualified --> Proposal
    Proposal --> Negotiation
    Negotiation --> Converted
    New --> Lost
    Contacted --> Lost
    Qualified --> Lost
    Proposal --> Lost
    Negotiation --> Lost
    Converted --> [*]
    Lost --> [*]
```

## Prerequisites
- **Node.js** `>= 20.0.0` (`engines` enforced in `backend/package.json`) and **npm**
- **MongoDB** (local `mongod` instance or MongoDB Atlas cluster connection string)

## Installation
Install dependencies in each app directory:
```bash
cd backend && npm install
cd ../frontend && npm install
cd ../demo-site && npm install
```

## Environment Variables
Copy each `.env.example` to `.env` before starting and never commit `.env` files:
- **`backend/.env.example`**:
  - `PORT=5000`
  - `MONGO_URI` — MongoDB connection URI
  - `JWT_SECRET` — Strong random signing secret
  - `JWT_EXPIRES_IN=7d`
  - `CLIENT_URL` — Comma-separated allowed CRM frontend origin(s)
  - `DEMO_SITE_URL` — Comma-separated allowed demo-site origin(s)
  - `VISIT_WINDOW_DAYS=7`, `REPEAT_VISIT_THRESHOLD=3`, `SESSION_TIMEOUT_MINUTES=30`
  - `TASK_DUE_SOON_HOURS=24`, `TASK_CHECK_INTERVAL_MINUTES=5`
  - `SEED_USER_PASSWORD` — Password used by `npm run seed` for seeded demo accounts (minimum 6 chars)
- **`frontend/.env.example`**:
  - `VITE_API_URL=http://localhost:5000/api`
- **`demo-site/.env.example`**:
  - `VITE_API_URL=http://localhost:5000/api`
  - `VITE_SESSION_TIMEOUT_MINUTES=30`

## Running the Application

### 1. Seed Sample Data (Idempotent)
Set `SEED_USER_PASSWORD` in `backend/.env` (or export it in your shell), then seed users, teams, companies, contacts, 10-day backdated activities, leads, notes, campaigns, tasks, and notifications:
```bash
cd backend
npm run seed          # safe to run repeatedly; zero duplicates
npm run seed -- --reset   # optional clean wipe before seeding
```

Seeded accounts (all use your configured `SEED_USER_PASSWORD`):
| Role | Email | Status |
| --- | --- | --- |
| `Admin` | `admin@marketpulse.in` | `active` |
| `Sales Manager` | `rahul.sharma@marketpulse.in` | `active` (manages `Enterprise & Growth Sales`) |
| `Sales Representative` | `kiran.nair@marketpulse.in` | `active` |
| `Sales Representative` | `ananya.joshi@marketpulse.in` | `active` |
| `Marketing Manager` | `tanya.sen@marketpulse.in` | `active` |
| Unassigned (`pending`) | `kavya.menon@marketpulse.in` | `pending` (for Admin approval walkthrough) |

### 2. Start Services Locally
```bash
# Terminal 1: Backend API + Socket.IO (port 5000)
cd backend && npm run dev

# Terminal 2: CRM Platform Frontend (port 5173)
cd frontend && npm run dev

# Terminal 3: NovaERP Demo Website (port 5174)
cd demo-site && npm run dev
```

### 3. Tests, Linting & Builds
```bash
cd backend && npm run lint && npm test
cd ../frontend && npm run lint && npm run build
cd ../demo-site && npm run lint && npm run build
```

## API Overview
Full request/response envelopes, filters, validation rules, and Socket.IO payloads are specified in [docs/api-contract.md](docs/api-contract.md) and bundled in [docs/MarketPulse.postman_collection.json](docs/MarketPulse.postman_collection.json):
- **Health:** `GET /api/health`
- **Auth & Users:** `/api/auth/*`, `GET /api/users`, `PATCH /api/users/:id/approve`
- **Teams, Companies & Contacts:** `/api/teams`, `/api/companies`, `/api/companies/:id/recalculate-score`, `/api/companies/:id/activities`, `/api/contacts`
- **Leads & Notes:** `/api/leads`, `/api/notes`
- **Activities & Tracking:** `POST /api/activities/track` (public), `POST /api/activities/identify` (public), `GET /api/activities`
- **Campaigns:** `/api/campaigns`, `/api/campaigns/:id/accounts`
- **Tasks & Notifications:** `/api/tasks`, `/api/notifications`, plus Socket.IO `notification:new`

## Development Conventions
- Backend layering (`AGENTS.md`): `routes -> middleware -> controllers -> services -> models`. Business logic stays inside `backend/services/`.
- Buying intent scoring is backend-only, monotonic (`Math.max`), capped at `100`, and deduplicated by `activityId` and per-session page-visit type.
- Companies and campaigns use soft archiving (`archived: true`); monetary values are stored numerically and formatted in INR (`₹`).
- ESLint + Prettier formatting across `backend/`, `frontend/`, and `demo-site/`.

## Database Overview
Eleven Mongoose models in `backend/models/` with validated references and compound indexes synced via `seed.js`: `User`, `Team`, `Company`, `Contact`, `Campaign`, `CampaignAccount`, `Activity`, `Lead`, `Note`, `Task`, and `Notification`.

## Current Status
**Complete.** All 10 implementation steps—including idempotent seeding, E2E Socket.IO verification, Render/Cloudflare deployment prep (`engines`, multi-origin CORS, SPA `_redirects`), Postman collection, unit/integration suite, and production builds—are implemented and verified.
