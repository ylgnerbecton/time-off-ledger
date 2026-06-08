# Time-Off Ledger - Technical Requirements Document

Status: v1.0 - implemented and verified
Author: ylgnerbecton
Stack: NestJS, TypeScript, SQLite (better-sqlite3), TypeORM, Jest, Supertest

---

## 1. Product Context

ExampleHR offers a time-off module that employees use to request leave. The
Human Capital Management system (HCM, for example Workday or SAP) remains the
source of truth for employment data and time-off balances.

The hard part is keeping balances consistent between the two systems. An
employee may have 10 days of leave and request 2 days in ExampleHR, but the HCM
balance can change independently: start-of-year refreshes, work-anniversary
bonuses, manual HR corrections, or other external processes. ExampleHR must give
the employee instant, trustworthy feedback while never letting the local view
drift into an invalid state relative to HCM.

The Time-Off Ledger is the backend microservice that owns the lifecycle of a
time-off request and protects balance integrity while synchronizing with HCM.

## 2. Personas

- Employee: wants an accurate balance and instant feedback when requesting time
  off.
- Manager: approves or rejects requests and needs to trust that the data backing
  the decision is valid.

## 3. Problem Statement

ExampleHR is not the only writer of HCM balances. HCM exposes a realtime API
(read or file a single value for an employee and location) and a batch endpoint
that pushes the whole corpus of balances. HCM usually returns errors for invalid
dimension combinations or insufficient balance, but this cannot be guaranteed,
so the local service must be defensive. The service must:

- prevent an employee from spending more than HCM agrees they have,
- absorb independent HCM balance changes without losing local reservations,
- behave correctly under concurrent requests against the same balance,
- never leave a balance in a corrupted state when an HCM call fails.

## 4. Goals

- Create time-off requests with an immediate, atomic local balance reservation.
- Maintain a local cache plus reservation layer over the HCM balance.
- Synchronize with HCM through realtime refresh and batch corpus ingestion.
- Support the manager approval and rejection workflow and employee cancellation.
- File approved time-off against HCM and reconcile the local balance.
- Provide deterministic mock HCM endpoints for tests and demos.
- Guard the design with a rigorous, regression-proof test suite.

## 5. Non-Goals

- Full employee and location master-data management (represented by id strings).
- Authentication and authorization (documented as future work).
- Payroll integration and real HCM provider adapters.
- Complex accrual rules and holiday/business-day calculation.
- Multi-tenant production deployment and an observability stack.
- Reversal of an already-approved request in HCM (future workflow).

## 6. Functional Requirements

### 6.1 Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness probe. |
| GET | `/balances` | List local balances (cursor pagination, optional `employeeId`/`locationId`). |
| GET | `/balances/:employeeId/:locationId` | Read a local balance, optional `refreshFromHcm=true`. |
| POST | `/time-off-requests` | Create a request, reserve balance. Optional `Idempotency-Key` header. |
| GET | `/time-off-requests` | List requests (cursor pagination, filters by `employeeId`/`locationId`/`status`). |
| GET | `/time-off-requests/:id` | Read a single request. |
| POST | `/time-off-requests/:id/approve` | Manager approval, files against HCM. |
| POST | `/time-off-requests/:id/reject` | Manager rejection, releases reservation. |
| POST | `/time-off-requests/:id/cancel` | Employee cancellation, releases reservation. |
| POST | `/hcm/balances/batch` | Ingest an HCM batch balance sync. |
| GET | `/mock-hcm/balances/batch` | Mock HCM: full corpus. |
| GET | `/mock-hcm/balances/:employeeId/:locationId` | Mock HCM: read a balance. |
| PUT | `/mock-hcm/balances/:employeeId/:locationId` | Mock HCM: seed or overwrite a balance. |
| POST | `/mock-hcm/balances/:employeeId/:locationId/adjust` | Mock HCM: external adjustment. |
| POST | `/mock-hcm/time-off` | Mock HCM: file a time-off debit. |

### 6.2 Core workflows

- Create: validate input, refresh from HCM, atomically reserve, persist a
  `PENDING_APPROVAL` request and a ledger entry.
- Approve: transition to `APPROVING`, file against HCM, then either confirm
  (`APPROVED`, debit applied) or release on rejection (`HCM_REJECTED`) or flag a
  technical failure (`HCM_ERROR`).
- Reject / Cancel: release the reservation and move to the terminal status.
- Batch sync: upsert HCM balances, keep reservations, emit over-reservation
  warnings.

