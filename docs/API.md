# API Reference

Base URL: `http://localhost:4000` (local) — configurable via `VITE_API_URL` on
the frontend. All authenticated requests rely on the httpOnly `jwt` cookie set
at login; send credentials with every request.

**Auth column:** 🔓 public · 🔒 any logged-in user · 🎓 customer · 🧺 launderer
(approved where noted) · 🛠️ admin.

## Service health

These are the only routes that answer while the database is unreachable; every
other route returns **503** with a pointer to `/ready`.

| Method | Path | Auth | Body / notes |
|---|---|:---:|---|
| GET | `/` | 🔓 | Liveness ping — returns the API banner |
| GET | `/health` | 🔓 | `{ status: "ok", uptime }` — process liveness, never touches the database |
| GET | `/ready` | 🔓 | `{ status, database, mongoUriConfigured }` — **200** when the database is connected, **503** when it is not |

## Auth & users

| Method | Path | Auth | Body / notes |
|---|---|:---:|---|
| POST | `/signup` | 🔓 | `{ username, email, password, role, phone_number }` — `role` must be `customer` or `launderer` (400 otherwise; admins come only from `seed:admin`). Launderers start unapproved. Phone: `+91` or `0` then 10 digits, nothing else. Password: 8+ chars with lower, upper, digit and a special character (same rule as reset) |
| POST | `/login` | 🔓 | `{ username, password }` → sets `jwt` cookie |
| GET | `/logout` | 🔒 | Clears the cookie |
| GET | `/me` | 🔒 | Current user (no password) — validates the session |
| PATCH | `/user` | 🔒 | Update own profile. Accepts only `username`, `email`, `phone_number`, `hostel`, `room_number`, `roll_number`; any other field (`role`, `approved`, `password`) is ignored. Changing `username` or `hostel` re-issues the auth cookie, since both are JWT claims. 409 if the name is taken |
| GET | `/launderers` | 🔒 | Approved launderers only, public fields only: `username`, `phone_number`, `serviceAreas`, `availableTimeSlots`, `expressSurcharge` |
| GET | `/launderers/directory` | 🔒 | Approved launderers with `avgRating`, `reviewCount`, `minPrice`, `maxPrice`, `itemCount`, `serviceAreas`. For a customer, filtered to those covering their hostel |
| POST | `/forgotpassword` | 🔓 | `{ email }` → emails a reset link. Always `200 { message }` whether or not the email has an account (no enumeration); 400 if `email` is not a string |
| GET | `/resetpassword/:id/:token` | 🔓 | Renders the reset page |
| POST | `/resetpassword/:id/:token` | 🔓 | `{ password }` |

## Catalog

| Method | Path | Auth | Body / notes |
|---|---|:---:|---|
| GET | `/catalog/my` | 🧺 | The launderer's own items |
| POST | `/catalog` | 🧺 | `{ clothingType, washType, price, image? }` — `price` a finite number 0..100000; 409 on duplicate combo. Catalog setup works while approval is pending; a malformed `:id` is 400 |
| PUT | `/catalog/:id` | 🧺 | Owner only; any of `clothingType/washType/price/image` |
| DELETE | `/catalog/:id` | 🧺 | Owner only |
| GET | `/catalog/launderer/:username` | 🔒 | An approved launderer's catalog (for ordering) |

## Customer orders

> The role is **customer**; the route paths keep the historical `/student`
> prefix for backward compatibility.

| Method | Path | Auth | Body / notes |
|---|---|:---:|---|
| GET | `/student/orders` | 🎓 | The customer's orders, newest first. `launderer` is populated as `{ username, phone_number }`, and each order carries `reviewed` (true once this customer has rated it) |
| GET | `/student/launderers` | 🔒 | Approved launderers that cover the caller's hostel, with their areas, slots and express fee |
| POST | `/student/createorder` | 🎓 | `{ items, launderer, pickup/delivery date/time/address }` — **prices computed server-side from the catalog** |
| PUT | `/student/updatepickupstatus/:order_id` | 🎓 | Owner only |
| PUT | `/student/updatedeliverystatus/:order_id` | 🎓 | Owner only |
| DELETE | `/student/deleteorder/:order_id` | 🎓 | Owner only. **409 once the order is paid, picked up or delivered** (financial record) |
| PUT | `/student/reschedule/:order_id` | 🎓 | `{ pickupDate?, pickupTime?, deliveryDate?, deliveryTime? }` — owner only, blocked (400) once paid, picked up or delivered. Times must be in the launderer's available slots (else the global list); all fields must be non-empty strings |
| PUT | `/student/cancelorder/:order_id` | 🎓 | Owner only. The order is **kept** and marked `status: "cancelled"` (it is not deleted; `DELETE /student/deleteorder/:order_id` is the separate, explicit removal). **409 once the order is paid, picked up or delivered, or already cancelled or rejected** |

