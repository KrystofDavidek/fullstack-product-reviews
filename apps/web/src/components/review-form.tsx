'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateReviewInput } from '@app/shared';
import { toast } from 'sonner';
import { submitReviewAction } from '@/lib/server-actions/reviews';

export function ReviewForm({ slug }: { slug: string }) {
  const { register, handleSubmit, formState } = useForm<CreateReviewInput>({
    resolver: zodResolver(CreateReviewInput),
    defaultValues: { rating: 5, title: '', body: '' },
  });
  const onSubmit = async (v: CreateReviewInput) => {
    const res = await submitReviewAction(slug, v);
    if (!res.ok) toast.error(res.error);
    else {
      toast.success('Review submitted');
      window.location.href = `/products/${slug}`;
    }
  };
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <select
        className="w-full rounded border p-2"
        {...register('rating', { valueAsNumber: true })}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <option key={n} value={n}>
            {n} ★
          </option>
        ))}
      </select>
      <input className="w-full rounded border p-2" placeholder="title" {...register('title')} />
      <textarea
        className="w-full rounded border p-2"
        placeholder="body"
        rows={5}
        {...register('body')}
      />
      <button
        className="rounded bg-black px-4 py-2 text-white"
        type="submit"
        disabled={formState.isSubmitting}
      >
        {formState.isSubmitting ? 'Submitting…' : 'Submit'}
      </button>
    </form>
  );
}
