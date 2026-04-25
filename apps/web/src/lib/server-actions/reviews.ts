'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { CreateReviewInput, UpdateReviewInput, type ReviewDto } from '@app/shared';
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

export async function updateReviewAction(
  reviewId: string,
  slug: string,
  input: unknown,
): Promise<{ ok: true; review: ReviewDto } | { ok: false; error: string }> {
  const parsed = UpdateReviewInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Invalid input' };
  try {
    const review = await apiServer.patch<ReviewDto>(`/reviews/${reviewId}`, parsed.data);
    revalidatePath(`/products/${slug}`);
    return { ok: true, review };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Failed to update review' };
  }
}

export async function deleteReviewAction(reviewId: string, slug: string): Promise<void> {
  try {
    await apiServer.delete(`/reviews/${reviewId}`);
    revalidatePath(`/products/${slug}`);
  } catch {
    redirect(`/products/${slug}?err=delete_failed`);
  }
  redirect(`/products/${slug}`);
}
