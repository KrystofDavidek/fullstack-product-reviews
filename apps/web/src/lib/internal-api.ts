const url = process.env.INTERNAL_API_URL!;
const secret = process.env.INTERNAL_API_SECRET!;

export async function internalPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${url}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-internal-secret': secret },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Internal API ${path} failed: ${res.status} ${text}`);
  }
  return res.json() as Promise<T>;
}
