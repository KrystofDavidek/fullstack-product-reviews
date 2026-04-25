import Link from 'next/link';
import type { ProductSummary } from '@app/shared';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StarRating } from '@/components/star-rating';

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

export function ProductCard({ product }: { product: ProductSummary }) {
  const gradient = pickGradient(product.slug ?? product.id);
  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-all hover:-translate-y-0.5 hover:border-foreground/30 hover:shadow-md">
      <Link href={`/products/${product.slug}`} className="block">
        <div
          className={`h-40 w-full bg-gradient-to-br ${gradient} flex items-center justify-center text-3xl font-bold text-white/80`}
          aria-hidden
        >
          {product.name.slice(0, 1).toUpperCase()}
        </div>
      </Link>
      <CardContent className="flex flex-1 flex-col gap-2 p-4">
        <Link
          href={`/products/${product.slug}`}
          className="text-base font-semibold leading-tight hover:underline"
        >
          {product.name}
        </Link>
        <p className="line-clamp-2 text-sm text-muted-foreground">{product.description}</p>
      </CardContent>
      <CardFooter className="flex items-center justify-between p-4 pt-0">
        <div className="flex items-center gap-2">
          <StarRating value={product.avgRating ?? 0} />
          <span className="text-xs text-muted-foreground">
            {product.avgRating ? product.avgRating.toFixed(1) : '—'}
          </span>
        </div>
        <Badge variant="secondary">{product.reviewCount} reviews</Badge>
      </CardFooter>
    </Card>
  );
}