## 7. Non-Functional Requirements

- Correctness and consistency of balances under concurrency are the top priority.
- Testability: behavior is verified end to end with deterministic mocks.
- Simplicity: a modular monolith, no infrastructure beyond SQLite.
- Local reproducibility: install, seed, run, test with npm scripts.
- Defensive validation at every entry point (class-validator) plus domain rules.
- Consistent error envelope and no stack-trace leakage.

## 8. Architecture Overview

The service is a modular NestJS monolith. Controllers stay thin (parse, validate,
delegate, map), services hold business logic, and TypeORM handles persistence.

Modules:

- `health` - liveness probe.
- `mock-hcm` - the simulated external HCM (balances and transactions). It is the
  stand-in source of truth, with its own atomic debit logic.
- `hcm` - the integration boundary. `IHCMClient` is the abstraction ExampleHR
  uses to talk to HCM; `MockHCMClient` implements it against the in-process mock.
  In production a `WorkdayHCMClient` or `SAPHCMClient` would implement the same
  interface over HTTP. The `HCMController` receives batch syncs from HCM.
- `balances` - the local cache plus reservation layer. Owns the atomic
  reservation, release, HCM-debit, refresh, and batch-sync logic and the audit
  ledger.
- `time-off-requests` - the request lifecycle orchestrator.
- `database` - the data source, snake-case naming strategy, and the
  `TransactionRunner` write mutex (see Section 12).
- `common` - cross-cutting concerns: domain exceptions, the global exception
  filter, the correlation-id middleware, the logging interceptor, the cursor
  pagination helper, and shared constants.

![Architecture](docs/images/architecture.png)

The module dependency graph is acyclic. The `IHCMClient` seam is the single point
that a real HCM adapter would replace.
Keeping it free of any dependency on `balances` breaks what would otherwise be a
cycle between balance refresh (needs HCM) and batch sync (needs balances).

## 9. Data Model

All primary keys are UUID7 (time-ordered, generated with `uuidv7`), which makes
them usable directly as pagination cursors. Timestamps are stored as ISO-8601 UTC
text through a value transformer. Column names are snake_case.

`balances` (unique on `employee_id` + `location_id`)

| column | type | notes |
| --- | --- | --- |
| id | text | UUID7 |
| employee_id, location_id | text | dimensions |
| hcm_available_days | integer | local cache of HCM value |
| reserved_days | integer | pending local reservations |
| version | integer | application-managed optimistic counter |
| last_hcm_sync_at | datetime | nullable |
| created_at, updated_at | datetime | |

`balance_ledger_entries` (audit trail)

| column | type |
| --- | --- |
| id | text |
| employee_id, location_id | text |
| type | enum: HCM_SYNC, RESERVATION_CREATED, RESERVATION_RELEASED, HCM_DEBIT_CONFIRMED, HCM_ADJUSTMENT, MANUAL_CORRECTION |
| amount_days | integer (magnitude) |
| balance_before, balance_after | integer (available_to_request snapshots) |
| related_request_id | text, nullable |
| source | enum: SYSTEM, EMPLOYEE, MANAGER, HCM |
| reason | text, nullable |
| created_at | datetime |

`time_off_requests` (unique on `idempotency_key`)

| column | type |
| --- | --- |
| id | text |
| employee_id, location_id | text |
| start_date, end_date | date |
| requested_days | integer |
| status | enum (Section 11) |
| manager_id, idempotency_key, hcm_reference_id, hcm_error | text, nullable |
| created_at, updated_at, approved_at, rejected_at, cancelled_at | datetime |

`mock_hcm_balances` (unique on `employee_id` + `location_id`) and
`mock_hcm_transactions` (audit of filings: SUCCESS, INSUFFICIENT_BALANCE,
INVALID_DIMENSIONS) model the external system.

## 10. Balance Consistency Model

The local balance is a cache of the HCM value plus a reservation layer. The
user-facing balance is:

```
available_to_request = hcm_available_days - reserved_days
```

Example: HCM says 10, the employee has 2 days pending in ExampleHR, so
`hcm_available_days = 10`, `reserved_days = 2`, `available_to_request = 8`.

A reservation is created the moment a request is made, so a second request sees
the reduced availability immediately, before any manager acts and before HCM is
debited. On approval the reservation converts into a confirmed HCM debit: HCM
subtracts the days, the local `hcm_available_days` is set to HCM's remaining
value, and `reserved_days` drops by the same amount, leaving
`available_to_request` unchanged. The service never lets a new reservation push
`available_to_request` below zero. A batch sync can legitimately push HCM below
the reserved amount (an external reduction); this is surfaced as an
`OVER_RESERVED` warning rather than silently corrupting state.