## Launderer orders

| Method | Path | Auth | Body / notes |
|---|---|:---:|---|
| GET | `/allorders` | 🧺 | Orders addressed to this launderer. Like every order the API returns, each carries a `status`: `pending` \| `accepted` \| `picked_up` \| `delivered` \| `rejected` \| `cancelled`. `rejected` and `cancelled` are terminal and stored; the others always follow the lifecycle flags. Payment (`paid`) is separate. Accept, pickup, delivery, reschedule, item tracking and payment all return **409** on a rejected or cancelled order |
| GET | `/orders/:username` | 🧺 | A given student's orders |
| PUT | `/acceptorder/:order_id` | 🧺 | |
| PUT | `/rejectorder/:order_id` | 🧺 | Own order, before pickup. Marks it `status: "rejected"`, a terminal state (it no longer falls back to pending). 400 once picked up; **409 if the order is paid (no refund flow yet) or already rejected/cancelled** |
| PUT | `/updatedeliveredstatus/:order_id` | 🧺 | |
| PUT | `/updatedeliverydate/:order_id` | 🧺 | `{ deliveryDate }` |

## Launderer service settings

| Method | Path | Auth | Body / notes |
|---|---|:---:|---|
| GET | `/launderer/analytics` | 🧺 | The launderer's own order/revenue/rating stats |
| PUT | `/launderer/availability` | 🧺 | `{ timeSlots: [] }` — the launderer's own time slots |
| PUT | `/launderer/express` | 🧺 | `{ expressSurcharge }` — flat express fee (0 = off), a finite number 0..10000. Allowed while approval is pending |
| PUT | `/launderer/areas` | 🧺 | `{ areas: [] }` — pickup points served; must exist in the `locations` setting. Empty = no restriction |
| PUT | `/launderer/orders/:order_id/items/:item_id/stage` | 🧺 | `{ stage }` — one of `pending` \| `washing` \| `ready` \| `returned`. 409 until the order is accepted |

## Coupons

| Method | Path | Auth | Body / notes |
|---|---|:---:|---|
| GET | `/coupons/:code?subtotal=NN` | 🔒 | Preview: `{ valid, discount, message }` |
| POST | `/admin/coupons` | 🛠️ | `{ code, discountType: 'percent'\|'flat', value, minOrder?, maxDiscount?, expiresAt? }` — `value` > 0 (and <= 100 for percent); `minOrder`/`maxDiscount` finite and >= 0; `expiresAt` a valid date string; otherwise 400 |
| GET | `/admin/coupons` | 🛠️ | List coupons |
| DELETE | `/admin/coupons/:id` | 🛠️ | Delete a coupon |

> **Order pricing extras:** `POST /student/createorder` also accepts
> `fulfilmentMode` (`home_pickup`\|`self_dropoff`), `express` (bool), and
> `couponCode`. Express surcharge, coupon discount and tax are all resolved
> server-side. Tax comes from the admin `taxPercent` setting (a single value,
> e.g. `PUT /settings/taxPercent { "values": ["5"] }`). The order stores a full
> breakdown: `subtotal`, `expressCharge`, `discount`, `tax`, `orderTotal`.

## Reviews & ratings

| Method | Path | Auth | Body / notes |
|---|---|:---:|---|
| POST | `/reviews` | 🎓 | `{ orderId, rating (1–5), comment? }` — delivered + owned order; 409 if already reviewed |
| GET | `/reviews/launderer/:username` | 🔒 | Reviews + `avgRating` + `count` |
| GET | `/reviews/summary` | 🔒 | Map of `username → { avgRating, count }` |

## Settings (dynamic lists)

| Method | Path | Auth | Body / notes |
|---|---|:---:|---|
| GET | `/settings` | 🔒 | `{ settings: { key: values[] } }` |
| GET | `/settings/:key` | 🔒 | `{ key, values }` |
| PUT | `/settings/:key` | 🛠️ | `{ values: [] }` — replace the whole list. Keys must match `^[A-Za-z][A-Za-z0-9_-]{0,39}$` (400 otherwise). `taxPercent` must be exactly one number from 0 to 100. **403 for `locations` and `timeSlots`**: launderers own those (they join the list via `PUT /launderer/areas` and `/launderer/availability`); admins have view-only access |
| POST | `/settings/:key` | 🛠️ | `{ value }` — append one (for `taxPercent` this replaces the single value, validated 0..100) |
| DELETE | `/settings/:key/:value` | 🛠️ | Remove one |

