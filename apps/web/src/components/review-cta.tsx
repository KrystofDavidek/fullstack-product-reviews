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

  const { data } = useQuery({
    queryKey: ['my-reviews'],
    queryFn: () => apiBrowser.get<MyReview[]>('/me/reviews'),
    enabled: status === 'authenticated',
    staleTime: 0,
    refetchOnMount: 'always',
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

  const existing = data?.find((r) => r.product.slug === slug);
  const label = existing ? 'Update review' : 'Write a review';

  return (
    <Button asChild size="lg">
      <Link href={`/products/${slug}/review/new`}>
        <PenSquare className="h-4 w-4" />
        {label}
      </Link>
    </Button>
  );
}
