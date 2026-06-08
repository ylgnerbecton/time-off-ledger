import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, httpServer } from './test-utils';

describe('Health (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns ok status', async () => {
    const response = await request(httpServer(app)).get('/health').expect(200);

    expect(response.body).toEqual({ status: 'ok' });
  });

  it('exposes a correlation id header on every response', async () => {
    const response = await request(httpServer(app)).get('/health').expect(200);

    expect(response.headers['x-correlation-id']).toBeDefined();
  });

  it('echoes an inbound correlation id header', async () => {
    const response = await request(httpServer(app))
      .get('/health')
      .set('X-Correlation-Id', 'caller-supplied-id')
      .expect(200);

    expect(response.headers['x-correlation-id']).toBe('caller-supplied-id');
  });

  it('returns a structured payload for unknown routes', async () => {
    const response = await request(httpServer(app))
      .get('/unknown-route')
      .expect(404);

    expect(response.body).toMatchObject({
      statusCode: 404,
      path: '/unknown-route',
    });
    expect(response.body.correlationId).toBeDefined();
  });
});
