# AGENTS.md

Operating guide for engineers and AI agents working in the Time-Off Ledger
repository. Read this before changing code. The
[TRD](TRD.md) explains the why; this file is the how.

## What this project is

A NestJS microservice that owns the time-off request lifecycle and protects
balance integrity while synchronizing with a mock HCM, plus a React + MUI
companion UI. Balances are per employee per location. See [README](README.md).

## Layout

```
backend/    NestJS service (the core)
frontend/   React + MUI + TanStack Query UI
docs/       coverage, API examples, screenshots
```

Backend modules: `common`, `config`, `database`, `health`, `mock-hcm`, `hcm`,
`balances`, `time-off-requests`. The dependency graph is acyclic; the
`IHCMClient` seam (in `hcm`) is the only place a real HCM adapter would replace
`MockHCMClient`.

## Commands

Backend (run from `backend/`):

```bash
npm install
npm run seed         # seed mock HCM + local balances
npm run start:dev    # serve on :3000, Swagger at /docs
npm run build        # tsc build (must pass)
npm run lint         # eslint (must pass, zero warnings)
npm test             # jest + supertest (must pass)
npm run test:cov     # coverage
```

Frontend (run from `frontend/`):

```bash
npm install
npm run dev          # :5173
npm run build        # tsc -b + vite build (must pass)
npm run lint
```

## Definition of done

A change is done only when, for every package it touches: `build` passes, `lint`
passes with zero warnings, and `test` passes. Never leave the tree in a broken
state, and never claim a command passed without running it.

## Code conventions (hard rules)

These apply to every file in both packages.

- No comments, docstrings, or JSDoc. Code must be self-documenting; narrative
  lives in `TRD.md`, `README.md`, and this file.
- No emojis, em-dashes, en-dashes, or Unicode arrows. Use the ASCII `->` if a
  literal arrow is unavoidable.
- English-only identifiers. No filler prepositions in names.
- Acronyms are uppercase in PascalCase identifiers: `HCM`, `DTO`, `API`, `UUID`
  (for example `MockHCMService`, `HCMBatchSyncDTO`, `IHCMClient`). In camelCase
  members the API contract spelling wins (`hcmAvailableDays`, `hcmReferenceId`).
- No `any` in TypeScript; every function has an explicit return type; nullable
  values are handled explicitly.
- No magic numbers or strings. Validation bounds live in
  `common/constants/*`; runtime configuration lives in `config/`.
- No `console.log`, `debugger`, or stray debug logging in committed code. Use the
  Nest `Logger`.
- No dead code: no unused imports, variables, or parameters; no statements after
  `return`; complete refactors remove the old path in the same change.
- TypeScript naming: `camelCase` values and functions, `PascalCase` classes and
  components, `UPPER_SNAKE_CASE` constants, `I` prefix for interfaces, `T` prefix
  for type aliases.

## Architecture rules

- Controllers stay thin: parse, validate via DTO, delegate to a service, map to a
  response DTO. No business logic in controllers.
- Services hold business logic. Persistence goes through TypeORM repositories or
  the transaction `EntityManager`.
- Every entry point validates input with class-validator DTOs; the global pipe
  runs with `whitelist`, `forbidNonWhitelisted`, and `transform`.
- Primary keys are UUID7 (`uuidv7`). List endpoints use the cursor helper in
  `common/pagination`. Responses use the response DTO mappers, never raw
  entities.
- Errors are thrown as `DomainException` subclasses with a stable `ErrorCode`;
  the global filter renders the consistent envelope. Do not return ad-hoc error
  shapes or leak stack traces.

## The concurrency invariant (do not violate)

SQLite (better-sqlite3) is a single synchronous writer. Correctness depends on
two rules that every balance- or status-mutating path must follow.

1. All database writes go through `TransactionRunner`
   (`runInTransaction` for multi-statement units, `runExclusive` for single
   guarded statements). Never call `dataSource.transaction(...)` directly and
   never issue a write outside the mutex; concurrent transactions on the shared
   connection collide and lose updates.
2. Balance changes use atomic conditional updates, not read-modify-write. The
   guard lives in the SQL `WHERE` clause and the outcome is read from
   `result.affected`. All queries are parameterized; never concatenate user
   input into SQL.

Do not nest mutex acquisitions. The approve flow runs phase A (status
transition) and phase C (finalize) as separate `runInTransaction` calls with the
external HCM call in between, so a database transaction is never held across an
HCM call.

When adding a new state-mutating endpoint, model it on the existing
reserve/release/approve methods in `balances` and `time-off-requests`.

## Testing conventions

- Prefer end-to-end and integration tests (Jest + Supertest) over isolated unit
  tests. The mock HCM is part of the suite.
- Arrange-Act-Assert; cover the positive path and at least one negative path per
  behavior.
- Mocks respect contracts: a test double for `IHCMClient` implements the
  interface (see `createTechnicalFailureHcmClient` in `test/test-utils.ts`).
- Each e2e spec boots an isolated in-memory database via `createTestApp` and
  resets tables between tests. Any new concurrency behavior gets a concurrency
  test.

## Security

- No secrets in the repo; only `.env.example`. Configuration is environment
  driven through `config/`.
- Parameterized queries only. Validate every external input.
- Auth, authorization, and rate limiting are intentionally out of scope for v1
  and documented as future work; do not add ad-hoc auth.

## Frontend conventions

- Feature-based modules under `src/features/<feature>` with an API file, a
  TanStack Query hooks file, and components.
- Server state via TanStack Query; forms via React Hook Form with Zod schemas.
- Styling via MUI components and the `sx` prop with theme tokens. No raw inline
  `style` objects. MUI v9 moved layout props such as `alignItems` and
  `justifyContent` into `sx`.
- UI text is English; identifiers are English.
