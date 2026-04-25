import Link from 'next/link';

export const dynamic = 'force-static';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-3xl font-bold">Product Reviews</h1>
      <p className="mt-4 text-neutral-600">
        A demo of NestJS + Next.js App Router with deliberate per-route rendering strategies.
      </p>
      <Link className="mt-6 inline-block rounded bg-black px-4 py-2 text-white" href="/products">
        Browse products
      </Link>
    </main>
  );
}
