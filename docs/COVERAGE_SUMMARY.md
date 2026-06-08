# Coverage Summary

Command:

```bash
cd backend
npm run test:cov
```

## Result

| Suites | Tests | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- | --- |
| 8 passed | 47 passed | 95.47% | 75.12% | 94.40% | 95.38% |

Coverage is collected from the same run that executes the end-to-end suite, so
the numbers reflect real behavior through the HTTP layer, the services, the
write mutex, SQLite, and the mock HCM, not isolated unit tests. Bootstrap and
declarative files (`main.ts`, `*.module.ts`, `*.interface.ts`, the seed, and the
data source) are excluded from collection.

## Critical paths

| Area | Statements |
| --- | --- |
| `balances.service.ts` (reserve, release, HCM debit, refresh, batch sync) | ~88% |
| `time-off-requests.service.ts` (create, approve, reject, cancel, idempotency) | ~88% |
| `mock-hcm.service.ts` (defensive atomic debit, adjust, set) | ~98% |
| controllers and DTOs | 100% |

## What the suite proves

- Health and the consistent error envelope, including unknown routes and
  validation failures (`test/app.e2e-spec.ts`, `test/mock-hcm.e2e-spec.ts`).
- The full mock HCM surface: set, read, adjust, defensive debit, insufficient and
  invalid-dimension rejection, batch corpus (`test/mock-hcm.e2e-spec.ts`).
- Balance retrieval, refresh-from-HCM, independent HCM change, and cursor
  pagination with filters (`test/balances.e2e-spec.ts`).
- The complete request lifecycle: create and reserve, ledger entry, insufficient
  balance, invalid date range, non-positive days, unknown dimension, get by id,
  approve, reject, cancel, invalid transitions, status-filtered pagination, and
  idempotent replay (`test/time-off-requests.e2e-spec.ts`).
- HCM synchronization: batch update with over-reservation warning, HCM business
  rejection during approval, refresh-before-reserve guarding a stale cache, and a
  stubbed HCM technical failure producing `HCM_ERROR` with the reservation
  retained (`test/hcm-sync.e2e-spec.ts`).
- Concurrency guarantees: two competing 7-day requests, ten competing 2-day
  requests, a concurrent duplicate approval, and concurrent same-key creation
  (`test/concurrency.e2e-spec.ts`).
- Pure units: cursor encode/decode and the snake-case naming strategy.

## Honest gaps

Branch coverage (75%) is lower than line coverage because of defensive branches
that the design is built to prevent from ever executing in the normal flow:
invariant guards such as `releaseReservation` or `applyHcmDebit` finding zero
affected rows, and a missing balance row inside `reserve`. These throw to surface
a corrupted state that the reservation model does not produce; they are kept as
guards rather than removed. The remaining uncovered branches are optional-field
permutations in DTOs and a few null branches in the date transformer and the
boolean environment parser. No critical business path is left untested.
