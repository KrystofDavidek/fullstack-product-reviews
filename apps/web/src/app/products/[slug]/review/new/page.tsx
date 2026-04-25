import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { apiServer } from '@/lib/api-server';
import { ReviewForm } from '@/components/review-form';

type MyReview = {
  id: string;
  productId: string;
  product: { slug: string; name: string };
  rating: number;
  title: string;
  body: string;
};

export const dynamic = 'force-dynamic';

export default async function NewReviewPage({ params }: { params: { slug: string } }) {
  const session = await auth();
  if (!session) redirect(`/login?from=/products/${params.slug}/review/new`);

  const myReviews = await apiServer.get<MyReview[]>('/me/reviews');
  const existing = myReviews.find((r) => r.product.slug === params.slug);

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="text-4xl font-semibold tracking-tight text-foreground">
          {existing ? 'Edit your review' : 'Write a review'}
        </h1>
        <p className="mt-2 text-base text-muted-foreground">
          {existing
            ? 'Update your rating and thoughts, or remove your review.'
            : 'Help others by sharing your honest experience.'}
        </p>
      </div>
      <ReviewForm
        slug={params.slug}
        existing={
          existing
            ? {
                id: existing.id,
                rating: existing.rating,
                title: existing.title,
                body: existing.body,
              }
            : undefined
        }
      />
    </main>
  );
}
