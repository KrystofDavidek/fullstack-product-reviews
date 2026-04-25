import { ReviewsService, ReviewsRepository } from './reviews.service';

const repoFake = (): ReviewsRepository & { _store: any } => {
  const _store = {
    products: new Map([['s1', 'p1']]),
    reviews: [] as any[],
    seq: 0,
    users: new Map<string, any>([
      ['u1', { id: 'u1', name: 'U1', image: null }],
      ['u2', { id: 'u2', name: 'U2', image: null }],
    ]),
  };
  return {
    _store,
    async findProductIdBySlug(slug: string) {
      return _store.products.get(slug) ?? null;
    },
    async listForProduct(productId: string, q: any) {
      const items = _store.reviews.filter((r: any) => r.productId === productId && !r.deletedAt);
      items.sort((a: any, b: any) =>
        q.sort === 'topRated' ? b.rating - a.rating : b.createdAt.getTime() - a.createdAt.getTime(),
      );
      const total = items.length;
      const slice = items.slice((q.page - 1) * q.pageSize, q.page * q.pageSize);
      return { items: slice.map((r: any) => ({ ...r, user: _store.users.get(r.userId) })), total };
    },
    async findActiveByUserAndProduct(userId: string, productId: string) {
      const r = _store.reviews.find(
        (x: any) => x.userId === userId && x.productId === productId && !x.deletedAt,
      );
      return r ? { ...r, user: _store.users.get(r.userId) } : null;
    },
    async create(input: any) {
      _store.seq++;
      const r = {
        id: `r${_store.seq}`,
        ...input,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };
      _store.reviews.push(r);
      return { ...r, user: _store.users.get(input.userId) };
    },
    async findById(id: string) {
      const r = _store.reviews.find((x: any) => x.id === id);
      return r ? { ...r, user: _store.users.get(r.userId) } : null;
    },
    async update(id: string, patch: any) {
      const r = _store.reviews.find((x: any) => x.id === id)!;
      Object.assign(r, patch, { updatedAt: new Date() });
      return { ...r, user: _store.users.get(r.userId) };
    },
    async softDelete(id: string) {
      const r = _store.reviews.find((x: any) => x.id === id)!;
      r.deletedAt = new Date();
    },
  } as any;
};

describe('ReviewsService', () => {
  const auth = { id: 'u1', email: 'u1@x.y' };

  it('create rejects when product missing', async () => {
    const svc = new ReviewsService(repoFake());
    await expect(
      svc.create('missing', auth, { rating: 5, title: 't', body: 'b' }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('create succeeds and rejects second active review for same user/product', async () => {
    const svc = new ReviewsService(repoFake());
    const r = await svc.create('s1', auth, { rating: 5, title: 't', body: 'b' });
    expect(r.id).toBeDefined();
    await expect(
      svc.create('s1', auth, { rating: 4, title: 't2', body: 'b2' }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('update rejects when not owner', async () => {
    const svc = new ReviewsService(repoFake());
    const r = await svc.create('s1', auth, { rating: 5, title: 't', body: 'b' });
    await expect(
      svc.update(r.id, { id: 'u2', email: 'u2@x.y' }, { title: 'x' }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('update succeeds for owner', async () => {
    const svc = new ReviewsService(repoFake());
    const r = await svc.create('s1', auth, { rating: 5, title: 't', body: 'b' });
    const upd = await svc.update(r.id, auth, { title: 'new title' });
    expect(upd.title).toBe('new title');
  });

  it('soft-delete by owner allows new review afterwards', async () => {
    const svc = new ReviewsService(repoFake());
    const r = await svc.create('s1', auth, { rating: 5, title: 't', body: 'b' });
    await svc.delete(r.id, auth);
    const r2 = await svc.create('s1', auth, { rating: 4, title: 't2', body: 'b2' });
    expect(r2.id).toBeDefined();
  });

  it('delete rejects when not owner', async () => {
    const svc = new ReviewsService(repoFake());
    const r = await svc.create('s1', auth, { rating: 5, title: 't', body: 'b' });
    await expect(svc.delete(r.id, { id: 'u2', email: 'u2@x.y' })).rejects.toMatchObject({
      status: 403,
    });
  });
});
