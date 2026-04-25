import Link from 'next/link';
import { ArrowRight, ShoppingBag, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-static';

export default function HomePage() {
  return (
    <main className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-20 left-1/2 -z-10 h-[480px] w-[720px] -translate-x-1/2 rounded-full opacity-40 blur-3xl"
        style={{
          background: 'radial-gradient(closest-side, #FF6B5B 0%, #FCEDE6 55%, transparent 80%)',
        }}
      />
      <section className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
          <Sparkles className="h-3.5 w-3.5" />
          Demo storefront for honest product reviews
        </span>
        <h1 className="mt-6 text-5xl font-bold tracking-tight text-foreground sm:text-6xl md:text-7xl">
          Reviews that feel like a friend recommending.
        </h1>
        <p className="mt-6 text-lg text-muted-foreground">
          Browse the catalog, read what real shoppers think, and share your own take. A demo of
          NestJS + Next.js App Router with deliberate per-route rendering strategies.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg">
            <Link href="/products">
              Browse products
              <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/register">Create an account</Link>
          </Button>
        </div>
      </section>

      <section className="mt-20 grid gap-6 md:grid-cols-2">
        <Link
          href="/products"
          className="group relative overflow-hidden rounded-3xl bg-card p-8 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft-lg"
        >
          <div
            aria-hidden
            className="absolute inset-x-0 -top-20 h-40 bg-gradient-to-br from-rose-200 via-orange-200 to-amber-100 blur-2xl opacity-70"
          />
          <div className="relative">
            <div className="mb-6 flex h-32 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-200 via-orange-100 to-amber-100">
              <ShoppingBag className="h-10 w-10 text-foreground/70" />
            </div>
            <h3 className="text-2xl font-semibold tracking-tight">Shop the catalog</h3>
            <p className="mt-2 text-muted-foreground">
              Aggregate stars, real review counts, and a familiar e-shop layout. Click in to read
              what people actually thought.
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary group-hover:underline">
              Browse all products <ArrowRight className="h-4 w-4" />
            </span>
          </div>
        </Link>

        <div className="relative overflow-hidden rounded-3xl bg-secondary p-8 shadow-soft">
          <h3 className="text-2xl font-semibold tracking-tight">Try the demo</h3>
          <p className="mt-2 text-muted-foreground">
            Sign in with one of the seed accounts and write your first review.
          </p>
          <ul className="mt-5 space-y-2 text-sm">
            <li className="rounded-2xl bg-card px-4 py-3">
              <span className="font-mono text-foreground">alice@example.com</span>
              <span className="mx-2 text-muted-foreground">·</span>
              <span className="font-mono text-muted-foreground">password1</span>
            </li>
            <li className="rounded-2xl bg-card px-4 py-3">
              <span className="font-mono text-foreground">carol@example.com</span>
              <span className="mx-2 text-muted-foreground">·</span>
              <span className="font-mono text-muted-foreground">password1</span>
            </li>
            <li className="rounded-2xl bg-card px-4 py-3 text-muted-foreground">
              Or sign in as <span className="font-mono text-foreground">bob</span> via Google.
            </li>
          </ul>
          <div className="mt-6 flex gap-2">
            <Button asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/register">Create account</Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}
