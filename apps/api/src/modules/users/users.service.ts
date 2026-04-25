import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { eq, isNull, and } from 'drizzle-orm';
import { DB } from '../../db/db.module';
import type { Db } from '../../db/client';
import { users, reviews } from '../../db/schema';
import type { UserDto, ReviewDto } from '@app/shared';

@Injectable()
export class UsersService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async getById(id: string): Promise<UserDto> {
    const [u] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!u)
      throw new NotFoundException({ error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      image: u.image,
      createdAt: u.createdAt.toISOString(),
    };
  }

  async listMyReviews(userId: string): Promise<ReviewDto[]> {
    const me = await this.getById(userId);
    const rows = await this.db
      .select()
      .from(reviews)
      .where(and(eq(reviews.userId, userId), isNull(reviews.deletedAt)));
    return rows.map((r) => ({
      id: r.id,
      productId: r.productId,
      user: { id: me.id, name: me.name, image: me.image },
      rating: r.rating,
      title: r.title,
      body: r.body,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  }
}
