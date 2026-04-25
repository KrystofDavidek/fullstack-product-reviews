import Link from 'next/link';
import { PenSquare } from 'lucide-react';
import { apiServerPublic } from '@/lib/api-server';
import type { Page, ProductSummary, ReviewDto } from '@app/shared';
import { ReviewList } from '@/components/review-list';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StarRating } from '@/components/star-rating';

export const revalidate = 300;

const gradients = [
  'from-rose-200 to-orange-200',
  'from-sky-200 to-indigo-200',
  'from-emerald-200 to-teal-200',
  'from-amber-200 to-yellow-200',
  'from-fuchsia-200 to-purple-200',
  'from-lime-200 to-emerald-200',
];

function pickGradient(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return gradients[Math.abs(h) % gradients.length];
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await apiServerPublic.get<ProductSummary>(`/products/${params.slug}`, {
    next: { revalidate: 300 },
  });
  const firstPage = await apiServerPublic.get<Page<ReviewDto>>(
    `/products/${params.slug}/reviews?page=1&pageSize=10`,
    { next: { revalidate: 300 } },
  );
  const gradient = pickGradient(product.slug ?? product.id);
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <nav className="mb-4 text-sm text-muted-foreground">
        <Link href="/products" className="hover:text-foreground">
          Products
        </Link>
        <span className="mx-2">/</span>
        <span className="text-foreground">{product.name}</span>
      </nav>
      <div className="grid gap-8 md:grid-cols-[1fr_2fr]">
        <div className="space-y-3">
          <div
            className={`flex aspect-square w-full items-center justify-center rounded-lg bg-gradient-to-br ${gradient} text-7xl font-bold text-white/80`}
            aria-hidden
          >
            {product.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="rounded-lg border bg-muted/30 p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Demo price</p>
            <p className="text-2xl font-semibold">From €19.99</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Pricing is illustrative only — this is a demo storefront.
            </p>
          </div>
        </div>
        <div className="space-y-5">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{product.name}</h1>
            <p className="mt-2 text-base text-muted-foreground">{product.description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StarRating value={product.avgRating ?? 0} size={20} />
            <span className="text-sm font-medium">
              {product.avgRating ? product.avgRating.toFixed(1) : '—'}
            </span>
            <Badge variant="secondary">{product.reviewCount} reviews</Badge>
          </div>
          <div>
            <Button asChild size="lg">
              <Link href={`/products/${product.slug}/review/new`}>
                <PenSquare className="h-4 w-4" />
                Write a review
              </Link>
            </Button>
          </div>
        </div>
      </div>
      <section className="mt-12">
        <h2 className="mb-4 text-xl font-semibold">Reviews</h2>
        <ReviewList slug={product.slug} initialFirstPage={firstPage} />
      </section>
    </main>
  );
}
