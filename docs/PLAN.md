# Implementation Plan

Concise plan for the Time-Off Ledger. The plan prioritizes correctness under concurrency and
honest documentation over breadth.

## Goal

A NestJS microservice that owns the time-off request lifecycle and protects balance integrity
while synchronizing with a mock HCM: create requests with an immediate atomic local
reservation, approve or reject or cancel, file approved requests against HCM, absorb
independent HCM changes (realtime refresh and batch sync), and never let an employee spend more
than HCM agrees they have. A React + MUI dashboard surfaces balances and the lifecycle.

## Build order

1. De-risk first: probe TypeORM and better-sqlite3 for affected-row reporting, parameterized
   `SET` expressions, and concurrent-transaction behavior. These decide the core design.
2. Foundation: config and env validation, common layer (exceptions, global filter, correlation
   middleware, logging interceptor, cursor pagination), database module with the
   `TransactionRunner` write mutex and snake-case naming, entities.
3. Mock HCM: the simulated external system with a defensive atomic debit and a transaction log.
4. HCM seam: `IHCMClient` plus `MockHCMClient`, and the batch-sync endpoint.
5. Balances: local cache plus reservation, atomic reserve / release / HCM-debit, refresh,
   batch sync, and the audit ledger.
6. Time-off requests: the lifecycle orchestrator (create, approve, reject, cancel) with
   idempotency and the guarded status transitions.
7. Tests: Jest + Supertest, end-to-end first, including the concurrency suite.
8. Frontend: React + MUI + TanStack Query dashboard with cursor pagination.
9. Screenshots, documentation (README, TRD, ADR, AI log), Makefile, Docker, CI.
10. Verification: build, lint, full test suite, Compose stack up; then publish.

## Key design decisions

- SQLite with a single write mutex plus atomic conditional updates. Concurrent
  `dataSource.transaction()` collides and loses updates on better-sqlite3, so every write unit
  is serialized and balance changes are guarded in the SQL `WHERE` clause and read from the
  affected-row count.
- Local cache plus reservation layer over HCM. Reservation gives instant feedback; refreshing
  from HCM before reserving prevents a stale cache from overspending.
- `IHCMClient` is the seam a real Workday or SAP adapter would implement in place of the mock.
- Approval never holds a transaction across the external HCM call, and distinguishes a business
  rejection (`HCM_REJECTED`, release) from a technical failure (`HCM_ERROR`, retain).

## Risks and tradeoffs

- The global write mutex trades throughput for correctness; it is the right model for SQLite's
  single writer and is documented in the ADR as the first thing to replace (PostgreSQL row
  locks) at scale.
- A technical HCM failure retains the reservation because the outcome at HCM is unknown; this
  needs a reconciliation path, listed as future work.
- Single-statement atomic updates avoid read-modify-write, but the create flow couples refresh,
  reserve, and insert; on failure the reservation is rolled back with the transaction.

## Out of scope (deliberate)

Authentication, authorization, rate limiting, real HCM adapters, an outbox or retry queue,
approved-request reversal, accrual rules, holiday calculation, multi-tenant support, and a
production deployment stack. Rationale is in the ADR.
