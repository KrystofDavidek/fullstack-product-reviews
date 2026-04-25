import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { apiServer } from '@/lib/api-server';
import type { UserDto } from '@app/shared';

export const dynamic = 'force-dynamic';

export default async function MePage() {
  const session = await auth();
  if (!session) redirect('/login');
  const me = await apiServer.get<UserDto>('/me');
  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="text-2xl font-bold">{me.name}</h1>
      <p className="text-neutral-600">{me.email}</p>
    </main>
  );
}
