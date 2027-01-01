# Development guide

## Project layout

```
Laundryx/
├── backend/
│   ├── server.js              # app wiring: middleware, routes, error handler, export
│   ├── config/db.js           # Mongo connection (cached, serverless-safe)
│   ├── models/                # User, Order, CatalogItem, Setting, Review,
│   │                          # Notification, Coupon, WebhookEvent
│   ├── controllers/           # one per domain (auth, student/launderer orders,
│   │                          #   catalog, setting, admin, review, razorpay, notification)
│   ├── routes/                # express routers, mounted in server.js
│   ├── middlewares/           # verifyUser / verifyStudentDetails / verifyLaunderer / verifyAdmin
│   ├── utils/                 # logger (winston), auth helpers
│   ├── scripts/seedAdmin.js   # `npm run seed:admin`
│   ├── scripts/seedData.js    # `npm run seed:data` (small demo set)
│   ├── scripts/seedDemoBulk.js # `npm run seed:demo` (12 launderers, 90 students, ~585 orders; dry run unless `--yes`)
│   └── views/                 # EJS reset-password page
├── frontend/
│   └── src/
│       ├── pages/             # LandingPage, Login, Signup, CheckoutPage,
│       │                      #   DashBoard/{Student,Launderer,Admin}
│       ├── components/        # Navbar, DashboardShell (URL-driven sections),
│       │                      #   OrderCard, ScheduleCard, ItemTracker, Charts,
│       │                      #   LaundererCatalog, LaundererServiceAreas,
│       │                      #   LaundererPicker, RateOrderModal, *Details, *OrdersDetail…
│       ├── components/Store/  # Zustand stores (AuthStore, OrderStore) — sessionStorage
│       └── utils/apis.jsx     # all axios API calls + single API_URL
├── docs/                      # this documentation
├── docker-compose.yml         # mongo + backend + frontend
└── .github/workflows/ci.yml   # lint + build
```

## Running

See the [README](../README.md) for Docker and manual setup. TL;DR:

```bash
docker compose up --build
docker compose exec backend npm run seed:admin
```

For dashboards with realistic data, run `npm run seed:demo` (a dry run that prints the
target database) and then `npm run seed:demo -- --yes`. It only creates and removes
accounts on `@demo.laundrix.in` and its own coupon codes.

## State management (frontend)

- **`AuthStore`** — auth flag, user profile, notifications (persisted to
  `sessionStorage`).
- **`OrderStore`** — the in-progress order (items, launderer, schedule),
  persisted to `sessionStorage` so it survives navigation. The order form
  inputs are **controlled by the store**, so returning to a screen restores
  the selections.

## Linting & formatting

Both packages use ESLint (airbnb + prettier) with `--max-warnings 0`.

```bash
# backend
cd backend && npm run lint          # check
cd backend && npm run lint:fix      # auto-fix

# frontend
cd frontend && npm run lint
cd frontend && npm run lint:fix
```

CI runs these on every push/PR (`.github/workflows/ci.yml`), so keep them green.
There is a husky pre-commit hook (`lint-staged`) when installed.

## Testing

The backend has an end-to-end/integration suite (Jest + supertest) covering
auth, catalog, dynamic settings, the full order flow (server-side pricing,
validation, accept → pickup → deliver, reschedule, cancel), reviews/ratings,
and admin management.

```bash
cd backend && npm test
```

By default it spins up an in-memory MongoDB (`mongodb-memory-server`). To run
against a real Mongo instead, set `TEST_MONGO_URI`:

```bash
TEST_MONGO_URI=mongodb://localhost:27017/laundrix_test npm test
```

The test server is bound explicitly to `127.0.0.1` (see `tests/helpers.js`).
supertest's default binds a random port on all addresses, and on a machine that
runs other local services that port can already be taken by one of them on
`127.0.0.1`; requests then reached the other program and the suite failed at
random (a 404 on `/health`, a login with no cookie). If a suite ever fails
with a response that cannot have come from this app, check that first.

CI runs `npm test` on every push/PR. Frontend component/e2e tests are the next
addition (recommended: Vitest + React Testing Library, and Playwright for
browser E2E).

## Reproducing CI locally without Node installed

If Node isn't on your PATH, run the exact CI steps in a container:

```bash
docker run --rm -v "$PWD/backend":/app -w /app node:20-alpine \
  sh -c "npm install && npm run lint"
docker run --rm -v "$PWD/frontend":/app -w /app node:20-alpine \
  sh -c "npm install && npm run lint && npm run build"
```

## Deployment

The app is Vercel-ready as two projects:

- **Backend** (`backend/vercel.json`) — `@vercel/node` builds `server.js`, which
  exports the Express app and only calls `app.listen` when not on Vercel.
- **Frontend** (`frontend/vercel.json`) — SPA rewrite so client-side routing
  works.

Steps:
1. Create two Vercel projects pointing at `backend/` and `frontend/`.
2. Set env vars per [ENVIRONMENT.md](ENVIRONMENT.md) (backend runtime vars in
   the backend project; `VITE_*` in the frontend project, with `VITE_API_URL`
   pointing at the deployed backend).
3. Point the backend's `FRONTEND_URL` at the deployed frontend origin for CORS.
4. Deploy on push (CI must be green first).

## Verifying the flows

The unit suite proves handlers behave. `npm run verify` proves the *journeys*
still join up — it drives the real HTTP API the way each role's UI does:

```bash
cd backend
npm run verify                              # against http://localhost:4000
node scripts/verifyFlows.js --url https://laundrix-api-delta.vercel.app
node scripts/verifyFlows.js --keep          # don't clean up afterwards
```

It covers, in order: service health; the admin console; a launderer
registering, being invisible until approved, failing to approve itself, being
approved, publishing a catalog and availability, and appearing to customers;
a customer registering, completing their profile, re-signing-in, ordering at
server-derived prices and rescheduling; the launderer accepting, the customer
confirming pickup, the launderer delivering, the customer rating; one order
rejected and another cancelled, each kept and marked; a
notification reaching the other party; signing out; and the authorization
guards that should still refuse (anonymous payment, client-set price, cross-tenant order
control, the removed user listing).

Everything it creates is uniquely named (`vf_…`) and removed at the end. A
delivered order cannot be deleted through the API, so against your own machine
the run removes the rest directly, by exact id, and refuses to touch anything
that is not a verify account (see [OPERATIONS.md](OPERATIONS.md#verifying-the-flows)).
Against a deployment the accounts remain and the run says so. Each step is timed and written to
`backend/flow-verification.log`; the process exits non-zero if any step
fails, so it can gate a deploy.

<br>

> **Production caveat:** rate limiting is in-memory and therefore
> per-instance, so the budget multiplies as the platform scales out. Use a
> shared store (Redis) if the limits need to be strict.

## Git conventions

- Commits are authored as `ashwinkothavade <ashwinkothavade@gmail.com>` and
  **without** a Claude co-author trailer.
- Work is committed in logical, buildable phases.
