import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { apiServer } from '@/lib/api-server';
import type { UserDto } from '@app/shared';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

function initials(name?: string | null) {
  if (!name) return 'U';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');
}

export default async function MePage() {
  const session = await auth();
  if (!session) redirect('/login');
  const me = await apiServer.get<UserDto>('/me');
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Card>
        <CardHeader>
          <CardTitle>Your profile</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-4">
          <Avatar className="h-16 w-16">
            {me.image ? <AvatarImage src={me.image} alt={me.name ?? ''} /> : null}
            <AvatarFallback className="text-lg">{initials(me.name)}</AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <p className="text-lg font-semibold">{me.name}</p>
            <p className="text-sm text-muted-foreground">{me.email}</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/me/reviews">My reviews</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
