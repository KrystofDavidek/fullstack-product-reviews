import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, PenSquare } from 'lucide-react';
import { apiServerPublic } from '@/lib/api-server';
import type { Page, ProductSummary, ReviewDto } from '@app/shared';
import { ReviewList } from '@/components/review-list';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export const revalidate = 300;

const gradients = [
  'from-rose-200 via-orange-100 to-amber-100',
  'from-sky-200 via-indigo-100 to-violet-100',
  'from-emerald-200 via-teal-100 to-cyan-100',
  'from-amber-200 via-yellow-100 to-orange-100',
  'from-fuchsia-200 via-pink-100 to-rose-100',
  'from-lime-200 via-emerald-100 to-teal-100',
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
  const rating = product.avgRating ?? 0;
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <nav className="mb-6 text-sm text-muted-foreground">
        <Link href="/products" className="hover:text-foreground">
          Products
        </Link>
        <span className="mx-2">/</span>
        <span className="text-foreground">{product.name}</span>
      </nav>
      <div className="grid gap-10 md:grid-cols-[5fr_7fr]">
        <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-secondary shadow-soft">
          {product.imageUrl ? (
            <Image
              src={product.imageUrl}
              alt={product.name}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 40vw"
              className="object-cover"
            />
          ) : (
            <div
              className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${gradient} text-8xl font-bold text-white/80`}
              aria-hidden
            >
              {product.name.slice(0, 1).toUpperCase()}
            </div>
          )}
        </div>
        <div className="space-y-6">
          <div>
            <Badge variant="accent">In stock</Badge>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-foreground">
              {product.name}
            </h1>
            <p className="mt-3 text-base text-muted-foreground">{product.description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="text-sm">
              <span className="text-starfill">★</span>
              <span>{rating ? rating.toFixed(1) : '—'}</span>
              <span className="text-muted-foreground">({product.reviewCount})</span>
            </Badge>
            <span className="text-sm text-muted-foreground">
              {product.reviewCount} review{product.reviewCount === 1 ? '' : 's'}
            </span>
          </div>
          <div className="rounded-2xl bg-secondary p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Demo price</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">From €19.99</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Pricing is illustrative only — this is a demo storefront.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link href={`/products/${product.slug}/review/new`}>
                <PenSquare className="h-4 w-4" />
                Write a review
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/products">
                <ArrowLeft className="h-4 w-4" />
                Back to all products
              </Link>
            </Button>
          </div>
        </div>
      </div>
      <section className="mt-16">
        <h2 className="mb-6 text-2xl font-semibold tracking-tight text-foreground">
          What people say
        </h2>
        <ReviewList slug={product.slug} initialFirstPage={firstPage} />
      </section>
    </main>
  );
}
