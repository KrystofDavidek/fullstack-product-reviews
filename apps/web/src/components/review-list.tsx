'use client';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useState } from 'react';
import type { Page, ReviewDto } from '@app/shared';
import { apiBrowser } from '@/lib/api-browser';

export function ReviewList({
  slug,
  initialFirstPage,
}: {
  slug: string;
  initialFirstPage: Page<ReviewDto>;
}) {
  const [page, setPage] = useState(1);
  const { data } = useQuery({
    queryKey: ['reviews', slug, page],
    queryFn: () =>
      apiBrowser.get<Page<ReviewDto>>(`/products/${slug}/reviews?page=${page}&pageSize=10`),
    placeholderData: keepPreviousData,
    initialData: page === 1 ? initialFirstPage : undefined,
  });
  if (!data) return <p>Loading…</p>;
  const last = Math.max(1, Math.ceil(data.total / data.pageSize));
  return (
    <div className="space-y-4">
      {data.items.map((r) => (
        <article key={r.id} className="rounded border p-4">
          <div className="flex items-center justify-between">
            <strong>{r.user.name}</strong>
            <span>★ {r.rating}</span>
          </div>
          <h3 className="mt-1 font-semibold">{r.title}</h3>
          <p className="mt-1 text-sm text-neutral-700">{r.body}</p>
        </article>
      ))}
      <div className="flex justify-between">
        <button
          className="rounded border px-3 py-1 disabled:opacity-50"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page === 1}
        >
          Prev
        </button>
        <span>
          Page {page} / {last}
        </span>
        <button
          className="rounded border px-3 py-1 disabled:opacity-50"
          onClick={() => setPage((p) => Math.min(last, p + 1))}
          disabled={page >= last}
        >
          Next
        </button>
      </div>
    </div>
  );
}
