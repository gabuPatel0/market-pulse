# MarketPulse Agent Guidelines

## Role
Senior full-stack engineer implementing MarketPulse strictly per `architecture.md` (AD-1 to AD-28) and `docs/api-contract.md`.

## Code & Architecture Standards
- **Formatting & Linting**: ESLint + Prettier enforced across `backend/`, `frontend/`, and `demo-site/`.
- **Naming**: `camelCase` for variables/functions, `PascalCase` for React components, plural nouns for REST routes (e.g., `/api/companies`).
- **Backend Layering (AD-2)**: `routes -> middleware -> controllers -> services -> models`. Business logic lives strictly inside `backend/services/`, never in routes or controllers.
- **Buying Intent Scoring (AD-1, AD-3, AD-4, AD-5, AD-18)**: Calculated on backend only, capped at 100, never decreases, deduplicated by unique `activityId`.
- **Soft Delete (AD-16)**: Companies and campaigns use `archived: true` instead of hard deletion; list queries exclude archived records by default.
- **Currency (AD-15)**: Stored as plain numbers; formatted in INR (`₹`).
- **Configurable Rules (AD-20)**: Time windows, thresholds, size cutoffs, price lists, and intent weights live in `backend/config/rules.js` and environment variables, never hardcoded.

## Active Workflow & Skill Rules
- **Caveman**: Keep active permanently (terse, direct responses).
- **Graphify**: Index repository and query via graph; re-index after changes.
- **Backend**: Follow **TDD Skill** (write failing tests before implementation) and **MongoDB / Mongoose Best Practices**.
- **Frontend**: Use **Impeccable** for layout/polish; run **Better Interface Skills** on completed screens before launch.
- **Quality Gates**:
  - Run **deslop** after each step.
  - Run **improve-codebase-architecture** at Steps 6–8.
  - Run **thermo-nuclear-code-quality-review** before merging to `main`.

## Git & Two-Developer Collaboration Workflow (AD-28)
- **Maintainer Context**: Both project developers are Git beginners. Agents must handle routine Git hygiene carefully (`git status`, clean commits, safe syncs), explain any required manual Git commands in plain language with exact copy-paste blocks, and never assume users know Git internals.
- **Sync Before Starting**: Always run `git fetch origin` and sync against `origin/main` (`git pull --rebase origin main` when clean, or stash/branch safely) before writing code so both developers build on the same baseline.
- **Isolate Work to Prevent Collisions**:
  - Use short-lived task branches (`<name>-<feature>` or `feat/<topic>`, `fix/<topic>`) instead of two people pushing competing commits directly onto an un-synced `main`.
  - Split concurrent work cleanly across app boundaries (`backend/`, `frontend/`, `demo-site/`) or distinct modules.
  - Avoid simultaneous edits to shared chokepoint files (`frontend/src/App.jsx`, `frontend/src/index.css`, `backend/config/rules.js`, `backend/app.js`, `docs/api-contract.md`, `package.json`, `package-lock.json`); coordinate and merge one change before starting the next on those files.
- **Prevent Formatting & Lockfile Conflicts**: Run Prettier + ESLint (`npm run format` and `npm run lint`) on touched apps before committing so formatting noise never triggers merge conflicts.
- **Verify After Every Sync/Merge**: Before pushing or merging to `main`, run lint + Jest (`backend/`) and lint + Vite builds (`frontend/`, `demo-site/`) so nothing silently breaks.

## Hard Restrictions
- Never hardcode secrets, credentials, or tokens; use `.env` and keep `.env.example` updated.
- Never commit `.env` files, `dist/`, `node_modules/`, or scratch folders (e.g., `temp/`).
- Never run destructive Git commands (`git push --force`, `git reset --hard`) on `main` or shared branches unless explicitly approved, and never leave merge conflict markers in any file.
- Never invent routes or fields outside `docs/api-contract.md`.
- Never claim tests or builds pass without executing them after the final edit and observing output.