The ledger records every change with `amount_days` as the magnitude and
`balance_before` / `balance_after` as `available_to_request` snapshots, so the
history of any dimension can be replayed for audit.

## 11. Request Lifecycle

![Request lifecycle](docs/images/lifecycle.png)

- PENDING_APPROVAL: local balance validated, reservation created, awaiting a
  manager decision.
- APPROVING: manager approved, the system is filing against HCM. Guarded so a
  duplicate approval cannot double-file.
- APPROVED: HCM accepted, reservation converted to confirmed usage, reference
  stored.
- REJECTED / CANCELLED: reservation released, terminal.
- HCM_REJECTED: HCM rejected for a business reason (insufficient balance or
  invalid dimensions); reservation released and the HCM error stored.
- HCM_ERROR: a technical HCM failure. The outcome at HCM is unknown, so the
  reservation is intentionally retained and the request is flagged for
  reconciliation rather than risking a corrupted balance.

## 12. Concurrency and Consistency Model

This is the heart of the design and the most important engineering decision.

![Create and approve sequence](docs/images/request-sequence.png)

### 12.1 The two hazards of SQLite under concurrency

`better-sqlite3` is a single synchronous connection. Two independent hazards
follow:

1. Lost updates from naive read-modify-write. Reading a balance, computing in
   memory, then writing it back lets two concurrent requests both observe the
   same starting value and overspend.
2. Transaction collisions. Issuing concurrent `BEGIN ... COMMIT` blocks on one
   connection throws "cannot start a transaction within a transaction", and any
   non-transactional write that runs while a transaction is open is silently
   captured into that transaction.

The second hazard was verified empirically during development: firing five
concurrent `dataSource.transaction()` calls produced four
"cannot start a transaction within a transaction" errors and lost every update.

### 12.2 The solution: atomic conditional updates plus a write mutex

Two mechanisms work together.

Atomic conditional update. The reservation is a single guarded statement; the
guard is in the `WHERE` clause and correctness is read from the affected-row
count:

```sql
UPDATE balances
SET reserved_days = reserved_days + :days,
    version = version + 1,
    updated_at = :now
WHERE employee_id = :employeeId
  AND location_id = :locationId
  AND (hcm_available_days - reserved_days) >= :days;
```

If zero rows are affected, the balance is insufficient or stale and the request
is rejected with 409. There is no in-memory read-modify-write. The same shape
guards reservation release, the HCM debit, and the mock HCM debit. All queries
are fully parameterized (no string concatenation).

Single write mutex (`TransactionRunner`). Every write unit, whether a
multi-statement transaction or a single guarded statement, is serialized through
one in-process promise-chain mutex. This is the correct model for SQLite, which
allows only one writer at a time: it removes transaction collisions entirely and
makes read-modify-write inside a transaction safe because no other write unit can
interleave. Reads are not serialized.

The approve flow deliberately does not nest mutex acquisitions or hold a database
transaction across the external HCM call: phase A (status transition) and phase C
(finalize) are separate short transactions, with the HCM call sitting between
them.

### 12.3 Guarantees, verified by tests

- Two concurrent 7-day requests on a 10-day balance: exactly one succeeds, the
  other gets 409, final `reserved_days` is 7.
- Ten concurrent 2-day requests on a 10-day balance: exactly five succeed,
  `reserved_days` is 10, `available_to_request` is 0.
- A duplicate approval sent concurrently debits HCM exactly once.
- Concurrent creations with the same `Idempotency-Key` produce one reservation
  and return the same request.

## 13. HCM Synchronization Strategy

- Realtime refresh: before any reservation and on demand via
  `GET /balances/:e/:l?refreshFromHcm=true`, the service reads the HCM value and
  upserts the local `hcm_available_days`, leaving `reserved_days` untouched and
  writing an `HCM_SYNC` ledger entry when the value changes. Refreshing before
  reserving is what prevents a stale local cache from overspending.
- Batch sync: `POST /hcm/balances/batch` upserts the corpus, keeps reservations,
  counts changed rows, and returns `OVER_RESERVED` warnings where
  `reserved_days > hcm_available_days`.
- Filing: on approval the service files the debit against HCM and reconciles the
  local balance from the HCM response.

## 14. Failure Modes

