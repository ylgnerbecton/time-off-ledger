import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, httpServer, resetDatabase } from './test-utils';

describe('Balances (e2e)', () => {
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

  async function refreshLocal(
    employeeId: string,
    locationId: string,
  ): Promise<void> {
    await request(httpServer(app))
      .get(`/balances/${employeeId}/${locationId}?refreshFromHcm=true`)
      .expect(200);
  }

  it('creates a local balance by refreshing from HCM', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);

    const response = await request(httpServer(app))
      .get('/balances/emp-001/loc-us?refreshFromHcm=true')
      .expect(200);

    expect(response.body).toMatchObject({
      employeeId: 'emp-001',
      locationId: 'loc-us',
      hcmAvailableDays: 10,
      reservedDays: 0,
      availableToRequest: 10,
    });
    expect(response.body.lastHcmSyncAt).toBeTruthy();
  });

  it('returns 404 for a local balance that was never synced', async () => {
    const response = await request(httpServer(app))
      .get('/balances/emp-404/loc-us')
      .expect(404);

    expect(response.body.error).toBe('BALANCE_NOT_FOUND');
  });

  it('returns 404 when refreshing a dimension HCM does not know', async () => {
    const response = await request(httpServer(app))
      .get('/balances/ghost/loc-zz?refreshFromHcm=true')
      .expect(404);

    expect(response.body.error).toBe('HCM_BALANCE_NOT_FOUND');
  });

  it('reflects an independent HCM change after refresh', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    await refreshLocal('emp-001', 'loc-us');

    await request(httpServer(app))
      .post('/mock-hcm/balances/emp-001/loc-us/adjust')
      .send({ deltaDays: 2, reason: 'Work anniversary bonus' })
      .expect(201);

    const response = await request(httpServer(app))
      .get('/balances/emp-001/loc-us?refreshFromHcm=true')
      .expect(200);

    expect(response.body.hcmAvailableDays).toBe(12);
    expect(response.body.availableToRequest).toBe(12);
  });

  it('lists balances with cursor pagination', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    await setHcmBalance('emp-002', 'loc-us', 8);
    await setHcmBalance('emp-003', 'loc-us', 6);
    await refreshLocal('emp-001', 'loc-us');
    await refreshLocal('emp-002', 'loc-us');
    await refreshLocal('emp-003', 'loc-us');

    const firstPage = await request(httpServer(app))
      .get('/balances?limit=2')
      .expect(200);

    expect(firstPage.body.items).toHaveLength(2);
    expect(firstPage.body.pageInfo.hasNextPage).toBe(true);
    expect(firstPage.body.pageInfo.nextCursor).toBeTruthy();

    const secondPage = await request(httpServer(app))
      .get(`/balances?limit=2&cursor=${firstPage.body.pageInfo.nextCursor}`)
      .expect(200);

    expect(secondPage.body.items).toHaveLength(1);
    expect(secondPage.body.pageInfo.hasNextPage).toBe(false);

    const keys = [...firstPage.body.items, ...secondPage.body.items].map(
      (item: { employeeId: string }) => item.employeeId,
    );
    expect(new Set(keys).size).toBe(3);
  });

  it('filters balances by employeeId', async () => {
    await setHcmBalance('emp-001', 'loc-us', 10);
    await setHcmBalance('emp-002', 'loc-us', 8);
    await refreshLocal('emp-001', 'loc-us');
    await refreshLocal('emp-002', 'loc-us');

    const response = await request(httpServer(app))
      .get('/balances?employeeId=emp-002')
      .expect(200);

    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0].employeeId).toBe('emp-002');
  });
});
