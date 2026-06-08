# API Examples

Base URL: `http://localhost:3000`. Start the backend with `npm run start:dev` and
seed demo data with `npm run seed`. Interactive docs are at `/docs`.

Seeded dimensions: employees `emp-001`, `emp-002`, `emp-003`; locations
`loc-us`, `loc-br`, `loc-ca`.

## Health

```bash
curl http://localhost:3000/health
# { "status": "ok" }
```

## Balances

Read a local balance:

```bash
curl http://localhost:3000/balances/emp-001/loc-us
# {
#   "employeeId": "emp-001", "locationId": "loc-us",
#   "hcmAvailableDays": 10, "reservedDays": 0, "availableToRequest": 10,
#   "version": 0, "lastHcmSyncAt": "2026-06-08T10:00:00.000Z"
# }
```

Refresh from HCM before reading:

```bash
curl "http://localhost:3000/balances/emp-001/loc-us?refreshFromHcm=true"
```

List balances with cursor pagination:

```bash
curl "http://localhost:3000/balances?limit=2"
# {
#   "items": [ ... ],
#   "pageInfo": { "hasNextPage": true, "nextCursor": "MDE5ZWE1...", "limit": 2 }
# }
curl "http://localhost:3000/balances?limit=2&cursor=MDE5ZWE1..."
```

## Time-off requests

Create (reserves balance, optional idempotency key):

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
# 201 { "id": "...", "status": "PENDING_APPROVAL", ... }
```

Insufficient balance:

```bash
# 409 { "error": "INSUFFICIENT_BALANCE", "message": "...", ... }
```

Get one, list with filters:

```bash
curl http://localhost:3000/time-off-requests/{id}
curl "http://localhost:3000/time-off-requests?status=PENDING_APPROVAL&limit=10"
curl "http://localhost:3000/time-off-requests?employeeId=emp-001&locationId=loc-us"
```

Approve (files against HCM):

```bash
curl -X POST http://localhost:3000/time-off-requests/{id}/approve \
  -H "Content-Type: application/json" \
  -d '{ "managerId": "mgr-001" }'
# 200 { "id": "...", "status": "APPROVED", "hcmReferenceId": "...", ... }
```

Reject and cancel:

```bash
curl -X POST http://localhost:3000/time-off-requests/{id}/reject \
  -H "Content-Type: application/json" \
  -d '{ "managerId": "mgr-001", "reason": "Too many team members are out." }'

curl -X POST http://localhost:3000/time-off-requests/{id}/cancel \
  -H "Content-Type: application/json" \
  -d '{ "reason": "Employee changed plans." }'
```

## HCM batch sync

```bash
curl -X POST http://localhost:3000/hcm/balances/batch \
  -H "Content-Type: application/json" \
  -d '{
    "source": "mock-hcm",
    "balances": [
      { "employeeId": "emp-001", "locationId": "loc-us", "availableDays": 12 },
      { "employeeId": "emp-002", "locationId": "loc-br", "availableDays": 8 }
    ]
  }'
# {
#   "processed": 2, "updated": 2,
#   "warnings": [
#     { "employeeId": "emp-001", "locationId": "loc-us",
#       "type": "OVER_RESERVED", "message": "Reserved days exceed HCM available days." }
#   ]
# }
```

## Mock HCM (simulated external system)

```bash
# read
curl http://localhost:3000/mock-hcm/balances/emp-001/loc-us
# seed / overwrite
curl -X PUT http://localhost:3000/mock-hcm/balances/emp-001/loc-us \
  -H "Content-Type: application/json" -d '{ "availableDays": 10 }'
# external adjustment (anniversary bonus)
curl -X POST http://localhost:3000/mock-hcm/balances/emp-001/loc-us/adjust \
  -H "Content-Type: application/json" \
  -d '{ "deltaDays": 2, "reason": "Work anniversary bonus" }'
# file a debit directly
curl -X POST http://localhost:3000/mock-hcm/time-off \
  -H "Content-Type: application/json" \
  -d '{ "requestId": "req-1", "employeeId": "emp-001", "locationId": "loc-us", "days": 3 }'
# { "hcmReferenceId": "...", "remainingBalance": 7, ... }
# full corpus
curl http://localhost:3000/mock-hcm/balances/batch
```

## Demonstrating an independent HCM change

```bash
# Employee has 10 days locally; reserve 3.
curl -X POST http://localhost:3000/time-off-requests \
  -H "Content-Type: application/json" \
  -d '{ "employeeId":"emp-001","locationId":"loc-us","startDate":"2026-07-01","endDate":"2026-07-03","requestedDays":3 }'

# HCM grants 2 more days externally.
curl -X POST http://localhost:3000/mock-hcm/balances/emp-001/loc-us/adjust \
  -H "Content-Type: application/json" -d '{ "deltaDays": 2 }'

# Refresh: hcmAvailableDays becomes 12, reservedDays stays 3, availableToRequest is 9.
curl "http://localhost:3000/balances/emp-001/loc-us?refreshFromHcm=true"
```
