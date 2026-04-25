'use client';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateReviewInput } from '@app/shared';
import { Star } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import {
  deleteReviewAction,
  submitReviewAction,
  updateReviewAction,
} from '@/lib/server-actions/reviews';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-2" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n === 1 ? '' : 's'}`}
          onClick={() => onChange(n)}
          className="rounded-full p-1 transition-all duration-200 hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Star size={32} className={cn(n <= value ? 'star-fill' : 'text-muted-foreground/40')} />
        </button>
      ))}
      <span className="ml-2 text-sm text-muted-foreground">{value} of 5</span>
    </div>
  );
}

export type ReviewFormExisting = {
  id: string;
  rating: number;
  title: string;
  body: string;
};

export function ReviewForm({ slug, existing }: { slug: string; existing?: ReviewFormExisting }) {
  const isEdit = Boolean(existing);
  const [isDeleting, setIsDeleting] = useState(false);
  const { register, handleSubmit, control, formState } = useForm<CreateReviewInput>({
    resolver: zodResolver(CreateReviewInput),
    defaultValues: existing
      ? { rating: existing.rating, title: existing.title, body: existing.body }
      : { rating: 5, title: '', body: '' },
  });
  const onSubmit = async (v: CreateReviewInput) => {
    const res = existing
      ? await updateReviewAction(existing.id, slug, v)
      : await submitReviewAction(slug, v);
    if (!res.ok) toast.error(res.error);
    else {
      toast.success(isEdit ? 'Review updated' : 'Review submitted');
      window.location.href = `/products/${slug}`;
    }
  };
  const onDelete = async () => {
    if (!existing) return;
    if (!window.confirm('Delete your review? This cannot be undone.')) return;
    setIsDeleting(true);
    try {
      await deleteReviewAction(existing.id, slug);
    } catch (e: any) {
      // NEXT_REDIRECT throws are expected; rethrow to let Next handle navigation
      if (e?.digest?.startsWith?.('NEXT_REDIRECT')) throw e;
      toast.error(e?.message ?? 'Failed to delete review');
      setIsDeleting(false);
    }
  };
  return (
    <Card className="bg-secondary shadow-soft">
      <CardContent className="p-6 sm:p-8">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="space-y-2">
            <Label className="text-sm font-semibold">Rating</Label>
            <Controller
              control={control}
              name="rating"
              render={({ field }) => <StarPicker value={field.value} onChange={field.onChange} />}
            />
            {formState.errors.rating && (
              <p className="text-sm text-destructive">{formState.errors.rating.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="review-title" className="text-sm font-semibold">
              Title
            </Label>
            <Input
              id="review-title"
              className="bg-card"
              placeholder="Sum it up in a few words"
              {...register('title')}
            />
            {formState.errors.title && (
              <p className="text-sm text-destructive">{formState.errors.title.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="review-body" className="text-sm font-semibold">
              Your review
            </Label>
            <Textarea
              id="review-body"
              rows={6}
              className="bg-card"
              placeholder="What did you like or dislike?"
              {...register('body')}
            />
            {formState.errors.body && (
              <p className="text-sm text-destructive">{formState.errors.body.message}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" disabled={formState.isSubmitting || isDeleting}>
              {formState.isSubmitting
                ? isEdit
                  ? 'Updating…'
                  : 'Submitting…'
                : isEdit
                  ? 'Update review'
                  : 'Submit review'}
            </Button>
            {isEdit && (
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={onDelete}
                disabled={isDeleting || formState.isSubmitting}
              >
                {isDeleting ? 'Deleting…' : 'Delete review'}
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
