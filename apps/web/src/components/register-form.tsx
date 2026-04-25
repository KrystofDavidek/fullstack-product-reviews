'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RegisterInput } from '@app/shared';
import { toast } from 'sonner';
import { registerAction } from '@/lib/server-actions/register';

export function RegisterForm() {
  const { register, handleSubmit, formState } = useForm<RegisterInput>({
    resolver: zodResolver(RegisterInput),
  });
  const onSubmit = async (v: RegisterInput) => {
    const res = await registerAction(v);
    if (!res.ok) toast.error(res.error);
    else window.location.href = '/me';
  };
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <input className="w-full rounded border p-2" placeholder="name" {...register('name')} />
      <input className="w-full rounded border p-2" placeholder="email" {...register('email')} />
      <input
        className="w-full rounded border p-2"
        placeholder="password (min 8)"
        type="password"
        {...register('password')}
      />
      <button
        className="w-full rounded bg-black px-4 py-2 text-white"
        type="submit"
        disabled={formState.isSubmitting}
      >
        {formState.isSubmitting ? 'Creating…' : 'Create account'}
      </button>
    </form>
  );
}
