'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { VerifyCredentialsInput } from '@app/shared';
import { signIn } from 'next-auth/react';
import { toast } from 'sonner';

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
      <input className="w-full rounded border p-2" placeholder="email" {...register('email')} />
      {formState.errors.email && (
        <p className="text-sm text-red-600">{formState.errors.email.message}</p>
      )}
      <input
        className="w-full rounded border p-2"
        placeholder="password"
        type="password"
        {...register('password')}
      />
      {formState.errors.password && (
        <p className="text-sm text-red-600">{formState.errors.password.message}</p>
      )}
      <button className="w-full rounded bg-black px-4 py-2 text-white" type="submit">
        Login
      </button>
      <button
        className="w-full rounded border px-4 py-2"
        type="button"
        onClick={() => signIn('google', { callbackUrl: '/me' })}
      >
        Continue with Google
      </button>
    </form>
  );
}
