# Architecture Decision Record

Status: accepted. Context: Time-Off Ledger, a NestJS microservice that owns the time-off
request lifecycle and protects balance integrity while synchronizing with a mock HCM, plus a
React + MUI dashboard. Balances are per employee per location.

## 1. Most important decisions

### SQLite correctness via a write mutex plus atomic conditional updates

The defining requirement is balance integrity under concurrency: an employee must never spend
more than HCM agrees they have, even with simultaneous requests. SQLite (better-sqlite3) is a
single synchronous writer, which creates two hazards that were both reproduced during the
build: concurrent `dataSource.transaction()` calls collide ("cannot start a transaction within
a transaction") and lose updates, and naive read-modify-write overspends. The decision is to
solve both at the data layer.

- Every write unit is serialized through one in-process promise-chain mutex
  (`TransactionRunner`), which is the correct model for SQLite's single writer and removes
  transaction collisions entirely.
- Balance changes are single atomic statements whose guard lives in the SQL `WHERE` clause and
  whose outcome is read from the affected-row count, never an in-memory read-modify-write:
  `UPDATE balances SET reserved_days = reserved_days + :days ... WHERE (hcm_available_days -
  reserved_days) >= :days`. Zero affected rows means insufficient balance and a 409. All
  queries are parameterized. Tests fire two competing 7-day requests on a 10-day balance (one
  succeeds, one 409) and ten competing 2-day requests (exactly five succeed).

### Local cache plus reservation layer behind a swappable HCM seam

The local balance is a cache of the HCM value plus a reservation layer, so creating a request
reserves immediately and a second request sees reduced availability before any manager acts or
HCM is touched. The user-facing value is `hcm_available_days - reserved_days`. Refreshing from
HCM before reserving is what stops a stale cache from overspending. The `hcm` module exposes
`IHCMClient`; `MockHCMClient` implements it against the in-process mock, and a real Workday or
SAP adapter would implement the same interface over HTTP. Keeping that seam free of any
dependency on `balances` breaks what would be a cycle between refresh and batch sync.

### Short transactions around the external HCM call, with HCM_REJECTED distinct from HCM_ERROR

Approval never holds a database transaction across the external HCM call. It runs phase A
(status `PENDING_APPROVAL -> APPROVING`, which also blocks duplicate approval) and phase C
(apply debit, set `APPROVED`) as separate short transactions with the HCM filing in between. A
business rejection (insufficient balance, invalid dimensions) becomes `HCM_REJECTED` and
releases the reservation; a technical failure becomes `HCM_ERROR` and deliberately retains the
reservation, because the outcome at HCM is unknown and a corrupted balance is worse than a
request flagged for reconciliation.

## 2. Unclear requirements and assumptions

- Idempotency was "implement if time permits"; it is implemented via an `Idempotency-Key`
  header, a unique constraint, and replay that returns the existing request without double
  reserving.
- HCM may not always return errors for invalid combinations or insufficient balance, so the
  local service validates independently and the mock HCM uses a defensive atomic debit.
- Days are whole integers and `requestedDays` is supplied by the caller; calendar and
  business-day calculation are out of scope.
- A technical HCM failure (`HCM_ERROR`) retains the reservation; there is no automatic
  reconciliation, so it persists until an operator or a future retry job acts.
- Cancellation is supported only for `PENDING_APPROVAL`; reversing an approved request would
  require an HCM reversal workflow and is out of scope.
- Authentication, authorization, and rate limiting are out of scope; CORS reflects the request
  origin for the local demo rather than using a wildcard.
- "Balance per employee per location" is enforced with a unique constraint on
  `(employee_id, location_id)`.

## 3. What would change at significant scale

"Significant" here means thousands of employees and locations, high write concurrency,
multiple HCM providers, or strict real-time requirements. In that world:

- SQLite is replaced by PostgreSQL with `SELECT ... FOR UPDATE` row-level locking. That removes
  the global write mutex (the SQLite-specific tradeoff) and allows real write parallelism
  across unrelated balances; the atomic conditional update stays.
- HCM filing moves behind an outbox pattern with a background retry and dead-letter queue, so
  `HCM_ERROR` is reconciled automatically and approval is decoupled from the HCM round trip.
- Idempotency moves to a persistent store with a TTL rather than relying on the request table's
  unique constraint alone.
- Real HCM adapters (Workday, SAP) implement `IHCMClient` with OAuth or service credentials.
- A full observability stack (OpenTelemetry traces, Prometheus metrics), authentication and
  authorization, and multi-tenant isolation are added. The dashboard keeps polling at this
  scale but would move to Server-Sent Events or WebSockets for push updates.

## 4. Deliberately left out

Authentication, authorization, rate limiting, real HCM adapters, an outbox or background retry
queue, approved-request reversal, an accrual engine, holiday and business-day calculation,
multi-tenant support, and a production deployment stack (Kubernetes, Terraform). Each is either
explicitly out of scope or a scale concern that would be premature for this slice, and
including it would trade correctness and clarity for unused machinery. Observability was left
out of v1 for the same reason and is the first thing listed to add. The full known-limitations
and future-work lists are in [TRD Sections 18 and 19](../TRD.md#18-known-limitations).
