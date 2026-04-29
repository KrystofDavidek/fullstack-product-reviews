import { apiServerPublic } from '@/lib/api-server';
import type { Page, ProductSummary } from '@app/shared';
import { ProductCard } from '@/components/product-card';

export const revalidate = 60;

const EMPTY_PAGE: Page<ProductSummary> = { items: [], total: 0, page: 1, pageSize: 20 };

export default async function ProductsPage() {
  let data: Page<ProductSummary>;
  try {
    data = await apiServerPublic.get<Page<ProductSummary>>(
      '/products?page=1&pageSize=20&sort=newest',
      { next: { revalidate: 60 } },
    );
  } catch {
    data = EMPTY_PAGE;
  }
  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="mb-10 flex items-end justify-between">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-foreground">All products</h1>
          <p className="mt-2 text-base text-muted-foreground">
            {data.total} item{data.total === 1 ? '' : 's'} in the catalog
          </p>
        </div>
      </div>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {data.items.map((p) => (
          <li key={p.id}>
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </main>
  );
}
