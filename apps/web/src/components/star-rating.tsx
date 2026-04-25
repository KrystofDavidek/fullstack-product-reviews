import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

export function StarRating({
  value,
  size = 16,
  className,
}: {
  value: number | null | undefined;
  size?: number;
  className?: string;
}) {
  const filled = Math.round(value ?? 0);
  return (
    <div className={cn('flex items-center gap-0.5', className)} aria-label={`${filled} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          width={size}
          height={size}
          className={n <= filled ? 'fill-yellow-500 text-yellow-500' : 'text-neutral-300'}
        />
      ))}
    </div>
  );
}
