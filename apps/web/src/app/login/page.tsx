import Link from 'next/link';
import { LoginForm } from '@/components/login-form';
import { Card, CardContent } from '@/components/ui/card';

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
      <Card className="w-full overflow-hidden bg-card shadow-soft-lg">
        <div
          className="h-3 w-full"
          style={{
            background: 'linear-gradient(90deg, #FF6B5B 0%, #FCEDE6 60%, #EDE7F6 100%)',
          }}
          aria-hidden
        />
        <CardContent className="p-8">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">Welcome back</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in to write reviews and manage your account.
          </p>
          <div className="mt-6">
            <LoginForm />
          </div>
          <p className="mt-6 text-sm text-muted-foreground">
            New here?
            <Link href="/register" className="ml-1 font-semibold text-primary hover:underline">
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
