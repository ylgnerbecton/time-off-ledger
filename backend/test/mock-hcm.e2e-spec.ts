import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, httpServer, resetDatabase } from './test-utils';

describe('Mock HCM (e2e)', () => {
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

  async function setBalance(
    employeeId: string,
    locationId: string,
    availableDays: number,
  ): Promise<void> {
    await request(httpServer(app))
      .put(`/mock-hcm/balances/${employeeId}/${locationId}`)
      .send({ availableDays })
      .expect(200);
  }

  it('sets and reads a balance', async () => {
    await setBalance('emp-001', 'loc-us', 10);

    const response = await request(httpServer(app))
      .get('/mock-hcm/balances/emp-001/loc-us')
      .expect(200);

    expect(response.body).toEqual({
      employeeId: 'emp-001',
      locationId: 'loc-us',
      availableDays: 10,
    });
  });

  it('returns 404 for an unknown balance', async () => {
    const response = await request(httpServer(app))
      .get('/mock-hcm/balances/ghost/loc-zz')
      .expect(404);

    expect(response.body.error).toBe('HCM_BALANCE_NOT_FOUND');
  });

  it('applies a positive adjustment', async () => {
    await setBalance('emp-001', 'loc-us', 10);

    const response = await request(httpServer(app))
      .post('/mock-hcm/balances/emp-001/loc-us/adjust')
      .send({ deltaDays: 2, reason: 'Work anniversary bonus' })
      .expect(201);

    expect(response.body.availableDays).toBe(12);
  });

  it('rejects an adjustment that would drive the balance below zero', async () => {
    await setBalance('emp-001', 'loc-us', 1);

    const response = await request(httpServer(app))
      .post('/mock-hcm/balances/emp-001/loc-us/adjust')
      .send({ deltaDays: -5 })
      .expect(422);

    expect(response.body.error).toBe('HCM_INSUFFICIENT_BALANCE');
  });

  it('files a time-off debit and decrements the balance', async () => {
    await setBalance('emp-001', 'loc-us', 10);

    const response = await request(httpServer(app))
      .post('/mock-hcm/time-off')
      .send({
        requestId: 'req-1',
        employeeId: 'emp-001',
        locationId: 'loc-us',
        days: 3,
      })
      .expect(200);

    expect(response.body.remainingBalance).toBe(7);
    expect(response.body.hcmReferenceId).toBeDefined();
  });

  it('rejects filing with insufficient balance', async () => {
    await setBalance('emp-001', 'loc-us', 2);

    const response = await request(httpServer(app))
      .post('/mock-hcm/time-off')
      .send({
        requestId: 'req-1',
        employeeId: 'emp-001',
        locationId: 'loc-us',
        days: 5,
      })
      .expect(422);

    expect(response.body.error).toBe('HCM_INSUFFICIENT_BALANCE');
  });

  it('rejects filing for an unknown dimension', async () => {
    const response = await request(httpServer(app))
      .post('/mock-hcm/time-off')
      .send({
        requestId: 'req-1',
        employeeId: 'ghost',
        locationId: 'loc-zz',
        days: 1,
      })
      .expect(422);

    expect(response.body.error).toBe('HCM_INVALID_DIMENSIONS');
  });

  it('returns the full batch corpus', async () => {
    await setBalance('emp-001', 'loc-us', 10);
    await setBalance('emp-002', 'loc-br', 8);

    const response = await request(httpServer(app))
      .get('/mock-hcm/balances/batch')
      .expect(200);

    expect(response.body.balances).toHaveLength(2);
  });

  it('rejects an invalid payload with a validation error', async () => {
    const response = await request(httpServer(app))
      .put('/mock-hcm/balances/emp-001/loc-us')
      .send({ availableDays: -5, unexpected: true })
      .expect(400);

    expect(response.body.error).toBe('VALIDATION_ERROR');
    expect(response.body.details.length).toBeGreaterThan(0);
  });
});
