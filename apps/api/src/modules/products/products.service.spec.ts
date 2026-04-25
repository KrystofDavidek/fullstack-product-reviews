import { ProductsService, ProductsRepository } from './products.service';

const fakeRepo = (): ProductsRepository & { _products: any[] } => {
  const _products = [
    {
      id: 'p1',
      slug: 'a',
      name: 'A',
      description: 'a desc',
      imageUrl: null,
      avgRating: 4.5,
      reviewCount: 10,
      createdAt: new Date('2026-01-01'),
    },
    {
      id: 'p2',
      slug: 'b',
      name: 'B',
      description: 'b desc',
      imageUrl: null,
      avgRating: 4.8,
      reviewCount: 3,
      createdAt: new Date('2026-02-01'),
    },
  ];
  return {
    _products,
    list: jest.fn(async (q) => {
      let rows = [..._products];
      const qq = q.q;
      if (qq) rows = rows.filter((r) => r.name.toLowerCase().includes(qq.toLowerCase()));
      rows.sort((a, b) =>
        q.sort === 'topRated'
          ? (b.avgRating ?? 0) - (a.avgRating ?? 0)
          : b.createdAt.getTime() - a.createdAt.getTime(),
      );
      const total = rows.length;
      const items = rows.slice((q.page - 1) * q.pageSize, q.page * q.pageSize);
      return { items, total };
    }),
    findBySlug: jest.fn(async (slug) => _products.find((p) => p.slug === slug) ?? null),
  };
};

describe('ProductsService', () => {
  it('list returns paginated page with default newest sort', async () => {
    const repo = fakeRepo();
    const svc = new ProductsService(repo);
    const out = await svc.list({ page: 1, pageSize: 20, sort: 'newest' });
    expect(out.total).toBe(2);
    expect(out.items[0]!.slug).toBe('b');
  });

  it('list respects topRated sort', async () => {
    const repo = fakeRepo();
    const svc = new ProductsService(repo);
    const out = await svc.list({ page: 1, pageSize: 20, sort: 'topRated' });
    expect(out.items[0]!.slug).toBe('b');
  });

  it('getBySlug throws NotFound when missing', async () => {
    const repo = fakeRepo();
    const svc = new ProductsService(repo);
    await expect(svc.getBySlug('nope')).rejects.toMatchObject({ status: 404 });
  });
});