## Admin

All under `/admin` require an admin.

| Method | Path | Body / notes |
|---|---|---|
| GET | `/admin/users` | Paginated. `?page` `?limit` (default 25, max 100) `?q` (username/email) `?role`. Returns `{ users, page, limit, total, totalPages }` |
| DELETE | `/admin/users/:id` | Delete a user (not self) |
| PATCH | `/admin/users/:id/role` | `{ role }` (not self) |
| PATCH | `/admin/users/:id/approval` | `{ approved: boolean }` — launderers only |
| GET | `/admin/orders` | Paginated. `?page` `?limit` `?q` (customer or launderer) `?status` (`pending`/`accepted`/`pickedup`/`delivered`/`rejected`/`cancelled`) `?paid` (`paid`/`unpaid`). Returns `{ orders, page, limit, total, totalPages }` |
| GET | `/admin/catalog` | Paginated. `?page` `?limit` `?q` (item, wash type or launderer). Returns `{ items, page, limit, total, totalPages }` |
| GET | `/admin/analytics` | `usersByRole`, `totalOrders`, `paidRevenue`, `totalCatalogItems`, `ordersPerLaunderer`, plus `pendingApprovals`, `outstanding`, `avgOrderValue`, `statusCounts` — the figures the console can no longer derive from a single page |

## Payments (Razorpay)

| Method | Path | Auth | Body / notes |
|---|---|:---:|---|
| POST | `/payment` | 🎓 | `{ orderId }` → creates a Razorpay order. The **amount is read from the order**, never from the request; 403 if the caller does not own it, 409 if already paid. If the order already has an open Razorpay order, that same `{ id, amount, currency }` is returned instead of creating another (a second checkout would strand a payment made on the first) |
| PUT | `/payment/validate` | 🎓 | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` — verifies the signature (constant-time), resolves **which** order from the signed `razorpay_order_id`, checks ownership, then marks it paid. Idempotent |

| POST | `/payment/webhook` | 🔓 | Razorpay's server-to-server confirmation. Authenticated by an HMAC-SHA256 signature over the **raw body** in `X-Razorpay-Signature`, keyed with `RAZORPAY_WEBHOOK_SECRET` (a per-webhook dashboard secret, *not* the API key secret). Handles `payment.captured` and `order.paid`; reconciles the amount against the order total; de-duplicates on `x-razorpay-event-id` |

> The caller never states an amount, and never states which order a payment
> settles — both are derived server-side. A signature obtained for one payment
> therefore cannot be replayed against a different or larger order.
>
> **The webhook is the authoritative confirmation.** `/payment/validate` is
> the browser's optimistic path and only runs if the customer's tab survives
> the redirect back; the webhook arrives either way and Razorpay retries it
> for 24 hours. Both paths converge on the same idempotent transition, so an
> order is marked paid exactly once no matter which lands first.

## Notifications

| Method | Path | Auth | Body / notes |
|---|---|:---:|---|
| GET | `/notifications` | 🔒 | Current user's notifications + unread count |
| POST | `/notifications` | 🔒 | `{ student, launderer, message, orderId }` |
| DELETE | `/notifications/:id` | 🔒 | |

## Common error shapes

- `400` — validation error (`{ message }`), including malformed ids and non-string values where text is expected
- `401` — not authenticated / bad credentials
- `403` — authenticated but not authorized (wrong role, not the owner, or a launderer whose approval is pending/revoked on order routes). Launderer routes re-check the database on every request: a deleted or demoted launderer gets `401`
- `404` — not found
- `409` — conflict (duplicate catalog combo / duplicate review / order already paid, picked up or delivered)
- `500` — server error (also logged with a stack trace)


## Feedback

Private feedback from a student about a launderer they have ordered from. It
is separate from a per-order review and goes to the admins only.

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/feedback/mine` | 🔒 customer | `{ launderers: [{ username, orders }], feedback: [] }` — launderers this student has used, and feedback already sent |
| POST | `/feedback` | 🔒 customer | `{ launderer, rating (1-5), message (≤1000) }` → 201; 403 if the student never ordered from that launderer. Also creates an admin notification |
| GET | `/admin/feedback` | 🛠️ | Paginated (`page`, `limit`), newest first. Read-only |

Admins receive feedback in `GET /notifications` (shared admin inbox) and can
dismiss it with `DELETE /notifications/:id`.
