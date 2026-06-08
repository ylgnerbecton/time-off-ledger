import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type * as Supertest from 'supertest';
import { Server } from 'node:http';
import { createTestApp, httpServer, resetDatabase } from './test-utils';

describe('Concurrency and consistency (e2e)', () => {
  let app: INestApplication;
  let server: Server;

  beforeAll(async () => {
    app = await createTestApp();
    server = httpServer(app);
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
    await request(server)
      .put(`/mock-hcm/balances/${employeeId}/${locationId}`)
      .send({ availableDays })
      .expect(200);
  }

  function createRequest(
    employeeId: string,
    locationId: string,
    requestedDays: number,
  ): Supertest.Test {
    return request(server).post('/time-off-requests').send({
      employeeId,
      locationId,
      startDate: '2026-07-01',
      endDate: '2026-07-10',
      requestedDays,
    });
  }

  async function readBalance(
    employeeId: string,
    locationId: string,
  ): Promise<{ reservedDays: number; availableToRequest: number }> {
    const response = await request(server)
      .get(`/balances/${employeeId}/${locationId}`)
      .expect(200);
    return response.body;
  }

  it('allows only one of two competing 7-day requests on a 10-day balance', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);

    const responses = await Promise.all([
      createRequest('emp-001', 'loc-us', 7),
      createRequest('emp-001', 'loc-us', 7),
    ]);

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([201, 409]);

    const balance = await readBalance('emp-001', 'loc-us');
    expect(balance.reservedDays).toBe(7);
    expect(balance.availableToRequest).toBe(3);
  });

  it('admits exactly five of ten competing 2-day requests on a 10-day balance', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);

    const responses = await Promise.all(
      Array.from({ length: 10 }, () => createRequest('emp-001', 'loc-us', 2)),
    );

    const succeeded = responses.filter(
      (response) => response.status === 201,
    ).length;
    const rejected = responses.filter(
      (response) => response.status === 409,
    ).length;

    expect(succeeded).toBe(5);
    expect(rejected).toBe(5);

    const balance = await readBalance('emp-001', 'loc-us');
    expect(balance.reservedDays).toBe(10);
    expect(balance.availableToRequest).toBe(0);
  });

  it('debits HCM only once when an approval is sent twice concurrently', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    const created = await createRequest('emp-001', 'loc-us', 3).expect(201);
    const requestId = created.body.id as string;

    const responses = await Promise.all([
      request(server)
        .post(`/time-off-requests/${requestId}/approve`)
        .send({ managerId: 'mgr-001' }),
      request(server)
        .post(`/time-off-requests/${requestId}/approve`)
        .send({ managerId: 'mgr-001' }),
    ]);

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([200, 409]);

    const hcm = await request(server)
      .get('/mock-hcm/balances/emp-001/loc-us')
      .expect(200);
    expect(hcm.body.availableDays).toBe(7);
  });

  it('treats concurrent same-key creations as a single reservation', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);

    const responses = await Promise.all([
      createRequest('emp-001', 'loc-us', 3).set('Idempotency-Key', 'shared'),
      createRequest('emp-001', 'loc-us', 3).set('Idempotency-Key', 'shared'),
    ]);

    const ids = responses.map((response) => response.body.id);
    expect(ids[0]).toBe(ids[1]);

    const balance = await readBalance('emp-001', 'loc-us');
    expect(balance.reservedDays).toBe(3);
  });
});
