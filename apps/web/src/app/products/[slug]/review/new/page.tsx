import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { ReviewForm } from '@/components/review-form';

export const dynamic = 'force-dynamic';

export default async function NewReviewPage({ params }: { params: { slug: string } }) {
  const session = await auth();
  if (!session) redirect(`/login?from=/products/${params.slug}/review/new`);
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="mb-4 text-2xl font-bold">Write a review</h1>
      <ReviewForm slug={params.slug} />
    </main>
  );
}
