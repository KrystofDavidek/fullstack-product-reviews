import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { apiServer } from '@/lib/api-server';
import type { ReviewDto } from '@app/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { StarRating } from '@/components/star-rating';

export const dynamic = 'force-dynamic';

export default async function MyReviewsPage() {
  const session = await auth();
  if (!session) redirect('/login');
  const reviews = await apiServer.get<ReviewDto[]>('/me/reviews');
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">My reviews</h1>
      {reviews.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-base font-medium">You haven&apos;t written any reviews yet.</p>
            <Button asChild>
              <Link href="/products">Browse products</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {reviews.map((r) => (
            <li key={r.id}>
              <Card>
                <CardContent className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      className="font-semibold hover:underline"
                      href={`/products/${r.productId}`}
                    >
                      {r.title}
                    </Link>
                    <StarRating value={r.rating} />
                  </div>
                  <p className="text-sm text-muted-foreground">{r.body}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
