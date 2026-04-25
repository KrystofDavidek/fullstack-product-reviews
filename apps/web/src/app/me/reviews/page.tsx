import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { apiServer } from '@/lib/api-server';
import type { ReviewDto } from '@app/shared';
import { Button } from '@/components/ui/button';
import { StarRating } from '@/components/star-rating';

export const dynamic = 'force-dynamic';

export default async function MyReviewsPage() {
  const session = await auth();
  if (!session) redirect('/login');
  const reviews = await apiServer.get<ReviewDto[]>('/me/reviews');
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="mb-8 text-4xl font-semibold tracking-tight text-foreground">My reviews</h1>
      {reviews.length === 0 ? (
        <div className="rounded-3xl bg-secondary p-10 text-center">
          <p className="text-base font-semibold text-foreground">
            You haven&apos;t written any reviews yet.
          </p>
          <div className="mt-5 flex justify-center">
            <Button asChild>
              <Link href="/products">Browse products</Link>
            </Button>
          </div>
        </div>
      ) : (
        <ul className="space-y-4">
          {reviews.map((r) => (
            <li
              key={r.id}
              className="rounded-2xl bg-card p-6 shadow-soft transition-all duration-200 hover:shadow-soft-lg"
            >
              <div className="flex items-start justify-between gap-3">
                <Link
                  className="text-lg font-semibold text-foreground hover:text-primary"
                  href={`/products/${r.productId}`}
                >
                  {r.title}
                </Link>
                <StarRating value={r.rating} />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{r.body}</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
