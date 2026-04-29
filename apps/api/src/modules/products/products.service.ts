import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { desc, eq, ilike, sql } from 'drizzle-orm';
import type { Db } from '../../db/client';
import { products, productRatingStats } from '../../db/schema';
import type { Page, ProductsListQuery, ProductSummary } from '@app/shared';

export interface ProductsRepository {
  list(q: ProductsListQuery): Promise<{ items: ProductSummary[]; total: number }>;
  findBySlug(slug: string): Promise<ProductSummary | null>;
}

export const PRODUCTS_REPO = Symbol('PRODUCTS_REPO');

@Injectable()
export class ProductsService {
  constructor(@Inject(PRODUCTS_REPO) private readonly repo: ProductsRepository) {}

  async list(q: ProductsListQuery): Promise<Page<ProductSummary>> {
    const { items, total } = await this.repo.list(q);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  async getBySlug(slug: string): Promise<ProductSummary> {
    const p = await this.repo.findBySlug(slug);
    if (!p)
      throw new NotFoundException({
        error: { code: 'PRODUCT_NOT_FOUND', message: `Product ${slug} not found` },
      });
    return p;
  }
}

export function drizzleProductsRepo(db: Db): ProductsRepository {
  const baseSelect = () =>
    db
      .select({
        id: products.id,
        slug: products.slug,
        name: products.name,
        description: products.description,
        imageUrl: products.imageUrl,
        avgRating: productRatingStats.avgRating,
        reviewCount: productRatingStats.reviewCount,
      })
      .from(products)
      .leftJoin(productRatingStats, eq(productRatingStats.productId, products.id));

  const toSummary = (r: any): ProductSummary => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    imageUrl: r.imageUrl,
    avgRating: r.avgRating === null ? null : Number(r.avgRating),
    reviewCount: r.reviewCount ?? 0,
  });

  return {
    async list(q) {
      const where = q.q ? ilike(products.name, `%${q.q}%`) : undefined;
      const orderExpr =
        q.sort === 'topRated'
          ? sql`COALESCE(${productRatingStats.avgRating}, 0) DESC, ${products.createdAt} DESC`
          : desc(products.createdAt);
      const rows = await baseSelect()
        .where(where as any)
        .orderBy(orderExpr)
        .limit(q.pageSize)
        .offset((q.page - 1) * q.pageSize);
      const countRows = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(products)
        .where(where as any);
      const count = countRows[0]?.count ?? 0;
      return { items: rows.map(toSummary), total: Number(count) };
    },
    async findBySlug(slug) {
      const [r] = await baseSelect().where(eq(products.slug, slug)).limit(1);
      return r ? toSummary(r) : null;
    },
  };
}
