# rules.md

Non-negotiable rules for anyone (human or AI) changing LaundriX. Each one exists because of a real bug or decision in this repo.

## Security and authorization
1. **Never trust the client for money.** Prices, totals, tax, discounts and payment amounts are computed server-side from the launderer's
   catalog and settings. A request may name an order; it never states an amount.
2. **Every route that touches a specific order must use `loadOrder({ as: 'owner' | 'launderer' })`** (`middlewares/orderAccess.js`) after
   `verifyUser` and a role guard. Role guards alone are not enough (object-level authorization / BOLA).
3. **Mutating routes** need `verifyUser` plus the right role guard (`verifyCustomer`/`verifyLaunderer`/`verifyAdmin`). New routes get an authorization test.
4. Never build a document from `req.body` wholesale (mass assignment). Pick fields explicitly and validate types (also guards against NoSQL operator injection).
5. Secrets live in env vars only. Never commit `.env`, keys or tokens; never log secrets, passwords or full payment payloads.
6. Never change a password with `findByIdAndUpdate`: it skips the pre-save bcrypt hook.
7. Compare secrets/signatures in constant time (`crypto.timingSafeEqual`).

## Payments (Razorpay)
8. Resolve the order from `razorpay_order_id` (covered by the signature), never from a client-supplied order id.
9. The **webhook is the source of truth**; the browser callback is only a UI hint. Both must be idempotent (`if (!order.paid)`).
10. The webhook route needs the **raw body**: keep `express.raw` mounted before `express.json` in `app.js`.
11. Keep `WebhookEvent.eventId` unique and treat duplicate-key `11000` as success. Reconcile amounts (paise) before marking paid.
12. Use 2xx for events that retrying cannot fix, 5xx when a retry could succeed.
13. Money is never a JavaScript float in new code: prefer integer minor units (paise) and round explicitly.

## Data
14. **Foreign keys are immutable ids.** Reference users by `_id` (ObjectId), never by username or any editable value.
15. **Never delete financial records** (paid/completed orders, webhook events, reviews that reference orders). The old stale-order cron was removed for this reason: do not reintroduce it.
16. Anything a real marketplace varies on is data, not code: catalog, locations, time slots, tax percent live in the DB/`Setting`. Do not hardcode them.
17. Add an index for any new frequent query pattern and a test in `indexes.test.js`. Schema changes that affect existing rows need a migration script in `backend/scripts/`.
18. Dates/times: do not add new string-typed dates; use `Date`.

## Reliability and ops
19. Keep `/health` (liveness, touches nothing) and `/ready` (checks the DB) honest. Do not add dependencies to `/health`.
20. DB connection is per-request and cached for serverless (`config/db.js`); do not open connections at import time.
21. Rate limiting is in-memory (per instance). Do not rely on it for strict limits; use a shared store if that is needed.
22. Log with `logger` and include the request id; use the central error handler for unexpected errors.

## Testing and quality
23. Behaviour changes need tests in `backend/tests/`: happy path, authorization (wrong user/role), validation, and boundaries. Bug fixes get a test that fails before the fix.
24. `cd backend && npm test && npm run lint` and the frontend `npm run lint && npm run build` must pass. CI enforces `--max-warnings 0`. Never disable lint rules or skip tests to get green.
25. Expected values in tests are hand-worked literals, not recomputed with the production formula.
26. Do not leave dead code, commented-out blocks, or `console.log` behind.

## Git
27. Commit as `ashwinkothavade <ashwinkothavade@gmail.com>` (repo-local git config).
28. **Do not add a `Co-Authored-By: Claude` trailer** to commit messages in this project (owner's explicit preference).
29. Commit messages: imperative, explain the why in the body for non-trivial changes. One logical change per commit.
30. Commit or push only when asked. Never force-push `main`, and never commit `.env`, credentials, `interview-prep/`, `.cph/` or `frontend/backend/`.
31. Never run destructive operations (dropping collections, bulk deletes, migrations on production data) without a dry run and explicit approval.

## Product direction
32. Favour what a commercial laundry SaaS needs: multi-tenant design, per-vendor catalogs and pricing, roles/permissions, order lifecycle, notifications,
    invoicing/reports, ratings, reliable payments. See `docs/ROADMAP.md` for priorities (P0 before P1).
