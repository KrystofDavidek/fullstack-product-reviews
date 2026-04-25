import 'server-only';
import { auth } from '@/auth';

const base = process.env.INTERNAL_API_URL ?? process.env.NEXT_PUBLIC_API_URL!;

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = await auth();
  const apiToken = (session as any)?.apiToken as string | undefined;
  const headers: Record<string, string> = { 'content-type': 'application/json', ...(init.headers as Record<string, string> | undefined) };
  if (apiToken) headers.Authorization = `Bearer ${apiToken}`;
  const res = await fetch(`${base}${path}`, { ...init, headers, cache: init.cache ?? 'no-store' });
  if (!res.ok) throw new Error(`API ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

export const apiServer = {
  get: <T>(path: string, opts?: RequestInit) => call<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, body: unknown) => call<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) => call<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: (path: string) => call<unknown>(path, { method: 'DELETE' }),
};
