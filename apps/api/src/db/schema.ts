import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  pgView,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  integer,
  numeric,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  image: text('image'),
  passwordHash: text('password_hash'),
  googleSub: text('google_sub').unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const products = pgTable('products', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  imageUrl: text('image_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    rating: smallint('rating').notNull(),
    title: varchar('title', { length: 120 }).notNull(),
    body: varchar('body', { length: 2000 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    ratingRange: check('reviews_rating_range', sql`${t.rating} BETWEEN 1 AND 5`),
    productCreatedIdx: index('reviews_product_created_idx')
      .on(t.productId, t.createdAt)
      .where(sql`${t.deletedAt} IS NULL`),
    userIdx: index('reviews_user_idx').on(t.userId),
    oneActiveReviewPerUserPerProduct: uniqueIndex('reviews_active_unique')
      .on(t.productId, t.userId)
      .where(sql`${t.deletedAt} IS NULL`),
  }),
);

export const productRatingStats = pgView('product_rating_stats', {
  productId: uuid('product_id').notNull(),
  avgRating: numeric('avg_rating', { precision: 3, scale: 2 }),
  reviewCount: integer('review_count').notNull(),
}).as(
  sql`SELECT product_id, AVG(rating)::numeric(3,2) AS avg_rating, COUNT(*)::int AS review_count FROM reviews WHERE deleted_at IS NULL GROUP BY product_id`,
);
