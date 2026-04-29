import { z } from 'zod';

export const Rating = z.number().int().min(1).max(5);

export const ReviewDto = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  user: z.object({
    id: z.string().uuid(),
    name: z.string(),
    image: z.string().url().nullable(),
  }),
  rating: Rating,
  title: z.string(),
  body: z.string(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type ReviewDto = z.infer<typeof ReviewDto>;

export const CreateReviewInput = z.object({
  rating: Rating,
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(2000),
});

export type CreateReviewInput = z.infer<typeof CreateReviewInput>;

export const UpdateReviewInput = CreateReviewInput.partial();

export type UpdateReviewInput = z.infer<typeof UpdateReviewInput>;

export const ReviewsListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  sort: z.enum(['newest', 'topRated']).default('newest'),
});

export type ReviewsListQuery = z.infer<typeof ReviewsListQuery>;
