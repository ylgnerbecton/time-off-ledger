# Time-Off Ledger - Backend

NestJS microservice for time-off requests, balance integrity, and HCM
synchronization. This is the core of the assessment. See the repository root
[README](../README.md), [TRD](../TRD.md), and [AGENTS](../AGENTS.md) for the full
picture.

## Commands

```bash
npm install
npm run seed         # seed mock HCM balances and mirror local balances
npm run start:dev    # serve on http://localhost:3000 (Swagger at /docs)
npm run build        # nest build
npm run lint         # eslint
npm test             # jest + supertest
npm run test:cov     # coverage
npm run test:e2e     # end-to-end specs only
```

## Configuration

Copy `.env.example` to `.env` and adjust as needed. For tests the database is an
isolated in-memory SQLite instance; no `.env` is required.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `DATABASE_PATH` | `./data/time-off-ledger.sqlite` | SQLite file, or `:memory:` |
| `DATABASE_SYNCHRONIZE` | `true` | Create schema from entities |
| `DATABASE_LOGGING` | `false` | TypeORM query logging |
| `SWAGGER_ENABLED` | `true` | Serve Swagger UI at `/docs` |

## Layout

```
src/
  common/             exceptions, filter, interceptor, middleware, pagination
  config/             env configuration and validation
  database/           data source, snake-case naming, write mutex, seed
  health/             liveness
  mock-hcm/           simulated external HCM (source of truth)
  hcm/                IHCMClient seam + MockHCMClient + batch-sync controller
  balances/           local cache + reservation layer + audit ledger
  time-off-requests/  request lifecycle orchestrator
test/                 end-to-end and integration specs
```
