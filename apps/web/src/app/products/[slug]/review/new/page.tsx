import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { ReviewForm } from '@/components/review-form';

export const dynamic = 'force-dynamic';

export default async function NewReviewPage({ params }: { params: { slug: string } }) {
  const session = await auth();
  if (!session) redirect(`/login?from=/products/${params.slug}/review/new`);
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="text-4xl font-semibold tracking-tight text-foreground">Write a review</h1>
        <p className="mt-2 text-base text-muted-foreground">
          Help others by sharing your honest experience.
        </p>
      </div>
      <ReviewForm slug={params.slug} />
    </main>
  );
}
