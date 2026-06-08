import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { HCM_CLIENT } from '../src/hcm/hcm-client.interface';
import {
  createTechnicalFailureHcmClient,
  createTestApp,
  httpServer,
  resetDatabase,
} from './test-utils';

describe('HCM Synchronization (e2e)', () => {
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
  ): Promise<string> {
    const response = await request(httpServer(app))
      .post('/time-off-requests')
      .send({
        employeeId,
        locationId,
        startDate: '2026-07-01',
        endDate: '2026-07-10',
        requestedDays,
      })
      .expect(201);
    return response.body.id as string;
  }

  it('updates multiple balances from a batch sync while keeping reservations', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    await createPending('emp-001', 'loc-us', 8);

    const response = await request(httpServer(app))
      .post('/hcm/balances/batch')
      .send({
        source: 'mock-hcm',
        balances: [
          { employeeId: 'emp-001', locationId: 'loc-us', availableDays: 5 },
          { employeeId: 'emp-002', locationId: 'loc-br', availableDays: 8 },
        ],
      })
      .expect(200);

    expect(response.body.processed).toBe(2);
    expect(response.body.warnings).toContainEqual(
      expect.objectContaining({
        employeeId: 'emp-001',
        locationId: 'loc-us',
        type: 'OVER_RESERVED',
      }),
    );

    const balance = await request(httpServer(app))
      .get('/balances/emp-001/loc-us')
      .expect(200);
    expect(balance.body.hcmAvailableDays).toBe(5);
    expect(balance.body.reservedDays).toBe(8);
    expect(balance.body.availableToRequest).toBe(0);
  });

  it('marks a request HCM_REJECTED and releases the reservation when HCM rejects', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    const requestId = await createPending('emp-001', 'loc-us', 5);

    await setHcmBalance('emp-001', 'loc-us', 2);

    const response = await request(httpServer(app))
      .post(`/time-off-requests/${requestId}/approve`)
      .send({ managerId: 'mgr-001' })
      .expect(200);

    expect(response.body.status).toBe('HCM_REJECTED');
    expect(response.body.hcmError).toBeTruthy();

    const balance = await request(httpServer(app))
      .get('/balances/emp-001/loc-us')
      .expect(200);
    expect(balance.body.reservedDays).toBe(0);
  });

  it('refreshes from HCM before reserving so stale local balance cannot overspend', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    await request(httpServer(app))
      .get('/balances/emp-001/loc-us?refreshFromHcm=true')
      .expect(200);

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

    const balance = await request(httpServer(app))
      .get('/balances/emp-001/loc-us')
      .expect(200);
    expect(balance.body.hcmAvailableDays).toBe(2);
  });
});

describe('HCM technical failure during approval (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp((builder) => {
      builder
        .overrideProvider(HCM_CLIENT)
        .useValue(createTechnicalFailureHcmClient(10));
    });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app);
  });

  it('marks the request HCM_ERROR and retains the reservation', async () => {
    const created = await request(httpServer(app))
      .post('/time-off-requests')
      .send({
        employeeId: 'emp-001',
        locationId: 'loc-us',
        startDate: '2026-07-01',
        endDate: '2026-07-05',
        requestedDays: 3,
      })
      .expect(201);

    const response = await request(httpServer(app))
      .post(`/time-off-requests/${created.body.id}/approve`)
      .send({ managerId: 'mgr-001' })
      .expect(200);

    expect(response.body.status).toBe('HCM_ERROR');
    expect(response.body.hcmError).toBeTruthy();

    const balance = await request(httpServer(app))
      .get('/balances/emp-001/loc-us')
      .expect(200);
    expect(balance.body.reservedDays).toBe(3);
  });
});
