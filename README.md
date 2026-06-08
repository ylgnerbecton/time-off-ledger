# Time-Off Ledger

[![CI](https://github.com/ylgnerbecton/time-off-ledger/actions/workflows/ci.yml/badge.svg)](https://github.com/ylgnerbecton/time-off-ledger/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A NestJS microservice (with a React + MUI companion UI) for time-off requests,
balance integrity, and Human Capital Management (HCM) synchronization.

ExampleHR lets employees request time off, but the HCM system (Workday, SAP)
stays the source of truth for balances. Keeping the two in sync is hard because
HCM changes independently (anniversary bonuses, start-of-year refreshes, manual
corrections). The Time-Off Ledger owns the request lifecycle and protects balance
integrity while synchronizing with HCM.

- Engineering spec: [TRD.md](TRD.md)
- Architecture decisions: [docs/ADR.md](docs/ADR.md)
- Implementation plan: [docs/PLAN.md](docs/PLAN.md)
- Coverage report: [docs/COVERAGE_SUMMARY.md](docs/COVERAGE_SUMMARY.md)
- API examples: [docs/API_EXAMPLES.md](docs/API_EXAMPLES.md)
- AI interaction log: [AI_INTERACTION_LOG.md](AI_INTERACTION_LOG.md)
- Contributor and agent guide: [AGENTS.md](AGENTS.md)

---

## Architecture

The service is a modular NestJS monolith. The frontend talks REST/JSON to the
backend; the request orchestrator and the balance layer share a single SQLite
store guarded by one write mutex; and the `hcm` module's `IHCMClient` is the seam
a real Workday or SAP adapter would implement in place of the in-process mock.

![Architecture](docs/images/architecture.png)

Request lifecycle. Every transition reserves, releases, or confirms a debit, so a
balance is never left inconsistent:

![Request lifecycle](docs/images/lifecycle.png)

The create-then-approve sequence, showing the atomic reservation, the write
mutex, and the deliberate split so no database transaction is held across the
external HCM call:

![Create and approve sequence](docs/images/request-sequence.png)

Diagram sources are in [docs/diagrams](docs/diagrams) and the rationale is in
[TRD Section 12](TRD.md#12-concurrency-and-consistency-model).

---

## Screenshots

Time-off request lifecycle (create, approve, reject, cancel) with status chips
and cursor pagination:

![Time-off requests](docs/images/frontend-requests.png)

Local balances showing the HCM cache plus reservation model
(`available = hcm_available_days - reserved_days`) with per-row HCM refresh:

![Balances](docs/images/frontend-balances.png)

OpenAPI / Swagger UI, generated from the code at `/docs`:

![Swagger UI](docs/images/swagger.png)

---

## Tech stack

| Area | Choice |
| --- | --- |
| Backend | NestJS 11, TypeScript 5 |
| Persistence | SQLite via better-sqlite3, TypeORM 0.3 |
| Validation | class-validator, class-transformer |
| API docs | @nestjs/swagger (OpenAPI 3) |
| IDs | UUID7 (`uuidv7`), time-ordered, used as pagination cursors |
| Tests | Jest 30, Supertest |
| Frontend | React 19, Vite, MUI, TanStack Query v5, React Hook Form, Zod |

### Why these choices

- Why NestJS: first-class TypeScript, dependency injection that makes the HCM
  client swappable and the test doubles clean, and a thin-controller / service /
  repository structure that keeps business logic isolated and testable.
- Why SQLite: required by the assignment and perfect for a self-contained,
  reproducible demo. Its single-writer model is handled explicitly (see
  [Concurrency](#concurrency-guarantees)); production would move to PostgreSQL.
- Why REST: simpler than GraphQL, trivial to test with Supertest, and sufficient
  for this domain.

---

## Repository structure

```
time-off-ledger/
  backend/     NestJS microservice (the assessment core)
  frontend/    React + MUI companion UI
  docs/        coverage summary, API examples, screenshots
  TRD.md       technical requirements document
  AGENTS.md    contributor and agent guide
```

The backend is the deliverable for the assessment. The frontend is a working
companion that demonstrates the API, pagination, and the lifecycle end to end.

Backend module layout:

```
backend/src/
  common/       exceptions, filter, interceptor, middleware, pagination, constants
  config/       env configuration and validation
  database/     data source, snake-case naming, write mutex, seed
  health/       liveness
  mock-hcm/     the simulated external HCM (source of truth)
  hcm/          IHCMClient seam + MockHCMClient + batch-sync controller
  balances/     local cache + reservation layer + audit ledger
  time-off-requests/  request lifecycle orchestrator
```

---

## Getting started

Prerequisites: Node.js 20+ and npm.

### Backend

```bash
cd backend
npm install
npm run seed        # seeds mock HCM balances and mirrors local balances
npm run start:dev   # http://localhost:3000, Swagger at http://localhost:3000/docs
```

### Frontend

```bash
cd frontend
npm install
npm run dev         # http://localhost:5173 (proxying to the backend on :3000)
```

The frontend reads `VITE_API_BASE_URL` (default `http://localhost:3000`); see
`frontend/.env.example`.

### Run the whole stack with Docker

```bash
make up      # docker compose up -d --build
# backend  -> http://localhost:3000 (Swagger at /docs), seeded on startup
# frontend -> http://localhost:5173
make down
```

Host ports are configurable via a root `.env` (`BACKEND_HOST_PORT`,
`FRONTEND_HOST_PORT`, `VITE_API_BASE_URL`); see [.env.example](.env.example).
Run `make help` for all targets.

---

## Testing and coverage

```bash
cd backend
npm test            # full Jest + Supertest suite
npm run test:cov    # with coverage
npm run test:e2e    # end-to-end specs only
```

Measured on the implemented service:

| Metric | Result |
| --- | --- |
| Test suites | 8 passed |
| Tests | 47 passed |
| Statements | 95.47% |
| Branches | 75.12% |
| Functions | 94.40% |
| Lines | 95.38% |

The suite proves the lifecycle, HCM synchronization, validation, error
handling, and the concurrency guarantees. Details in
[docs/COVERAGE_SUMMARY.md](docs/COVERAGE_SUMMARY.md).

---

## API examples

Create a request (reserves balance locally, idempotency optional):

```bash
curl -X POST http://localhost:3000/time-off-requests \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: demo-key-001" \
  -d '{
    "employeeId": "emp-001",
    "locationId": "loc-us",
    "startDate": "2026-07-01",
    "endDate": "2026-07-03",
    "requestedDays": 3
  }'
```

Approve a request (files against HCM):

```bash
curl -X POST http://localhost:3000/time-off-requests/{id}/approve \
  -H "Content-Type: application/json" \
  -d '{ "managerId": "mgr-001" }'
```

Simulate an independent HCM change (for example a work-anniversary bonus):

```bash
curl -X POST http://localhost:3000/mock-hcm/balances/emp-001/loc-us/adjust \
  -H "Content-Type: application/json" \
  -d '{ "deltaDays": 2, "reason": "Work anniversary bonus" }'
```

More requests and responses in [docs/API_EXAMPLES.md](docs/API_EXAMPLES.md).

### Pagination

List endpoints (`/balances`, `/time-off-requests`) use opaque cursor pagination
backed by time-ordered UUID7 ids:

```json
{
  "items": [ ... ],
  "pageInfo": { "hasNextPage": true, "nextCursor": "MDE5ZWE1...", "limit": 20 }
}
```

Pass `?limit=N` and `?cursor=<nextCursor>` to page forward.

### Consistent error envelope

```json
{
  "statusCode": 409,
  "error": "INSUFFICIENT_BALANCE",
  "message": "Insufficient available balance for this employee and location.",
  "path": "/time-off-requests",
  "timestamp": "2026-06-08T10:00:00.000Z",
  "correlationId": "019ea5a4-..."
}
```

---

## Main workflows

- Create: validate, refresh from HCM, atomically reserve, persist
  `PENDING_APPROVAL` and a ledger entry. Insufficient balance returns 409.
- Approve: transition to `APPROVING`, file against HCM, then `APPROVED` (debit
  applied, reservation released) or `HCM_REJECTED` (reservation released) or
  `HCM_ERROR` (reservation retained for reconciliation).
- Reject / Cancel: release the reservation and move to the terminal status.
- Batch sync: upsert HCM balances, keep reservations, return `OVER_RESERVED`
  warnings.

See the [request lifecycle in the TRD](TRD.md#11-request-lifecycle).

## Mock HCM

The `mock-hcm` module is the simulated external HCM and is part of the test and
demo environment. It supports reading, seeding (`PUT`), adjusting, batch corpus,
and filing time-off with a defensive atomic debit that returns
`HCM_INSUFFICIENT_BALANCE` or `HCM_INVALID_DIMENSIONS`. In production the
`hcm` module's `IHCMClient` would be implemented by a real adapter instead of
`MockHCMClient`.

## Concurrency guarantees

SQLite is a single writer. The service combines two mechanisms:

1. Atomic conditional updates: the reservation guard lives in the SQL `WHERE`
   clause and correctness is read from the affected-row count, so there is no
   unsafe in-memory read-modify-write.
2. A single in-process write mutex (`TransactionRunner`) that serializes every
   write unit, which is the correct model for SQLite and removes transaction
   collisions on the shared connection.

Verified by the test suite:

- two concurrent 7-day requests on a 10-day balance: one succeeds, one 409, final
  reserved is 7;
- ten concurrent 2-day requests on a 10-day balance: exactly five succeed, final
  reserved is 10, available is 0;
- a duplicate approval debits HCM exactly once.

The rationale and the empirical evidence behind this design are in
[TRD Section 12](TRD.md#12-concurrency-and-consistency-model).

## Known limitations

SQLite is not for high-concurrency production; no auth, rate limiting, real HCM
credentials, background retry queue, or approved-request reversal; days are whole
integers. The full list and the future roadmap are in
[TRD Sections 18 and 19](TRD.md#18-known-limitations).

## License

MIT. See [LICENSE](LICENSE).
