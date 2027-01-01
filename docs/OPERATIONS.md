# Operations

How to tell whether LaundriX is healthy, find the record of a request someone
is complaining about, and verify that every user journey still works.

- [Is it up?](#is-it-up)
- [Finding one request](#finding-one-request)
- [Reading the logs](#reading-the-logs)
- [Verifying the flows](#verifying-the-flows)
- [When something is wrong](#when-something-is-wrong)

<br>

## Is it up?

Two endpoints, neither of which requires a session. They are deliberately
registered ahead of the database guard, so they still answer when MongoDB does
not.

```bash
curl https://laundrix-api-delta.vercel.app/health   # process liveness
curl https://laundrix-api-delta.vercel.app/ready    # can it serve traffic?
```

| Endpoint | Meaning |
|---|---|
| `GET /health` | `{"status":"ok","uptime":N}` — the process is running. Touches nothing. |
| `GET /ready` | **200** `{"status":"ready","database":"connected"}` when it can serve, **503** `{"status":"degraded","database":"disconnected"}` when it cannot. Also reports `mongoUriConfigured`. |

While degraded, every data-backed route returns a 503 naming the cause rather
than a slow, generic 500. The API does **not** exit when the database is
unreachable — it stays up, keeps answering `/health`, and reconnects when the
database returns.

<br>

## Finding one request

Every request is given an id — or adopts an inbound `x-request-id` if a proxy
set one — and that id appears in three places:

1. the **`x-request-id` response header** on every response,
2. the **access log line** for that request,
3. the **error body** (`{"message":"Internal Server Error","requestId":"…"}`)
   and the error log entry, if it failed.

So a user who reports "it broke" can be asked for the id, and it is findable:

```bash
# Vercel
vercel logs laundrix-api --since 1h | grep <request-id>
```

Without this, a failure report gave you a method and a path shared by every
other user that hour.

<br>

## Reading the logs

Winston, through one logger. Colourised and human-readable in development,
**JSON in production** so a log drain can query it. Morgan's HTTP lines flow
through the same logger at the `http` level. Everything is silent under test.

| Level | What goes there |
|---|---|
| `error` | anything reaching the central error handler, failed database connections, payment validation failures |
| `warn` | rejected webhook signatures, blocked cross-tenant access, requests served while the database is down |
| `info` | database connected, order marked paid by webhook, seeding |
| `http` | one line per request: method, path, status, duration, request id |
| `debug` | development default |

Set the floor with `LOG_LEVEL` (defaults to `info` in production, `debug`
otherwise).

A blocked authorization attempt logs who was refused and for what, which is
the line to look for when investigating abuse:

```
[warn] Blocked launderer sparklewash from PUT /acceptorder/<id> on an order they are not party to
```

<br>

## Verifying the flows

`npm run verify` drives the real HTTP API the way each role's UI does, from
end to end. The unit suite proves handlers behave; this proves the journeys
still join up.

```bash
cd backend
npm run verify                                        # http://localhost:4000
node scripts/verifyFlows.js --url https://laundrix-api-delta.vercel.app
node scripts/verifyFlows.js --keep                    # skip cleanup
node scripts/verifyFlows.js --log /tmp/flows.log      # choose the log file
```

It needs admin credentials, taken from `ADMIN_USERNAME` / `ADMIN_PASSWORD`
(defaults `admin` / `Admin@1234`).

**What it covers**

| Flow | Steps |
|---|---|
| Service health | `/health`, `/ready` reports a live database |
| Admin | sign in, analytics, locations and time slots configured |
| Launderer onboarding | register, hidden until approved, **cannot self-approve**, admin approves, publish catalog, publish availability and express pricing, becomes visible |
| Customer ordering | register, read options, complete profile and re-sign-in, read catalog, **order priced by the server not the client**, appears in their list, reschedule |
| Fulfilment | launderer sees and accepts, customer confirms pickup, launderer delivers, customer rates, rating reaches the directory |
| Rejecting and cancelling | a launderer rejects one order and a customer cancels another: each stays, marked `rejected` / `cancelled`; a rejected order cannot be accepted or paid for; a cancelled order cannot be cancelled again |
| Notifications | customer messages their launderer, launderer receives it |
| Signing out | `/logout` ends the session; `/me` then returns 401 |
| Guards | anonymous payment refused, client-set price refused, admin routes refused, removed user listing stays removed, **cross-tenant order control refused** |
| Cleanup | tries the API first (so the delete endpoints are exercised), then removes what the API refuses, directly and by exact id (see below). Fails if this run's accounts are still there |

Each step is timed, printed, and appended to `backend/flow-verification.log`
with timestamps and a `SUMMARY` line. The process **exits non-zero** if any
step fails, so it can gate a deploy.

Everything it creates is prefixed `vf_` and uniquely suffixed per run, so
concurrent runs do not collide and leftovers are obvious.

**Cleanup.** The run delivers and rates an order, and a delivered order is a
financial record that the API refuses to delete (as does it a user who has
orders), so the API alone cannot clean up after it. The fixtures are test data,
not financial records, so when the target is **this machine**
(`localhost`/`127.0.0.1`) the run removes what the API refused directly from
the database named by `MONGO_URI`, by the exact ids it created. It will not run
if any of those accounts is not a verify account (`vf_cust_`, `vf_laund_`,
`vf_rival_`), or if an order connects one of them to anyone else, for example a
real customer who ordered from the test launderer while it was approved.
Against a **deployment** (`--url https://…`) it cannot reach that database, so
the accounts remain; the run then prints a note naming them instead of failing,
so verify still works as a deploy gate.

```bash
node scripts/verifyFlows.js --purge-leftovers         # report accounts left by earlier runs
node scripts/verifyFlows.js --purge-leftovers --yes   # and delete them (local only)
```

<br>

## When something is wrong

| Symptom | Likely cause | What to do |
|---|---|---|
| `/health` 200, `/ready` 503 `disconnected` | database unreachable | check the Atlas cluster is alive and `MONGO_URI` is right |
| `/ready` says `mongoUriConfigured: false` | env var missing on the deployment | set `MONGO_URI`, redeploy |
| every route 500 `FUNCTION_INVOCATION_FAILED`, `/health` included | the function is crashing at import | read the Vercel build and runtime logs |
| orders paid in Razorpay but showing unpaid | the webhook is not configured or was disabled | check `RAZORPAY_WEBHOOK_SECRET` is set and the endpoint is enabled in the Razorpay dashboard — Razorpay disables an endpoint that fails for 24 hours |
| a specific user's action failed | — | ask for the request id and grep the logs |

See [DEPLOYMENT.md](DEPLOYMENT.md#troubleshooting-a-down-deployment) for the
deployment-level runbook.

## One-off migrations

### New indexes (no script)

`Notification {student, createdAt}`, `Notification {launderer, createdAt}`,
`Order {createdAt}` and `Review {student}` are declared on the schemas. Mongoose
builds them on the first connection (`autoIndex`), so a normal deploy needs no
manual step. If `autoIndex` is disabled in your environment, run
`Model.syncIndexes()` once for those models (or create them in Atlas) during a
quiet period; building an index on a large collection takes a lock.

### `npm run migrate:order-status`

Stores `Order.status` on orders written before that field existed. Nothing
breaks without it: those orders already read the right status from their
lifecycle flags. It only makes the value queryable (the admin console's
status filter). **Report-only by default.**

```bash
npm run migrate:order-status          # report what it would set, change nothing
npm run migrate:order-status -- --yes # apply
```

Safe to re-run: only orders with no stored status are touched, and rejected or
cancelled orders (which only exist with a stored status) are never overwritten.

### `npm run migrate:launderer-refs`

Converts `Order.launderer` and `Notification.launderer` from the launderer's
username to a reference to their user record. Needed once, on any database
holding rows written before that change.

```bash
npm run migrate:launderer-refs -- --dry-run   # report, change nothing
npm run migrate:launderer-refs                # convert
```

Safe to re-run: rows already holding a reference are skipped, so a partial run
can simply be run again. Rows naming a launderer who no longer exists are left
alone and reported rather than guessed at or deleted — losing the record
quietly is the failure this migration exists to fix. Such a row still reads
without error; its launderer comes back empty.
