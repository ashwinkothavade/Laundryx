# Market-readiness roadmap

A checklist of what LaundriX still needs to become a production-grade,
commercially competitive laundry-management SaaS. Grouped by area; roughly
ordered by priority within each group. Tags: **[P0]** blocker before real
users · **[P1]** important · **[P2]** nice-to-have / scale.

Legend: `[ ]` todo · `[~]` partially done · `[x]` done.

---

## 1. Security & auth

- [x] ~~Wire the `/me` auth guard on the frontend~~ — `ProtectedRoute`
  validates the session against `/me` before rendering, and a 401 interceptor
  clears client state and redirects.
- [ ] **[P0]** Email verification on signup (verify address before ordering).
- [ ] **[P0]** CSRF protection for cookie-based state-changing requests
  (`SameSite=None` cross-site cookies need CSRF tokens).
- [ ] **[P1]** 2FA for admin accounts.
- [ ] **[P1]** Refresh tokens + rotation; shorter access-token lifetime; server
  session revocation on logout.
- [ ] **[P1]** Account lockout / progressive delays on repeated failed logins.
- [ ] **[P1]** Move rate limiting to a shared store (Redis) — the in-memory
  limiter is per-instance and ineffective on serverless.
- [ ] **[P1]** Strengthen the password-reset token scheme (dedicated secret,
  single-use, invalidation) and audit the reset flow end-to-end.
- [ ] **[P2]** Audit log of admin actions (approvals, role changes, deletions).
- [ ] **[P2]** Dependency & secret scanning in CI (Dependabot, `npm audit`,
  gitleaks).
- [x] Signup no longer accepts `role: admin`; launderer routes re-check role and approval in the database; request values used in lookups must be strings (NoSQL operator injection); password-reset request no longer reveals which emails exist.
- [~] Security headers (helmet), RBAC guards, ownership checks, password
  hashing, server-side pricing — **done**.

## 2. Payments & billing

- [~] **[P0]** Harden the Razorpay integration — **webhook confirmation,
  amount reconciliation and event de-duplication are done**, and concurrent
  confirmations settle an order once (compare-and-set on `paid`); refunds and
  pending-payment reconciliation remain.
- [x] **[P1]** Order `status` enum (`pending`, `accepted`, `picked_up`,
  `delivered`, `rejected`, `cancelled`) with a transition table. Rejecting and
  cancelling are now real terminal states, and cancelling keeps the order.
  Still to do: drop the three lifecycle booleans once nothing reads them, and a
  refund flow so a paid order can be rejected or cancelled.
- [ ] **[P1]** Store money as integer paise (schema + migration). Totals,
  tax and coupon discounts are already *calculated* in integer paise
  (`utils/money.js`), but the stored and API values are still rupee `Number`s.
- [ ] **[P1]** Configurable payment timing (pay-on-order vs pay-on-delivery).
- [ ] **[P1]** Payout/settlement flow to launderers (marketplace take-rate,
  ledger, statements).
- [ ] **[P1]** Tax/GST compliance: proper invoice numbering, GSTIN capture,
  downloadable tax invoices.
- [ ] **[P2]** Wallet / stored credits; subscriptions or laundry plans.
- [~] One-shot Razorpay checkout, coupons, express surcharge, tax on total,
  printable receipts — **done**.

## 3. Reliability & infrastructure

- [x] ~~Move the stale-order cron off serverless~~ — removed outright: it
  deleted paid, completed orders, destroying financial records.
- [~] **[P1]** Error monitoring (Sentry) — request IDs are now threaded
  through the logs and returned to the client; an aggregator is still to do.
- [~] **[P1]** `/health` and `/ready` exist; uptime monitoring still to do.
- [~] **[P1]** Indexes on the hot order queries (plus notification inboxes,
  the admin order list and per-student reviews) and a bounded, cached
  connection pool are done; backups, restore drills and a staging
  environment are still to do.
- [ ] **[P1]** Caching for settings/catalog reads (currently refetched often).
- [ ] **[P2]** Image storage/CDN (S3/Cloudinary) for catalog + order photos.
- [ ] **[P2]** Load/perf testing and autoscaling review.
- [~] Dockerized stack, GitHub Actions CI (lint + build + tests) — **done**.

