# AI Interaction Log

This project was built in a single session by an AI coding agent (Claude, via Claude Code).
This log records the meaningful prompts, what the agent produced, the corrections that were
needed, and an honest reflection. Nothing here is fabricated; every correction below is a
problem that actually came up during the build and was fixed before moving on.

## Initial prompt

Summarized: build the Time-Off Ledger from the local `INSTRUCTIONS.md` and `PROJECT.md` and
publish it as a public GitHub repository. Stack fixed as NestJS + TypeScript + SQLite (TypeORM)
+ Jest on the backend, with a React + MUI frontend added on top. Deliverables: the full
lifecycle and balance-integrity logic, rigorous tests including concurrency, cursor pagination,
Swagger, an AGENTS guide, a worthy README with Swagger and frontend screenshots, and a strict
house style (no comments, English identifiers, uppercase acronyms, no `any`, no magic numbers).
Everything had to be 100 percent, not just the tests.

## Phase 1: de-risking the hardest assumptions before building

Before writing domain code the agent wrote five throwaway probes against TypeORM and
better-sqlite3, because the whole design rests on two behaviors:

- Raw `dataSource.query()` for an `UPDATE` returns `lastInsertRowid`, not the affected-row
  count (both a successful and a no-op update returned `1`). Decision: use
  `QueryBuilder.update().execute()` and read `result.affected`, which the probe confirmed is
  correct (0 when the guard fails, 1 when it passes).
- A parameterized `SET` expression (`reserved_days + :days`) and a set-only `:now` parameter
  both substitute correctly, so the atomic update stays fully parameterized.
- The critical one: firing five concurrent `dataSource.transaction()` calls on the single
  better-sqlite3 connection produced four "cannot start a transaction within a transaction"
  errors and lost every update (final value 0). A promise-chain mutex made the same five
  transactions serialize correctly (final value 5).

These probes turned two wrong assumptions into the core of the design before any feature code
existed.

## Phase 2: backend

The agent generated the layered backend (common, config, database, health, mock-hcm, hcm,
balances, time-off-requests): TypeORM entities with a snake-case naming strategy and an
ISO-8601 timestamp transformer, the `TransactionRunner` write mutex, atomic reserve / release /
HCM-debit, the mock HCM with a defensive atomic debit, the `IHCMClient` seam, a global
exception filter with a consistent error envelope and correlation ids, cursor pagination, and
Swagger. It booted the app and exercised every endpoint with curl, including the HCM rejection
and over-reservation paths, before writing the test suite.

Correction made: with `isolatedModules` and `emitDecoratorMetadata`, the injected `IHCMClient`
interface in a decorated constructor failed to compile (TS1272). The agent switched those
imports to `import { HCM_CLIENT, type IHCMClient }`.

## Phase 3: tests, and a real flake diagnosed

The agent wrote 47 Jest + Supertest tests across eight suites and ran them. The first full run
had one failure: the ten-concurrent-requests test failed with `read ECONNRESET`, so its
balance-integrity assertions never ran.

Root cause diagnosed: Supertest, given an in-process server that is not yet listening, races to
bind a port per request; ten simultaneous requests reset connections. This was a transport
flake, not a logic bug. Fix: the test app calls `app.listen(0)` once so Supertest reuses a
single listening socket. The re-run was 47 of 47 passing at about 95 percent statement
coverage, and the concurrency guarantees (one of two 7-day requests, five of ten 2-day
requests, single HCM debit on duplicate approval) all held.

## Phase 4: frontend

The agent generated the Vite + React + MUI + TanStack Query dashboard (React Hook Form and Zod
for the create dialog), with paginated balances and the request lifecycle.

Correction made: the build failed because the installed MUI was v9, which removed the direct
system props the agent first used (`alignItems` and `justifyContent` on `Stack`, `fontFamily`
and `fontWeight` on `Typography`). The agent confirmed this by reading `StackOwnProps` in
`node_modules` and moved those props into the `sx` prop, after which the build and lint passed.

## Phase 5: screenshots and documentation

The agent seeded demo data across all request statuses, then drove the locally installed Chrome
through Playwright (no browser download) to capture the requests view, the balances view, and
the Swagger UI into `docs/images/`. It wrote the TRD, README, AGENTS guide, coverage summary,
and API examples, then created and pushed the public repository.

## Follow-up: CI

A "continue" prompt led the agent to add a GitHub Actions pipeline (backend lint, build, test;
frontend lint, build).

Corrections made: re-linting after the tests were added surfaced 71 `no-unsafe-member-access`
errors on Supertest's `any`-typed `response.body`. The agent scoped an ESLint override to test
files only (keeping `src` strict) and separately fixed two genuine issues properly rather than
suppressing them: an `async` stub method with no `await`, and an enum compared to a string
literal. It then bumped `checkout` and `setup-node` to v5 to clear the Node 20 deprecation and
watched the run go green.

## Follow-up: architecture diagrams and history hygiene

A later prompt pointed out there was no architecture drawing. The agent authored three Mermaid
diagrams (component, lifecycle state machine, create-and-approve sequence) and rendered them to
PNG by driving local Mermaid through Playwright.

Correction made: the bundled Mermaid global was the module namespace, so the API was under
`.default`, not the namespace object directly. A final prompt required removing the assessment
brief from the repository, consolidating to a single commit, and removing the AI as a git
contributor; the agent gitignored `INSTRUCTIONS.md` and `PROJECT.md`, rebuilt history as one
commit authored solely by the owner, and recreated the repository.

## Reflection

- Where AI helped most: de-risking the riskiest assumptions with small throwaway probes before
  building anything, scaffolding a consistent layered NestJS codebase fast, and writing the
  concurrency-correct SQL (atomic conditional updates, the write mutex) together with the tests
  that prove it.
- Where it was risky or wrong: the initial instinct that a raw `UPDATE` returns affected rows,
  and that concurrent `dataSource.transaction()` would just work on SQLite, were both wrong and
  would have caused silent data loss. They were caught only because the assumptions were
  probed and the concurrency tests were actually run, not reasoned about in the abstract.
- What needed manual review: the approve flow deliberately not nesting the mutex or holding a
  transaction across the external HCM call, ISO timestamp handling through a transformer instead
  of `CURRENT_TIMESTAMP`, and route ordering.
- External library surprises that required correction: MUI v9 moving layout props to `sx`,
  `isolatedModules` requiring `import type` for the injected interface, and Supertest's
  `any`-typed bodies tripping the strict lint.
- What would improve with more time: idempotency persistence with a TTL, a defined recovery
  path out of `HCM_ERROR`, and a small load test to characterize ingestion under sustained
  concurrency.
