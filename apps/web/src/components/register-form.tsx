'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RegisterInput } from '@app/shared';
import { toast } from 'sonner';
import { registerAction } from '@/lib/server-actions/register';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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
      <div className="space-y-2">
        <Label htmlFor="register-name">Name</Label>
        <Input id="register-name" placeholder="Your name" {...register('name')} />
        {formState.errors.name && (
          <p className="text-sm text-destructive">{formState.errors.name.message}</p>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="register-email">Email</Label>
        <Input
          id="register-email"
          type="email"
          placeholder="you@example.com"
          {...register('email')}
        />
        {formState.errors.email && (
          <p className="text-sm text-destructive">{formState.errors.email.message}</p>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="register-password">Password</Label>
        <Input
          id="register-password"
          type="password"
          placeholder="At least 8 characters"
          {...register('password')}
        />
        {formState.errors.password && (
          <p className="text-sm text-destructive">{formState.errors.password.message}</p>
        )}
      </div>
      <Button className="w-full" size="lg" type="submit" disabled={formState.isSubmitting}>
        {formState.isSubmitting ? 'Creating…' : 'Create account'}
      </Button>
    </form>
  );
}
