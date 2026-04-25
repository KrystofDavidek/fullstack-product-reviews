'use server';
import { RegisterInput, type UserDto } from '@app/shared';
import { internalPost } from '../internal-api';
import { signIn } from '@/auth';

export async function registerAction(
  data: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = RegisterInput.safeParse(data);
  if (!parsed.success) return { ok: false, error: 'Invalid input' };
  try {
    await internalPost<UserDto>('/auth/register', parsed.data);
    await signIn('credentials', {
      email: parsed.data.email,
      password: parsed.data.password,
      redirect: false,
    });
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Registration failed' };
  }
}
