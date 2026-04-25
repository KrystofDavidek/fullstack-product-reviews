import Link from 'next/link';
import { apiServerPublic } from '@/lib/api-server';
import type { Page, ProductSummary, ReviewDto } from '@app/shared';
import { ReviewList } from '@/components/review-list';

export const revalidate = 300;

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await apiServerPublic.get<ProductSummary>(`/products/${params.slug}`, {
    next: { revalidate: 300 },
  });
  const firstPage = await apiServerPublic.get<Page<ReviewDto>>(
    `/products/${params.slug}/reviews?page=1&pageSize=10`,
    { next: { revalidate: 300 } },
  );
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-bold">{product.name}</h1>
      <p className="mt-2 text-neutral-600">{product.description}</p>
      <p className="mt-2">
        ★ {product.avgRating ?? '—'} ({product.reviewCount} reviews)
      </p>
      <Link
        href={`/products/${product.slug}/review/new`}
        className="mt-4 inline-block rounded bg-black px-3 py-2 text-white"
      >
        Write a review
      </Link>
      <h2 className="mt-8 text-xl font-semibold">Reviews</h2>
      <div className="mt-4">
        <ReviewList slug={product.slug} initialFirstPage={firstPage} />
      </div>
    </main>
  );
}
