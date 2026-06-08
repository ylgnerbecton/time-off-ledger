import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { BalanceLedgerEntry } from '../src/balances/entities/balance-ledger-entry.entity';
import { BalanceLedgerEntryType } from '../src/balances/entities/balance-ledger-entry-type.enum';
import { createTestApp, httpServer, resetDatabase } from './test-utils';

interface ICreatedRequest {
  id: string;
  status: string;
}

describe('Time-Off Requests (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app);
  });

  async function setHcmBalance(
    employeeId: string,
    locationId: string,
    availableDays: number,
  ): Promise<void> {
    await request(httpServer(app))
      .put(`/mock-hcm/balances/${employeeId}/${locationId}`)
      .send({ availableDays })
      .expect(200);
  }

  async function createPending(
    employeeId: string,
    locationId: string,
    requestedDays: number,
  ): Promise<ICreatedRequest> {
    const response = await request(httpServer(app))
      .post('/time-off-requests')
      .send({
        employeeId,
        locationId,
        startDate: '2026-07-01',
        endDate: '2026-07-05',
        requestedDays,
      })
      .expect(201);
    return response.body as ICreatedRequest;
  }

  async function readBalance(
    employeeId: string,
    locationId: string,
  ): Promise<{
    reservedDays: number;
    availableToRequest: number;
    hcmAvailableDays: number;
  }> {
    const response = await request(httpServer(app))
      .get(`/balances/${employeeId}/${locationId}`)
      .expect(200);
    return response.body;
  }

  it('creates a pending request and reserves balance locally', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);

    const created = await createPending('emp-001', 'loc-us', 3);

    expect(created.status).toBe('PENDING_APPROVAL');
    const balance = await readBalance('emp-001', 'loc-us');
    expect(balance.reservedDays).toBe(3);
    expect(balance.availableToRequest).toBe(7);
  });

  it('writes a reservation ledger entry on creation', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    const created = await createPending('emp-001', 'loc-us', 3);

    const dataSource = app.get(DataSource);
    const entries = await dataSource
      .getRepository(BalanceLedgerEntry)
      .find({ where: { relatedRequestId: created.id } });

    expect(
      entries.some(
        (entry) => entry.type === BalanceLedgerEntryType.ReservationCreated,
      ),
    ).toBe(true);
  });

  it('rejects creation when the balance is insufficient', async () => {
    await setHcmBalance('emp-001', 'loc-us', 2);

    const response = await request(httpServer(app))
      .post('/time-off-requests')
      .send({
        employeeId: 'emp-001',
        locationId: 'loc-us',
        startDate: '2026-07-01',
        endDate: '2026-07-05',
        requestedDays: 3,
      })
      .expect(409);

    expect(response.body.error).toBe('INSUFFICIENT_BALANCE');
  });

  it('rejects an inverted date range', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);

    const response = await request(httpServer(app))
      .post('/time-off-requests')
      .send({
        employeeId: 'emp-001',
        locationId: 'loc-us',
        startDate: '2026-07-05',
        endDate: '2026-07-01',
        requestedDays: 1,
      })
      .expect(400);

    expect(response.body.error).toBe('INVALID_DATE_RANGE');
  });

  it('rejects a non-positive requestedDays at validation', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);

    const response = await request(httpServer(app))
      .post('/time-off-requests')
      .send({
        employeeId: 'emp-001',
        locationId: 'loc-us',
        startDate: '2026-07-01',
        endDate: '2026-07-05',
        requestedDays: 0,
      })
      .expect(400);

    expect(response.body.error).toBe('VALIDATION_ERROR');
  });

  it('returns 404 when creating against an unknown HCM dimension', async () => {
    const response = await request(httpServer(app))
      .post('/time-off-requests')
      .send({
        employeeId: 'ghost',
        locationId: 'loc-zz',
        startDate: '2026-07-01',
        endDate: '2026-07-05',
        requestedDays: 1,
      })
      .expect(404);

    expect(response.body.error).toBe('HCM_BALANCE_NOT_FOUND');
  });

  it('fetches a request by id and 404s for unknown ids', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    const created = await createPending('emp-001', 'loc-us', 2);

    await request(httpServer(app))
      .get(`/time-off-requests/${created.id}`)
      .expect(200);

    const missing = await request(httpServer(app))
      .get('/time-off-requests/019ea000-0000-7000-8000-000000000000')
      .expect(404);
    expect(missing.body.error).toBe('REQUEST_NOT_FOUND');
  });

  it('approves a pending request and files it with HCM', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    const created = await createPending('emp-001', 'loc-us', 3);

    const response = await request(httpServer(app))
      .post(`/time-off-requests/${created.id}/approve`)
      .send({ managerId: 'mgr-001' })
      .expect(200);

    expect(response.body.status).toBe('APPROVED');
    expect(response.body.hcmReferenceId).toBeTruthy();
    expect(response.body.approvedAt).toBeTruthy();

    const balance = await readBalance('emp-001', 'loc-us');
    expect(balance.reservedDays).toBe(0);
    expect(balance.hcmAvailableDays).toBe(7);

    const hcm = await request(httpServer(app))
      .get('/mock-hcm/balances/emp-001/loc-us')
      .expect(200);
    expect(hcm.body.availableDays).toBe(7);
  });

  it('rejects a pending request and releases the reservation', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    const created = await createPending('emp-001', 'loc-us', 3);

    const response = await request(httpServer(app))
      .post(`/time-off-requests/${created.id}/reject`)
      .send({ managerId: 'mgr-001', reason: 'Coverage gap' })
      .expect(200);

    expect(response.body.status).toBe('REJECTED');
    const balance = await readBalance('emp-001', 'loc-us');
    expect(balance.reservedDays).toBe(0);
    expect(balance.availableToRequest).toBe(10);
  });

  it('cancels a pending request and releases the reservation', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    const created = await createPending('emp-001', 'loc-us', 3);

    const response = await request(httpServer(app))
      .post(`/time-off-requests/${created.id}/cancel`)
      .send({ reason: 'Plans changed' })
      .expect(200);

    expect(response.body.status).toBe('CANCELLED');
    const balance = await readBalance('emp-001', 'loc-us');
    expect(balance.reservedDays).toBe(0);
  });

  it('refuses to approve a request that is not pending', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    const created = await createPending('emp-001', 'loc-us', 3);
    await request(httpServer(app))
      .post(`/time-off-requests/${created.id}/cancel`)
      .send({})
      .expect(200);

    const response = await request(httpServer(app))
      .post(`/time-off-requests/${created.id}/approve`)
      .send({ managerId: 'mgr-001' })
      .expect(409);

    expect(response.body.error).toBe('INVALID_STATUS_TRANSITION');
  });

  it('refuses to cancel an approved request (out of scope in v1)', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    const created = await createPending('emp-001', 'loc-us', 3);
    await request(httpServer(app))
      .post(`/time-off-requests/${created.id}/approve`)
      .send({ managerId: 'mgr-001' })
      .expect(200);

    const response = await request(httpServer(app))
      .post(`/time-off-requests/${created.id}/cancel`)
      .send({})
      .expect(409);

    expect(response.body.error).toBe('INVALID_STATUS_TRANSITION');
  });

  it('lists requests filtered by status with pagination', async () => {
    await setHcmBalance('emp-001', 'loc-us', 20);
    const first = await createPending('emp-001', 'loc-us', 2);
    await createPending('emp-001', 'loc-us', 2);
    await request(httpServer(app))
      .post(`/time-off-requests/${first.id}/cancel`)
      .send({})
      .expect(200);

    const pending = await request(httpServer(app))
      .get('/time-off-requests?status=PENDING_APPROVAL&limit=10')
      .expect(200);
    expect(pending.body.items).toHaveLength(1);
    expect(pending.body.items[0].status).toBe('PENDING_APPROVAL');

    const cancelled = await request(httpServer(app))
      .get('/time-off-requests?status=CANCELLED')
      .expect(200);
    expect(cancelled.body.items).toHaveLength(1);
  });

  it('treats a repeated idempotency key as a replay without double reserving', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);

    const first = await request(httpServer(app))
      .post('/time-off-requests')
      .set('Idempotency-Key', 'replay-key')
      .send({
        employeeId: 'emp-001',
        locationId: 'loc-us',
        startDate: '2026-07-01',
        endDate: '2026-07-05',
        requestedDays: 3,
      })
      .expect(201);

    const replay = await request(httpServer(app))
      .post('/time-off-requests')
      .set('Idempotency-Key', 'replay-key')
      .send({
        employeeId: 'emp-001',
        locationId: 'loc-us',
        startDate: '2026-07-01',
        endDate: '2026-07-05',
        requestedDays: 3,
      })
      .expect(201);

    expect(replay.body.id).toBe(first.body.id);
    const balance = await readBalance('emp-001', 'loc-us');
    expect(balance.reservedDays).toBe(3);
  });
});