| Failure | Handling |
| --- | --- |
| HCM unavailable (technical) during approval | Request becomes `HCM_ERROR`, reservation retained, flagged for reconciliation. |
| HCM rejects (insufficient / invalid dimensions) during approval | Request becomes `HCM_REJECTED`, reservation released, HCM error stored. |
| Stale local balance | Refresh from HCM before reserving; the atomic guard rejects if still insufficient. |
| Concurrent requests | Single write mutex plus atomic conditional update. |
| Duplicate approval | Guarded status transition (`PENDING_APPROVAL -> APPROVING`) returns 409 to the loser; HCM is filed once. |
| Invalid employee/location at HCM | Mock HCM returns `HCM_INVALID_DIMENSIONS` (422), recorded as a failed transaction. |
| Batch sync conflict (HCM below reserved) | `OVER_RESERVED` warning returned; state preserved. |

## 15. Alternatives Considered

- REST vs GraphQL. REST chosen: simpler, trivially testable with Supertest, and
  sufficient for the use case. GraphQL would add schema and resolver surface
  without benefit here.
- SQLite vs PostgreSQL. SQLite is required by the assignment and is enough for a
  local, reproducible demo. Its single-writer model drove the mutex design.
  Production would use PostgreSQL with `SELECT ... FOR UPDATE` row-level locking,
  removing the need for a global mutex and allowing real write parallelism.
- Simple balance plus ledger vs full event sourcing. A balance row plus an append
  ledger gives enough auditability with far less complexity and is easier to
  test than rebuilding state from an event stream.
- Synchronous HCM calls vs an outbox/queue. Synchronous filing gives the manager
  immediate feedback and keeps the assessment focused. The cost is that a
  technical HCM failure leaves an `HCM_ERROR` request needing reconciliation; the
  outbox pattern with background retries is the documented future evolution.
- Global write mutex vs per-key locking. With a single SQLite connection even
  unrelated keys cannot run concurrent transactions, so a global mutex is
  required. On PostgreSQL this would become per-row locking.

## 16. Security Considerations

- Input is validated at every entry point with class-validator plus domain
  checks (date range, positive days, valid status transitions); a global pipe
  runs with `whitelist`, `forbidNonWhitelisted`, and `transform`.
- All persistence uses parameterized queries; there is no string concatenation of
  user input into SQL.
- A global exception filter returns a consistent error envelope and never leaks
  stack traces.
- Every request carries a correlation id (inbound header or generated) echoed on
  the response and in logs.
- Omitted in v1 and documented as future work: authentication, authorization,
  rate limiting. No secrets are committed; configuration is environment-driven
  with a checked-in `.env.example`.

## 17. Testing Strategy

The suite favors end-to-end and integration tests that exercise the real
application, real SQLite, and the mock HCM, over isolated unit tests. The mock
HCM is part of the suite and the demo environment.

- Unit: cursor encode/decode round-trip; snake-case naming strategy.
- Integration / e2e (Jest + Supertest): health and error envelope; full mock HCM
  surface; balance retrieval and refresh; the complete request lifecycle;
  validation failures; HCM synchronization including batch over-reservation,
  HCM business rejection, and a stubbed HCM technical failure producing
  `HCM_ERROR`; and the concurrency guarantees in Section 12.3.

Each e2e file boots an isolated in-memory SQLite database. Coverage is collected
from the same run. See `docs/COVERAGE_SUMMARY.md` for measured results.

## 18. Known Limitations

- SQLite is not suited to high-concurrency production workloads; the global write
  mutex trades throughput for correctness.
- No authentication, authorization, or rate limiting.
- No real HCM credentials or adapters; the mock is deterministic.
- No background retry queue or outbox; `HCM_ERROR` requires manual reconciliation.
- No reversal workflow for an already-approved request.
- No master-data management for employees and locations.
- Days are whole integers; calendar and business-day calculation is out of scope
  and `requestedDays` is supplied by the caller.

## 19. Future Improvements

- PostgreSQL with row-level locking for real write parallelism.
- Outbox pattern and a background retry/dead-letter queue for HCM filing.
- Persistent idempotency store with TTL.
- Real HCM adapters (Workday, SAP) behind `IHCMClient`, with OAuth or service
  credentials.
- Observability: metrics, tracing, structured log shipping.
- Approved-request reversal workflow and a batch-conflict resolution engine.
- Accrual engine, holiday calendar, manager hierarchy and authorization,
  multi-tenant support, and webhooks from HCM.
