# Architecture

## Overview

LaundriX is a two-service application:

- **`backend/`** — an Express + MongoDB (Mongoose) REST API. Auth is a JWT
  stored in an httpOnly cookie. On Vercel it runs as a serverless function
  (the app is exported); locally/in Docker it binds a port.
- **`frontend/`** — a React (Vite) SPA using Chakra UI, with Zustand for client
  state (persisted to `sessionStorage`). Served by nginx in Docker/production.
  Visual assets are reused through shared components: `Loader` (the Lottie loader
  used for page loads), `ClothingIcon` (a garment name to its line icon) and the
  illustrations in `public/assets` on the landing page, auth screens and empty
  states. Long lists are paged in the browser with `ClientPager`; the API still
  returns whole lists for those screens.

```
Customer / Launderer / Admin  ──►  React SPA (Chakra UI)
                                       │  axios (withCredentials)
                                       ▼
                                 Express API  ──►  MongoDB
                                       │
                                       ├─ Razorpay (payments)
                                       └─ Nodemailer (password reset)
```

## Roles & permissions

There are three roles on the `User` model (`role`: `customer | launderer | admin`).

| Capability | Customer | Launderer | Admin |
|---|:---:|:---:|:---:|
| Browse approved launderers & catalogs | ✅ | ✅ | ✅ |
| Place / pay / cancel-delete own orders | ✅ | | |
| Rate a launderer after delivery | ✅ | | |
| Manage own catalog (clothing/wash/price) | | ✅ | |
| Accept/reject/deliver orders | | ✅ | |
| Be visible to students | | ✅ *(after approval)* | |
| Approve/revoke launderers | | | ✅ |
| Manage all users / roles | | | ✅ |
| Manage dynamic settings | | | ✅ |
| View global analytics & oversight | | | ✅ |

Middleware (`backend/middlewares/authMiddleware.js`):
- `verifyUser` — validates the JWT cookie and attaches `req.user` (the decoded
  token: `username`, `role`, `user_id`, `hostel`). All protected controllers
  read `req.user` instead of re-verifying.
- `verifyStudentDetails` — blocks students who haven't set their hostel.
- `verifyLaunderer` / `verifyAdmin` — role guards (must run after `verifyUser`).

Role guards answer *"may this kind of user do this kind of thing"*. They cannot
answer *"may this user touch **this** record"*, because that needs the record —
which is why that check kept ending up inside handlers, where omitting it is
invisible. `middlewares/orderAccess.js` makes it declarative instead:

- `loadOrder({ as: 'owner' })` — the customer who placed the order.
- `loadOrder({ as: 'launderer' })` — the launderer it was placed with.

It loads the order, asserts the relationship, and attaches `req.order`. A
handler mounted without it has no order to work with, so the check cannot be
forgotten the way it was on the launderer order routes.

## Data models

### User (`models/userModel.js`)
`username`, `email`, `phone_number` (Indian format), `password` (bcrypt-hashed
via a pre-save hook), `role`, `approved` (launderers only, default `false`),
plus student profile fields (`hostel`, `room_number`, `roll_number`).

> The pre-save hook hashes only when the password actually changed
> (`isModified('password')`), so an ordinary `.save()` of an existing user is
> safe. Note that `findByIdAndUpdate` issues a query rather than saving a
> document, so the hook does **not** run on that path — never route a password
> change through it.

### WebhookEvent (`models/webhookEventModel.js`)
Every Razorpay webhook accepted, keyed by Razorpay's `x-razorpay-event-id`
(unique). Razorpay delivers at-least-once and retries for 24 hours, so this
index is what makes a re-delivery a no-op rather than a second state
transition; the stored payload is the audit trail for payment disputes.

### CatalogItem (`models/catalogModel.js`)
A per-launderer offering: `launderer` (ref User), `clothingType`, `washType`,
`price`, `image`. Unique on `(launderer, clothingType, washType)`.

### Order (`models/orderModel.js`)
`user` (ref student), `launderer` (username), `items[]` (`name`, `washType`,
`quantity`, `pricePerItem` — no fixed enums), `orderTotal`, pickup/delivery
date/time/address, and lifecycle booleans: `acceptedStatus`, `pickUpStatus`,
`deliveredStatus`, `paid`.

### Setting (`models/settingModel.js`)
A generic admin-managed list: `key` (unique) → `values[]`. Used for `locations`
and `timeSlots`; new dynamic lists need no schema change — just a new key.

### Review (`models/reviewModel.js`)
`launderer` (ref), `student` (ref), `order` (ref, unique — one review/order),
`rating` (1–5), `comment`.

