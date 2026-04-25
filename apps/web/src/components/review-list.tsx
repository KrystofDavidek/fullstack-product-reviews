'use client';
import Link from 'next/link';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useState } from 'react';
import type { Page, ReviewDto } from '@app/shared';
import { apiBrowser } from '@/lib/api-browser';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { StarRating } from '@/components/star-rating';

function initials(name?: string | null) {
  if (!name) return 'U';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');
}

function formatDate(value: string | null | undefined) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function ReviewSkeleton() {
  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
      </CardContent>
    </Card>
  );
}

export function ReviewList({
  slug,
  initialFirstPage,
}: {
  slug: string;
  initialFirstPage: Page<ReviewDto>;
}) {
  const [page, setPage] = useState(1);
  const { data, isFetching } = useQuery({
    queryKey: ['reviews', slug, page],
    queryFn: () =>
      apiBrowser.get<Page<ReviewDto>>(`/products/${slug}/reviews?page=${page}&pageSize=10`),
    placeholderData: keepPreviousData,
    initialData: page === 1 ? initialFirstPage : undefined,
  });

  if (!data) {
    return (
      <div className="space-y-3">
        <ReviewSkeleton />
        <ReviewSkeleton />
        <ReviewSkeleton />
      </div>
    );
  }

  if (data.items.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
          <p className="text-base font-medium">No reviews yet — be the first.</p>
          <p className="text-sm text-muted-foreground">
            Share your honest take to help other shoppers.
          </p>
          <Button asChild>
            <Link href={`/products/${slug}/review/new`}>Write the first review</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const last = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <div className="space-y-4">
      <div className={isFetching ? 'space-y-4 opacity-70 transition-opacity' : 'space-y-4'}>
        {data.items.map((r) => (
          <Card key={r.id}>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar>
                    {r.user.image ? (
                      <AvatarImage src={r.user.image} alt={r.user.name ?? ''} />
                    ) : null}
                    <AvatarFallback>{initials(r.user.name)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium leading-none">{r.user.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{formatDate(r.createdAt)}</p>
                  </div>
                </div>
                <StarRating value={r.rating} />
              </div>
              <h3 className="font-semibold">{r.title}</h3>
              <p className="text-sm text-muted-foreground">{r.body}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="outline"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page === 1}
        >
          Previous
        </Button>
        <span className="text-sm text-muted-foreground">
          Page {page} of {last}
        </span>
        <Button
          variant="outline"
          onClick={() => setPage((p) => Math.min(last, p + 1))}
          disabled={page >= last}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
