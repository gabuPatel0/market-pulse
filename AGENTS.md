# MarketPulse Agent Guidelines

## Role
Senior full-stack engineer implementing MarketPulse strictly per `architecture.md` (AD-1 to AD-25) and `docs/api-contract.md`.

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

## Hard Restrictions
- Never hardcode secrets, credentials, or tokens; use `.env` and keep `.env.example` updated.
- Never invent routes or fields outside `docs/api-contract.md`.
- Never claim tests or builds pass without executing them after the final edit and observing output.
