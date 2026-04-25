import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { apiServer } from '@/lib/api-server';
import type { ReviewDto } from '@app/shared';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function MyReviewsPage() {
  const session = await auth();
  if (!session) redirect('/login');
  const reviews = await apiServer.get<ReviewDto[]>('/me/reviews');
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="mb-4 text-2xl font-bold">My reviews</h1>
      <ul className="space-y-3">
        {reviews.map((r) => (
          <li key={r.id} className="rounded border p-4">
            <Link className="font-semibold hover:underline" href={`/products/${r.productId}`}>
              {r.title}
            </Link>
            <p className="text-sm">★ {r.rating}</p>
            <p className="text-sm text-neutral-700">{r.body}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