### Notification (`models/notificationModel.js`)
Messages between students and launderers about order events.

## Order lifecycle

```
Student builds order ─► placed (status: pending)
                          │
        Launderer accepts ▼
                       accepted ─► picked up ─► delivered
                          │            │            │
              Student pays ▼            │   Student can rate ▼
                        paid            │          Review created

pending or accepted ──► rejected   (launderer; not paid, not picked up)
pending or accepted ──► cancelled  (student;   not paid, not picked up)
```

`rejected` and `cancelled` are terminal: nothing can be accepted, picked up,
delivered, rescheduled, tracked or paid for afterwards, and the order is kept
as a record of what happened (cancelling used to delete it).

- **Pricing is server-side.** On order creation the API looks up each item's
  price from the chosen launderer's catalog and computes `orderTotal` itself,
  and validates locations/times against the dynamic settings — the client
  cannot tamper with prices or invent options.
- **Money is calculated in integer paise** (`utils/money.js`): subtotal,
  express charge, coupon discount and tax are summed and rounded (half up, to
  a whole paisa) as integers, then converted to rupees for storage and the
  API. Adding rupee floats drifted (`0.1 + 0.2`) and the drift could reach the
  amount charged. Stored fields are still rupees; moving them to paise is a
  schema change that needs a migration (see the roadmap).
- **Order `status` is stored** (`pending`, `accepted`, `picked_up`,
  `delivered`, `rejected`, `cancelled`) with a transition table in
  `utils/orderUtils.js`. The three lifecycle booleans remain, because the UI
  and the existing queries read them, so the two must never disagree: only the
  terminal `rejected`/`cancelled` are read from storage, and every other state
  is derived from the booleans when read (`resolveOrderStatus`) and re-synced
  when they are saved. A row written before `status` existed therefore reads
  correctly with no migration; `npm run migrate:order-status` only fills the
  stored value in so it can be queried. Dropping the booleans is a later step.
- **Marking an order paid is a compare-and-set.** The webhook and
  `/payment/validate` both call `markPaid`, which updates only where
  `paid: false`, so two confirmations racing each other settle the order once
  and the first payment id is kept.
- Orders are never deleted on a schedule. A daily job used to remove paid,
  completed orders, which destroyed financial records, orphaned the reviews
  that reference them and made the revenue figure decay; it was removed.

## Observability

- **Request correlation.** Every request is assigned an id (or adopts an
  inbound `x-request-id`), returned in the `x-request-id` response header,
  included in the access log and in any error the central handler reports.
  A user quoting the id from a failed request makes it findable in the logs.
- **Structured logs.** Winston emits colourised lines in development and JSON
  in production so a log drain can query them; Morgan's HTTP lines flow
  through it, and both are silent under test.
- **Health.** `GET /health` is process liveness and touches nothing.
  `GET /ready` reports the database connection and returns 503 when it is
  down, so an outage says *what* is broken.
- **Flow verification.** `npm run verify` drives every role's full journey
  against a running server and writes a timestamped log. See
  [DEVELOPMENT.md](DEVELOPMENT.md#verifying-the-flows).

## Dynamic-by-design

Anything a real marketplace differs on is data, not code:
- **Catalog** (clothing types, wash types, prices) — per launderer.
- **Locations & time slots** — admin-managed `Setting` lists.
- **Wash/clothing types** — free-form strings validated against the catalog,
  not hard enums.

## Auth flow

1. `POST /login` verifies the password (bcrypt) and sets an httpOnly `jwt`
   cookie (`SameSite=None; Secure` in production, `Lax` in dev).
2. The SPA sends `axios.defaults.withCredentials = true`, so the cookie rides
   along automatically.
3. Protected routes run `verifyUser` → `req.user`.
4. `GET /me` lets the client validate/hydrate the current user from the cookie.
5. The cookie is shared by every tab of the browser, but the client's
   identity (username, role, cart) is per tab. `ProtectedRoute` therefore
   re-asks `/me` when a tab regains focus and replaces the whole identity
   with the server's answer, dropping the previous account's cart and
   notifications. Without it, signing in as a second user in another tab left
   this tab showing one user's screens while every request ran as the other.
   Requests are still made as whoever holds the cookie, so two accounts in one
   browser profile remain unsupported; use a private window for the second.

## Logging & security

- **Logging:** Winston (structured JSON in prod, pretty in dev) + Morgan HTTP
  logs, plus a global Express error handler. Configure with `LOG_LEVEL`.
- **Security:** Helmet headers, `express-rate-limit` (tighter on auth routes),
  CORS allow-list (`FRONTEND_URL`), password hashing, and ownership/role checks
  on every mutating route.
