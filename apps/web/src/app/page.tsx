import Link from 'next/link';
import { ArrowRight, ShoppingBag, Star, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export const dynamic = 'force-static';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <section className="grid gap-10 md:grid-cols-2 md:items-center">
        <div className="space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1 text-xs text-muted-foreground">
            <ShoppingBag className="h-3.5 w-3.5" />
            Demo e-commerce reviews app
          </span>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Honest product reviews from real shoppers
          </h1>
          <p className="text-lg text-muted-foreground">
            Browse the catalog, read what others think, and share your own take. A demo of NestJS +
            Next.js App Router with deliberate per-route rendering strategies.
          </p>
          <div className="flex flex-wrap items-center gap-3">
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
          <p className="text-xs text-muted-foreground">
            Demo accounts: <span className="font-mono">alice@example.com</span> /{' '}
            <span className="font-mono">carol@example.com</span> with password{' '}
            <span className="font-mono">password1</span>, or sign in as{' '}
            <span className="font-mono">bob</span> via Google.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardContent className="flex flex-col gap-2 p-6">
              <Star className="h-5 w-5 text-yellow-500" />
              <h3 className="font-semibold">Verified ratings</h3>
              <p className="text-sm text-muted-foreground">
                Aggregate stars and review counts on every product.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col gap-2 p-6">
              <Users className="h-5 w-5" />
              <h3 className="font-semibold">Sign in &amp; review</h3>
              <p className="text-sm text-muted-foreground">
                Credentials or Google OAuth, then post your own review.
              </p>
            </CardContent>
          </Card>
          <Card className="sm:col-span-2">
            <CardContent className="flex flex-col gap-2 p-6">
              <ShoppingBag className="h-5 w-5" />
              <h3 className="font-semibold">Familiar shopping vibe</h3>
              <p className="text-sm text-muted-foreground">
                Catalog, product detail, write-a-review and personal review history — all the e-shop
                basics.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
