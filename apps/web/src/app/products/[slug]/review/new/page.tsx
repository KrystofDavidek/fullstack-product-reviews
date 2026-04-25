import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { ReviewForm } from '@/components/review-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function NewReviewPage({ params }: { params: { slug: string } }) {
  const session = await auth();
  if (!session) redirect(`/login?from=/products/${params.slug}/review/new`);
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Card>
        <CardHeader>
          <CardTitle>Write a review</CardTitle>
          <CardDescription>Help others by sharing your honest experience.</CardDescription>
        </CardHeader>
        <CardContent>
          <ReviewForm slug={params.slug} />
        </CardContent>
      </Card>
    </main>
  );
}
