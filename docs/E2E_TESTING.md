# End-to-end testing guide

How to prove, by hand and by script, that every journey in LaundriX still joins
up. The unit suite (`backend/tests`) shows handlers behave; this guide covers
the browser, the three roles, and the seams between them.

- [Set up a test environment](#set-up-a-test-environment)
- [Test accounts and data](#test-accounts-and-data)
- [Run the automated checks first](#run-the-automated-checks-first)
- [Golden path: one order across all three roles](#golden-path-one-order-across-all-three-roles)
- [Customer scenarios](#customer-scenarios)
- [Launderer scenarios](#launderer-scenarios)
- [Admin scenarios](#admin-scenarios)
- [Payments](#payments)
- [Security and authorization checks](#security-and-authorization-checks)
- [Responsive, accessibility and polish](#responsive-accessibility-and-polish)
- [Regression checklist before a release](#regression-checklist-before-a-release)
- [Reporting a failure](#reporting-a-failure)

## Set up a test environment

Use a **throwaway database**. Several scenarios delete orders and users. Never
point a test run at production data.

```bash
# Terminal 1: backend (needs MONGO_URI, ACCESS_TOKEN_SECRET, dummy Razorpay keys)
cd backend && npm run server

# Terminal 2: seed the demo marketplace, then the admin
cd backend && npm run seed:data && npm run seed:admin

# Terminal 3: frontend
cd frontend && npm run dev          # http://localhost:5173
```

Docker alternative: `docker compose up --build`, then
`docker compose exec backend npm run seed:data` and `... npm run seed:admin`
(frontend on <http://localhost:8080>).

The auth endpoints are rate limited (20 requests per 15 minutes per instance).
If login starts failing with 429 during a long session, restart the backend.
Browser requests only succeed from an origin the backend allows
(`localhost:5173`, `localhost:8080`, or `FRONTEND_URL`).

## Test accounts and data

Log in with the **username**, not the email.

| Role | Usernames | Password |
|---|---|---|
| Customer | `rahul_c`, `priya_c`, `amit_c`, `sneha_c` | `Password@123` |
| Launderer | `sparklewash`, `freshfold`, `cleancrease` | `Password@123` |
| Admin | the `ADMIN_USERNAME` you seeded | the `ADMIN_PASSWORD` you seeded |

Coupons from the seed: `WELCOME10` (10%, min ₹100, cap ₹50), `FLAT50` (₹50 off,
min ₹200), `SAVE20` (20%, min ₹150, cap ₹100).

Each launderer has their own catalog and prices, so the same shirt costs
differently at each. A customer only sees launderers that cover their hostel.

## Run the automated checks first

Run these before any manual pass. A failure here makes manual results
meaningless.

| Check | Command | Proves |
|---|---|---|
| Backend unit and API tests | `cd backend && npm test` | handlers, authorization, payments, indexes |
| Backend lint | `cd backend && npm run lint` | style, no warnings |
| Frontend lint | `cd frontend && npm run lint` | style, no warnings |
| Frontend build | `cd frontend && npm run build` | the bundle compiles |
| API journeys | `cd backend && npm run verify` | each role's flow against a running server |

`npm run verify` accepts `--url <server>` to check a deployment, `--purge-leftovers [--yes]` to clear accounts left by older runs on this machine, and `--keep` to
skip cleanup. It exits non-zero on any failed step, so it can gate a deploy.

## Golden path: one order across all three roles

Run this end to end after every significant change. Use two browser profiles (or
one normal and one private window) so two roles stay logged in together.

| # | Role | Action | Expected |
|---|---|---|---|
| 1 | Customer `rahul_c` | Log in. Go to **Place order**. | Only launderers covering the customer's hostel are listed, sorted by rating. |
| 2 | Customer | Click a launderer row. | A profile panel opens with rating, review count, price list, areas and slots. |
| 3 | Customer | Click **Choose &lt;name&gt;**. | Panel closes. The chosen launderer shows above the items list. |
| 4 | Customer | Set quantities for two items. | The order summary lists each item with its price and a running subtotal. |
| 5 | Customer | **Proceed to checkout**. Pick pickup and delivery date, time and address from the dropdowns. Apply `WELCOME10`. | Slots come from the launderer's availability. The discount line appears and the total is lower. |
| 6 | Customer | Place the order (cash or pay later). | The order appears in **My orders** with status Pending and Unpaid. |
| 7 | Launderer `sparklewash` | Log in. Open **Orders**. | The new order is listed with the right customer, hostel and total. |
| 8 | Launderer | Open **View details**, accept the order. | Status becomes Accepted. |
| 9 | Customer | Refresh **My orders**. | The order shows Accepted. A notification arrived (bell badge). |
| 10 | Launderer | Mark picked up, then update each item's progress, then mark delivered. | Each step is reflected in the order detail's progress bar. |
| 11 | Customer | Open the order, check the item tracker. Pay. | The tracker shows per-item stages. After payment the order shows Paid and the Pay button disappears. |
| 12 | Customer | **Rate** the order with a star rating and comment. | The Rate button disappears. The review shows on the launderer's profile panel. |
| 13 | Customer | **Receipt**. | The receipt shows items, discount, tax and total that match the order. |
| 14 | Admin | Open **Analytics** and **Orders**. | The order is counted. Revenue and outstanding figures include it. |

## Customer scenarios

**Signup and profile**
- Sign up with valid details: account created, redirected to login.
- Sign up with a taken username or email: a clear error, no account created.
- Sign up with mismatched passwords or a weak password: blocked with a message.
- Log in with a wrong password and with an email instead of a username: error toasts, no session.
- Forgot password: enter an email, confirm the "check your inbox" message. Open the emailed link, set a new password, log in with it.
- Profile: edit hostel and room, save, **log out and back in**, then confirm ordering now works. The hostel only takes effect on the next login.
- While editing, the form shows Cancel and Save but not a second Close button.

**Place order**
- Search filters launderers by name. **Rated 4 and up** and **Offers express** narrow the list. Sorting by Top rated, Lowest price and Name A to Z reorders it.
- More than 8 launderers: a pager appears and moving between pages keeps filters.
- A launderer with no reviews shows "New" and no stars filled.
- Add, remove and clear items. Quantities cannot go negative. The checkout button is disabled until at least one item is chosen.
- Switching launderer after adding items asks or clears items, and never mixes catalogs.
- Express: choosing an express slot adds the launderer's surcharge to the total.
- Pickup date, time and address dropdowns open inside the page and inside modals, show a check on the selected option, and close on Escape.

**My orders**
- Filter checkboxes (All, Accepted, Picked Up, Delivered, Paid) combine correctly. **All** clears the others.
- More than 10 orders: pager shows "1 to 10 of N". Narrowing a filter while on page 3 lands on a valid page, never an empty one.
- **View details** opens the progress bar, item tracker, schedule and totals.
- **Reschedule**: allowed before pickup. Save is disabled until something changes. After picked up, the action is hidden or rejected.
- **Cancel or delete**: asks for confirmation. A paid or completed order cannot be deleted (financial records are never removed). **Cancel** keeps the order in the list with a *Cancelled* tag and no Pay, Reschedule, Cancel or Confirm-pickup buttons; the bin icon (delete) is the only action that removes it.
- **Rate** appears only for delivered orders without a review. Submitting twice shows an error and then hides Rate. **Pay** is hidden once an order is paid.

**Feedback**
- Choose a launderer you have ordered from, set stars, write a message, send. The entry appears under "Your previous feedback". An empty message or no rating is rejected.

## Two accounts in one browser

- Sign in as a student in tab A. In tab B of the same browser, sign in as a launderer. Switch back to tab A: within a moment it shows the launderer dashboard (not the student one), the student's cart is gone, and the navbar shows the launderer's name.
- Use a private window to keep two accounts side by side; a normal window shares one login cookie.

## Launderer scenarios

**Orders**
- The list shows only this launderer's orders. Filters (All, Accepted, Picked Up, Delivered) and paging work as for customers. There is no payment column, Paid filter or Pay button: payment is the customer's step.
- Accept, picked up and delivered can only move forward, in order. A delivered order cannot be reverted.
- A banner counts today's home pickups.
- **Reject order** is offered on a pending or accepted order that is not picked up or paid. It asks for confirmation; afterwards the order shows *Rejected*, has no actions, and the customer sees *Rejected* too (and cannot pay). Accepted-then-cancelled orders show *Cancelled* and are excluded from pending, in-progress and outstanding figures on Overview.
- An order belonging to another launderer is never reachable, even by editing the URL or request.

**Catalog**
- Add an item with a valid price: it appears. Empty fields, zero or negative price, or a duplicate clothing type and wash type are rejected.
- Edit price and name, save, reload: changes persist.
- Delete an item: it disappears and no longer appears in customers' price lists. Existing orders keep their historical prices.

**Areas and hours**
- Tick hostels, save areas, reload: they persist. With none ticked, the page says every area is accepted.
- Add a custom venue and a custom or standard time slot. Remove a slot with its close icon. Save the express surcharge. Reload and confirm all persist.
- A customer outside the selected areas no longer sees this launderer.

**Overview and profile**
- Revenue, weekly order and earnings figures, average order, rating and the charts match the orders list. The Table toggle shows the same numbers as the chart.
- Profile: edit phone and email, save, reload, confirm.
- A new, unapproved launderer sees a pending-approval notice and cannot take orders until an admin approves.

## Admin scenarios

- **Analytics:** all six totals load, **Refresh** reloads them, and the charts agree with the Orders and Users tabs.
- **Users:** search by username or email, filter by role, page through results, change a role (confirm the user's access changes at next login), approve and revoke a launderer, delete a user (asks for confirmation).
- **Orders:** filter by status and paid state, page through results, open an order.
- **Catalog:** lists all launderers' items. Launderer-owned rows say "View only".
- **Coupons:** create a valid coupon, try an invalid one (negative or zero value, percent over 100, duplicate code), delete it. Apply it as a customer to confirm the discount and that a deleted code is rejected.
- **Feedback:** customer feedback appears with student, launderer, stars and date. The pager works.
- **Settings:** change a value such as the tax percent, save, reload, and confirm a new order uses it.

## Payments

Use Razorpay **test mode** keys and never real cards. Test card numbers and
UPI ids are in Razorpay's test documentation.

| Scenario | Expected |
|---|---|
| Pay with a successful test payment | The browser callback shows Paid. The order is marked paid by the webhook as well, with no double charge. |
| Close the Razorpay window without paying | The order stays Unpaid. A clear message appears and no error crashes the page. |
| Payment fails | Order stays Unpaid, Pay remains available. |
| Replay the same webhook event | Handled once. The duplicate is acknowledged with a 2xx. |
| Webhook with a wrong signature | Rejected, order unchanged. |
| Tampered amount | The server computes the amount from the catalog. The order amount cannot be set by the client. |

## Security and authorization checks

Run these with browser dev tools or `curl` using a customer's cookie.

- Open `/dashboard` while logged out: redirected to login, then back after signing in.
- A customer visiting a launderer or admin dashboard tab sees their own dashboard, not the other role's.
- A customer requesting another customer's order id (GET, reschedule, cancel, delete, pay) gets 403 or 404.
- A launderer cannot read, accept or modify another launderer's order or catalog item.
- Non-admins calling any `/admin` route get 403.
- Profile update ignores `role`, `approved` and `password` in the body.
- Sending `{"username": {"$ne": ""}}` to login does not authenticate (operator injection).
- The password never appears in any API response, log line or page.
- After logout, the old cookie no longer reaches protected routes.

## Responsive, accessibility and polish

- Check 390 px (phone), 768 px (tablet) and 1366 px (laptop): no horizontal scroll, tables become cards on phone, tabs wrap rather than scroll sideways.
- The collapsible sidebar collapses to icons with tooltips and remembers its state across reloads. On phone it becomes a wrapping tab row.
- Keyboard only: Tab reaches every control in a sensible order, a visible focus ring shows, Enter and Space activate buttons, Escape closes dropdowns, modals and the profile panel, and focus returns to the trigger.
- Every icon-only button has an accessible name (bell, trash, edit, close).
- Colour contrast of body text, placeholders and disabled buttons is readable.
- With "reduce motion" enabled in the OS, the bell shake and transitions stop.
- Empty states read well: no orders, no catalog items, no reviews, no notifications.
- Slow network (throttle to Slow 3G): loading spinners show, buttons show a loading state and cannot be double-clicked into duplicate orders.
- Backend stopped: pages show an error message rather than a blank screen.

## Regression checklist before a release

- [ ] `npm test` and `npm run lint` pass in `backend`
- [ ] `npm run lint` and `npm run build` pass in `frontend`
- [ ] `npm run verify` passes against a running server
- [ ] Golden path completes for all three roles
- [ ] Payment success, cancel and failure behave as above (test mode)
- [ ] Authorization checks return 403 or 404 where expected
- [ ] Phone, tablet and laptop layouts look right on every dashboard tab
- [ ] Keyboard-only pass of login, place order and orders
- [ ] `/health` returns 200 and `/ready` returns 200 with the database up, 503 with it down
- [ ] No console errors on any page; no 4xx or 5xx responses except where a test expects one

## Reporting a failure

Include: the role and account, the exact steps, expected versus actual result,
the browser and window size, the failing request (method, path, status and
response body from the Network tab), and any console error. Check
`backend` logs for the matching request id (`x-request-id` response header).
