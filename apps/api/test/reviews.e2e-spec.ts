import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { buildApp, tokenFor } from './utils';

describe('Reviews (e2e)', () => {
  let app: INestApplication;
  let token: string;

  beforeAll(async () => {
    app = await buildApp();
    const secret = process.env.INTERNAL_API_SECRET!;
    const email = `rev-${Date.now()}@example.com`;
    const reg = await request(app.getHttpServer())
      .post('/auth/register')
      .set('x-internal-secret', secret)
      .send({ email, password: 'password1', name: 'Rev' })
      .expect(201);
    token = tokenFor(app, { sub: reg.body.id, email });
  });
  afterAll(async () => {
    await app.close();
  });

  it('public can list products', async () => {
    const res = await request(app.getHttpServer()).get('/products').expect(200);
    expect(Array.isArray(res.body.items)).toBe(true);
  });

  it('full review CRUD round-trip', async () => {
    const list = await request(app.getHttpServer()).get('/products').expect(200);
    const slug: string = list.body.items[0].slug;

    await request(app.getHttpServer())
      .post(`/products/${slug}/reviews`)
      .send({ rating: 5, title: 'Great', body: 'Loved it' })
      .expect(401);

    const created = await request(app.getHttpServer())
      .post(`/products/${slug}/reviews`)
      .set('Authorization', `Bearer ${token}`)
      .send({ rating: 5, title: 'Great', body: 'Loved it' })
      .expect(201);
    expect(created.body.rating).toBe(5);

    const dup = await request(app.getHttpServer())
      .post(`/products/${slug}/reviews`)
      .set('Authorization', `Bearer ${token}`)
      .send({ rating: 4, title: 'Again', body: 'No' })
      .expect(409);
    expect(dup.body.error.code).toBe('REVIEW_EXISTS');

    const updated = await request(app.getHttpServer())
      .patch(`/reviews/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Updated' })
      .expect(200);
    expect(updated.body.title).toBe('Updated');

    await request(app.getHttpServer())
      .delete(`/reviews/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);

    const recreated = await request(app.getHttpServer())
      .post(`/products/${slug}/reviews`)
      .set('Authorization', `Bearer ${token}`)
      .send({ rating: 4, title: 'Second', body: 'After delete' })
      .expect(201);
    expect(recreated.body.rating).toBe(4);
  });
});
