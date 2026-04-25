'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { PenSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { apiBrowser } from '@/lib/api-browser';

type MyReview = { id: string; productId: string; product: { slug: string } };

export function ReviewCta({ slug }: { slug: string }) {
  const { status } = useSession();

  const { data, isLoading } = useQuery({
    queryKey: ['my-reviews'],
    queryFn: () => apiBrowser.get<MyReview[]>('/me/reviews'),
    enabled: status === 'authenticated',
    staleTime: 30_000,
  });

  if (status === 'unauthenticated') {
    return (
      <Button asChild size="lg">
        <Link href={`/login?from=/products/${slug}`}>
          <PenSquare className="h-4 w-4" />
          Sign in to review
        </Link>
      </Button>
    );
  }

  if (status === 'loading' || (status === 'authenticated' && isLoading)) {
    return (
      <Button size="lg" disabled>
        Loading…
      </Button>
    );
  }

  const existing = data?.find((r) => r.product.slug === slug);

  if (existing) {
    return (
      <Button asChild size="lg">
        <Link href={`/products/${slug}/review/new`}>
          <PenSquare className="h-4 w-4" />
          Edit your review
        </Link>
      </Button>
    );
  }

  return (
    <Button asChild size="lg">
      <Link href={`/products/${slug}/review/new`}>
        <PenSquare className="h-4 w-4" />
        Write a review
      </Link>
    </Button>
  );
}
