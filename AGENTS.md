# AGENTS.md

Guidance for AI coding agents working in LaundriX. Read [rules.md](rules.md) too: it holds the non-negotiable rules.

## What this is
LaundriX is a laundry-management marketplace (students order, launderers fulfil, admins oversee). The goal is a real,
market-competitive SaaS, not a college demo: prefer dynamic/multi-tenant design over hardcoded assumptions, and favour
reliability, security, correct payments and polished UX.

## Stack
- **Backend** (`backend/`): Node 20, Express 4, Mongoose 8 / MongoDB, CommonJS. JWT in an httpOnly cookie. Razorpay payments. Winston logging.
- **Frontend** (`frontend/`): React + Vite (ESM), Chakra UI, Zustand (persisted to `sessionStorage`), axios (`withCredentials`).
- **Infra:** Docker Compose, GitHub Actions CI (lint + build + tests), backend on Vercel serverless.

## Commands
```bash
# backend
cd backend
npm test                 # Jest + supertest, in-memory MongoDB (mongodb-memory-server), --runInBand
npm run lint             # ESLint airbnb + prettier, --max-warnings 0
npm run lint:fix
npm run verify           # drives every role's flow against a running server
npm run seed:admin
npm run migrate:launderer-refs
npm run migrate:order-status    # report-only unless --yes

# frontend
cd frontend
npm run dev              # Vite
npm run lint             # --max-warnings 0
npm run build

# everything
docker compose up --build
```
Always run backend `npm test` and `npm run lint` (and the frontend lint/build if you touched it) before calling work done.

## Layout (backend)
`app.js` middleware order and routes · `server.js` boot · `config/db.js` cached Mongo connection ·
`models/` · `controllers/` (one per domain) · `routes/` · `middlewares/` (`authMiddleware.js`, `orderAccess.js`) ·
`utils/` · `scripts/` · `tests/` (one file per area, shared `helpers.js`).
Frontend: `src/pages`, `src/components`, `src/components/Store` (Zustand), `src/utils/apis.jsx` (all API calls).

## Docs to keep in step
`docs/ARCHITECTURE.md`, `docs/API.md`, `docs/ROADMAP.md`, `docs/ENVIRONMENT.md`, `docs/OPERATIONS.md`. If you change behaviour, an endpoint,
an env var or a roadmap item, update the matching doc in the same change.

## Code style
- Prettier: 2 spaces, single quotes, semicolons, `trailingComma: 'es5'`.
- Backend controllers: `try/catch`, log with `logger` (never `console.log`), return JSON `{ message }` on errors with the right status code.
- Comments explain **why** (past bug, security reason, trade-off), the way the existing code does. Do not narrate what the code does.
- Keep changes small and scoped. Do not refactor unrelated code.

## Not part of the product
- `interview-prep/` is the owner's personal study notes. Do not edit, refactor, lint or commit it unless asked.
- Untracked `.cph/` and `frontend/backend/` are stray folders. Leave them alone.
