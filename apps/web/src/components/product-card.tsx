import Image from 'next/image';
import Link from 'next/link';
import type { ProductSummary } from '@app/shared';
import { Badge } from '@/components/ui/badge';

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

export function ProductCard({ product }: { product: ProductSummary }) {
  const gradient = pickGradient(product.slug ?? product.id);
  const rating = product.avgRating ?? 0;
  return (
    <Link
      href={`/products/${product.slug}`}
      className="group flex h-full flex-col gap-3 rounded-3xl bg-card p-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft-lg"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-3xl bg-secondary shadow-soft">
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 100vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div
            className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${gradient} text-5xl font-bold text-white/80 transition-transform duration-200 group-hover:scale-[1.01]`}
            aria-hidden
          >
            {product.name.slice(0, 1).toUpperCase()}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 px-1 pb-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold leading-tight text-foreground group-hover:text-primary">
            {product.name}
          </h3>
        </div>
        <p className="line-clamp-2 text-sm text-muted-foreground">{product.description}</p>
        <div className="mt-2 flex items-center gap-2">
          <Badge variant="secondary" className="font-medium">
            <span className="text-starfill">★</span>
            <span>{rating ? rating.toFixed(1) : '—'}</span>
            <span className="text-muted-foreground">({product.reviewCount})</span>
          </Badge>
        </div>
      </div>
    </Link>
  );
}
