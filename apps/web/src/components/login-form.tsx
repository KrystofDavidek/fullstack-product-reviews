'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { VerifyCredentialsInput } from '@app/shared';
import { signIn } from 'next-auth/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function LoginForm() {
  const { register, handleSubmit, formState } = useForm<VerifyCredentialsInput>({
    resolver: zodResolver(VerifyCredentialsInput),
  });
  const onSubmit = async (v: VerifyCredentialsInput) => {
    const res = await signIn('credentials', { ...v, redirect: false });
    if (res?.error) toast.error('Invalid credentials');
    else window.location.href = '/me';
  };
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="login-email">Email</Label>
        <Input id="login-email" type="email" placeholder="you@example.com" {...register('email')} />
        {formState.errors.email && (
          <p className="text-sm text-destructive">{formState.errors.email.message}</p>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="login-password">Password</Label>
        <Input
          id="login-password"
          type="password"
          placeholder="••••••••"
          {...register('password')}
        />
        {formState.errors.password && (
          <p className="text-sm text-destructive">{formState.errors.password.message}</p>
        )}
      </div>
      <Button className="w-full" size="lg" type="submit" disabled={formState.isSubmitting}>
        {formState.isSubmitting ? 'Signing in…' : 'Sign in'}
      </Button>
      <Button
        className="w-full"
        size="lg"
        variant="outline"
        type="button"
        onClick={() => signIn('google', { callbackUrl: '/me' })}
      >
        <span
          aria-hidden
          className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-[11px] font-bold text-background"
        >
          G
        </span>
        Continue with Google
      </Button>
    </form>
  );
}
