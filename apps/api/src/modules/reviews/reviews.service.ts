import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { Db } from '../../db/client';
import { products, reviews, users } from '../../db/schema';
import type {
  CreateReviewInput,
  Page,
  ReviewDto,
  ReviewsListQuery,
  UpdateReviewInput,
} from '@app/shared';
import type { AuthUser } from '../../common/current-user.decorator';

export interface ReviewsRepository {
  findProductIdBySlug(slug: string): Promise<string | null>;
  listForProduct(
    productId: string,
    q: ReviewsListQuery,
  ): Promise<{ items: ReviewDto[]; total: number }>;
  findActiveByUserAndProduct(userId: string, productId: string): Promise<ReviewDto | null>;
  create(input: {
    productId: string;
    userId: string;
    rating: number;
    title: string;
    body: string;
  }): Promise<ReviewDto>;
  findById(id: string): Promise<(ReviewDto & { userId: string; deletedAt: Date | null }) | null>;
  update(
    id: string,
    patch: Partial<{ rating: number; title: string; body: string }>,
  ): Promise<ReviewDto>;
  softDelete(id: string): Promise<void>;
}

export const REVIEWS_REPO = Symbol('REVIEWS_REPO');

@Injectable()
export class ReviewsService {
  constructor(@Inject(REVIEWS_REPO) private readonly repo: ReviewsRepository) {}

  async listForSlug(slug: string, q: ReviewsListQuery): Promise<Page<ReviewDto>> {
    const productId = await this.repo.findProductIdBySlug(slug);
    if (!productId)
      throw new NotFoundException({
        error: { code: 'PRODUCT_NOT_FOUND', message: `Product ${slug} not found` },
      });
    const { items, total } = await this.repo.listForProduct(productId, q);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  async create(slug: string, user: AuthUser, input: CreateReviewInput): Promise<ReviewDto> {
    const productId = await this.repo.findProductIdBySlug(slug);
    if (!productId)
      throw new NotFoundException({
        error: { code: 'PRODUCT_NOT_FOUND', message: `Product ${slug} not found` },
      });
    const existing = await this.repo.findActiveByUserAndProduct(user.id, productId);
    if (existing)
      throw new ConflictException({
        error: { code: 'REVIEW_EXISTS', message: 'You already reviewed this product' },
      });
    return this.repo.create({ productId, userId: user.id, ...input });
  }

  async update(id: string, user: AuthUser, patch: UpdateReviewInput): Promise<ReviewDto> {
    const r = await this.repo.findById(id);
    if (!r || r.deletedAt)
      throw new NotFoundException({
        error: { code: 'REVIEW_NOT_FOUND', message: 'Review not found' },
      });
    if (r.userId !== user.id)
      throw new ForbiddenException({
        error: { code: 'NOT_OWNER', message: 'You do not own this review' },
      });
    return this.repo.update(id, patch);
  }

  async delete(id: string, user: AuthUser): Promise<void> {
    const r = await this.repo.findById(id);
    if (!r || r.deletedAt)
      throw new NotFoundException({
        error: { code: 'REVIEW_NOT_FOUND', message: 'Review not found' },
      });
    if (r.userId !== user.id)
      throw new ForbiddenException({
        error: { code: 'NOT_OWNER', message: 'You do not own this review' },
      });
    await this.repo.softDelete(id);
  }
}

const toDto = (r: any, u: any): ReviewDto => ({
  id: r.id,
  productId: r.productId,
  user: { id: u.id, name: u.name, image: u.image ?? null },
  rating: r.rating,
  title: r.title,
  body: r.body,
  createdAt: (r.createdAt instanceof Date ? r.createdAt : new Date(r.createdAt)).toISOString(),
  updatedAt: (r.updatedAt instanceof Date ? r.updatedAt : new Date(r.updatedAt)).toISOString(),
});

export function drizzleReviewsRepo(db: Db): ReviewsRepository {
  return {
    async findProductIdBySlug(slug) {
      const [p] = await db
        .select({ id: products.id })
        .from(products)
        .where(eq(products.slug, slug))
        .limit(1);
      return p?.id ?? null;
    },
    async listForProduct(productId, q) {
      const orderExpr =
        q.sort === 'topRated'
          ? sql`${reviews.rating} DESC, ${reviews.createdAt} DESC`
          : desc(reviews.createdAt);
      const rows = await db
        .select({ r: reviews, u: { id: users.id, name: users.name, image: users.image } })
        .from(reviews)
        .innerJoin(users, eq(users.id, reviews.userId))
        .where(and(eq(reviews.productId, productId), isNull(reviews.deletedAt)))
        .orderBy(orderExpr)
        .limit(q.pageSize)
        .offset((q.page - 1) * q.pageSize);
      const countRows = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(reviews)
        .where(and(eq(reviews.productId, productId), isNull(reviews.deletedAt)));
      const total = Number(countRows[0]?.count ?? 0);
      return { items: rows.map(({ r, u }) => toDto(r, u)), total };
    },
    async findActiveByUserAndProduct(userId, productId) {
      const [row] = await db
        .select({ r: reviews, u: { id: users.id, name: users.name, image: users.image } })
        .from(reviews)
        .innerJoin(users, eq(users.id, reviews.userId))
        .where(
          and(
            eq(reviews.userId, userId),
            eq(reviews.productId, productId),
            isNull(reviews.deletedAt),
          ),
        )
        .limit(1);
      return row ? toDto(row.r, row.u) : null;
    },
    async create(input) {
      const [r] = await db.insert(reviews).values(input).returning();
      const [u] = await db
        .select({ id: users.id, name: users.name, image: users.image })
        .from(users)
        .where(eq(users.id, input.userId))
        .limit(1);
      return toDto(r, u);
    },
    async findById(id) {
      const [row] = await db
        .select({ r: reviews, u: { id: users.id, name: users.name, image: users.image } })
        .from(reviews)
        .innerJoin(users, eq(users.id, reviews.userId))
        .where(eq(reviews.id, id))
        .limit(1);
      if (!row) return null;
      return { ...toDto(row.r, row.u), userId: row.r.userId, deletedAt: row.r.deletedAt };
    },
    async update(id, patch) {
      const [r] = await db
        .update(reviews)
        .set({ ...patch, updatedAt: new Date() })
        .where(eq(reviews.id, id))
        .returning();
      if (!r) throw new Error(`Review ${id} not found`);
      const [u] = await db
        .select({ id: users.id, name: users.name, image: users.image })
        .from(users)
        .where(eq(users.id, r.userId))
        .limit(1);
      return toDto(r, u);
    },
    async softDelete(id) {
      await db.update(reviews).set({ deletedAt: new Date() }).where(eq(reviews.id, id));
    },
  };
}
