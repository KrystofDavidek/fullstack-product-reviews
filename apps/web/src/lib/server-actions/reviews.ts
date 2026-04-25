'use server';
import { revalidatePath } from 'next/cache';
import { CreateReviewInput, type ReviewDto } from '@app/shared';
import { apiServer } from '@/lib/api-server';

export async function submitReviewAction(
  slug: string,
  input: unknown,
): Promise<{ ok: true; review: ReviewDto } | { ok: false; error: string }> {
  const parsed = CreateReviewInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Invalid input' };
  try {
    const review = await apiServer.post<ReviewDto>(`/products/${slug}/reviews`, parsed.data);
    revalidatePath(`/products/${slug}`);
    return { ok: true, review };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Failed to submit review' };
  }
}
