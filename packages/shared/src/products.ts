import { z } from 'zod';

export const ProductSummary = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  imageUrl: z.string().url().nullable(),
  avgRating: z.number().nullable(),
  reviewCount: z.number().int(),
});

export type ProductSummary = z.infer<typeof ProductSummary>;

export const ProductsListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  sort: z.enum(['newest', 'topRated']).default('newest'),
  q: z.string().trim().max(100).optional(),
});

export type ProductsListQuery = z.infer<typeof ProductsListQuery>;
