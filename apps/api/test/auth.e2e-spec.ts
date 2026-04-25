import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { buildApp } from './utils';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await buildApp();
  });
  afterAll(async () => {
    await app.close();
  });

  const email = `e2e-${Date.now()}@example.com`;

  it('register requires internal secret', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, password: 'password1', name: 'E2E' })
      .expect(401);
  });

  it('register + verify-credentials succeeds with correct internal secret', async () => {
    const secret = process.env.INTERNAL_API_SECRET!;
    const reg = await request(app.getHttpServer())
      .post('/auth/register')
      .set('x-internal-secret', secret)
      .send({ email, password: 'password1', name: 'E2E' })
      .expect(201);
    expect(reg.body.email).toBe(email);

    const ok = await request(app.getHttpServer())
      .post('/auth/verify-credentials')
      .set('x-internal-secret', secret)
      .send({ email, password: 'password1' })
      .expect(200);
    expect(ok.body.user.email).toBe(email);

    const bad = await request(app.getHttpServer())
      .post('/auth/verify-credentials')
      .set('x-internal-secret', secret)
      .send({ email, password: 'wrong' })
      .expect(200);
    expect(bad.body.user).toBeNull();
  });
});
