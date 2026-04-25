import Link from 'next/link';
import { apiServerPublic } from '@/lib/api-server';
import type { Page, ProductSummary } from '@app/shared';

export const revalidate = 60;

export default async function ProductsPage() {
  const data = await apiServerPublic.get<Page<ProductSummary>>(
    '/products?page=1&pageSize=20&sort=newest',
    { next: { revalidate: 60 } },
  );
  return (
    <main className="mx-auto max-w-4xl p-8">
      <h1 className="mb-6 text-2xl font-bold">Products</h1>
      <ul className="grid gap-4 sm:grid-cols-2">
        {data.items.map((p) => (
          <li key={p.id} className="rounded border p-4">
            <Link href={`/products/${p.slug}`} className="text-lg font-semibold hover:underline">
              {p.name}
            </Link>
            <p className="mt-2 text-sm text-neutral-600">{p.description}</p>
            <p className="mt-2 text-sm">
              ★ {p.avgRating ?? '—'} ({p.reviewCount})
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
