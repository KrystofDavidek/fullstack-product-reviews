import { apiServerPublic } from '@/lib/api-server';
import type { Page, ProductSummary } from '@app/shared';
import { ProductCard } from '@/components/product-card';

export const revalidate = 60;

export default async function ProductsPage() {
  const data = await apiServerPublic.get<Page<ProductSummary>>(
    '/products?page=1&pageSize=20&sort=newest',
    { next: { revalidate: 60 } },
  );
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Products</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.total} item{data.total === 1 ? '' : 's'} in the catalog
          </p>
        </div>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {data.items.map((p) => (
          <li key={p.id}>
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </main>
  );
}