## 4. Product & features

- [ ] **[P1]** Real-time notifications (websockets/push) — currently polled once
  on mount.
- [ ] **[P1]** In-app / email notifications for every order status change.
- [ ] **[P1]** Launderer capacity limits & working-days calendar (beyond time
  slots); order scheduling conflicts.
- [ ] **[P1]** Order photos + damage reporting (before/after).
- [x] **[P1]** Search & pagination on admin users/orders/catalog, with the
  filtering done server-side so a search is not limited to the rows already on
  screen. Coupons still load in full — the list is small and admin-created, so
  it has a natural ceiling the others do not.
- [ ] **[P2]** Live order tracking / ETA for pickup & delivery.
- [x] **[P1]** Reference the launderer on `Order` and `Notification` by `_id`,
  as `CatalogItem` and `Review` already did. A username is editable, so storing
  it made a mutable value into a foreign key. The rename cascade that used to
  paper over this is gone — there is no copy of the name left to go stale.
  Existing rows are converted by `npm run migrate:launderer-refs`.
- [ ] **[P2]** Chat/support between student and launderer.
- [ ] **[P2]** Multi-currency / multi-region; localization (i18n).
- [ ] **[P2]** Referral program; loyalty points.
- [~] Approval, ratings/reviews, discovery, lifecycle (reschedule/cancel/
  timeline), per-launderer availability, pickup mode, coupons, express,
  invoices, analytics — **done**.

## 5. Quality & testing

- [ ] **[P0]** Frontend tests (Vitest + React Testing Library) for the core
  flows.
- [ ] **[P1]** Browser E2E tests (Playwright) for signup → order → pay → rate.
- [ ] **[P1]** Coverage reporting + a threshold gate in CI.
- [ ] **[P2]** Contract/API tests and load tests.
- [x] Backend integration suite (Jest + supertest, 291 tests in 26 suites) in CI.
- [x] Manual end-to-end test guide ([E2E_TESTING.md](E2E_TESTING.md)) for every role, and `npm run seed:demo` for
      realistic dashboard data (dry run unless `--yes`).
- [x] End-to-end flow verification (`npm run verify`) covering every role's
      journey against a running server.

## 6. UX & accessibility

- [ ] **[P1]** React error boundaries + consistent loading skeletons / empty
  states.
- [ ] **[P1]** Inline form validation (react-hook-form + zod) replacing
  toast-only errors.
- [ ] **[P1]** Accessibility pass (WCAG: labels, focus management, contrast,
  keyboard nav).
- [ ] **[P2]** Onboarding tours for each role; richer analytics charts.
- [ ] **[P2]** PWA / installable app; offline resilience.
- [~] Mobile-responsive layouts, order-schedule persistence, route
  code-splitting — **done**.

## 7. API & architecture

- [ ] **[P1]** API versioning (`/api/v1`) + OpenAPI/Swagger docs (needs a
  coordinated frontend + backend redeploy).
- [ ] **[P1]** Consistent error response envelope across all endpoints.
- [ ] **[P2]** Input validation via a schema library (zod/joi) everywhere.
- [ ] **[P2]** Extract shared constants (prices/wash-type helpers) to a single
  source across FE/BE.
- [~] Structured logging, DRY auth middleware, app/server split for
  testability — **done**.

## 8. Business & compliance

- [ ] **[P0]** Privacy policy, terms of service, cookie consent.
- [ ] **[P1]** GDPR/data-protection: data export & account deletion flows.
- [ ] **[P1]** Admin onboarding for real launderers (KYC/verification docs).
- [ ] **[P2]** Analytics/telemetry (privacy-respecting) for product decisions.
- [ ] **[P2]** SLA definitions, incident runbook, status page.

---

### Suggested next sprint (highest leverage)

1. Wire the `/me` auth guard + protected routes (security correctness).
2. Harden Razorpay with webhooks + refunds (money correctness).
3. Real-time / email notifications on status changes (core UX).
4. Frontend + Playwright tests for the primary flow (safety net).
5. Move the cron off serverless and add Sentry + `/health` (reliability).
