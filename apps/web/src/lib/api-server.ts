import 'server-only';
import { auth } from '@/auth';

const base = process.env.INTERNAL_API_URL ?? process.env.NEXT_PUBLIC_API_URL!;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function toApiError(path: string, res: Response): Promise<ApiError> {
  let code = 'HTTP_ERROR';
  let message = `API ${path} failed: ${res.status}`;
  try {
    const body = await res.json();
    if (body?.error?.message) {
      code = body.error.code ?? code;
      message = body.error.message;
    }
  } catch {
    // not json — keep defaults
  }
  return new ApiError(res.status, code, message);
}

interface FetchOpts extends RequestInit {
  /** Override the Next fetch cache directive. ISR-friendly default for public calls. */
  next?: { revalidate?: number; tags?: string[] };
}

async function callPublic<T>(path: string, init: FetchOpts = {}): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  if (!res.ok) throw await toApiError(path, res);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

async function callAuthed<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = await auth();
  const apiToken = (session as any)?.apiToken as string | undefined;
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (apiToken) headers.Authorization = `Bearer ${apiToken}`;
  const res = await fetch(`${base}${path}`, { ...init, headers, cache: init.cache ?? 'no-store' });
  if (!res.ok) throw await toApiError(path, res);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/**
 * Public, cache-friendly server fetcher. Does not read cookies, so server components using it
 * can be statically rendered or use ISR via `next.revalidate`.
 */
export const apiServerPublic = {
  get: <T>(path: string, init?: FetchOpts) => callPublic<T>(path, { ...init, method: 'GET' }),
};

/**
 * Authenticated server fetcher. Reads the session, so any route using it becomes dynamic.
 */
export const apiServer = {
  get: <T>(path: string, opts?: RequestInit) => callAuthed<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, body: unknown) =>
    callAuthed<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    callAuthed<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: (path: string) => callAuthed<unknown>(path, { method: 'DELETE' }),
};
