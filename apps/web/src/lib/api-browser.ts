'use client';
import { getSession } from 'next-auth/react';

const base = process.env.NEXT_PUBLIC_API_URL!;

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = await getSession();
  const apiToken = (session as any)?.apiToken as string | undefined;
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (apiToken) headers.Authorization = `Bearer ${apiToken}`;
  const res = await fetch(`${base}${path}`, { ...init, headers });
  if (!res.ok) throw new Error(`API ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

export const apiBrowser = {
  get: <T>(path: string) => call<T>(path),
  post: <T>(path: string, body: unknown) =>
    call<T>(path, { method: 'POST', body: JSON.stringify(body) }),
};
