export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { headers, ...rest } = init;
  const requestHeaders = new Headers(headers);
  if (typeof rest.body === 'string') requestHeaders.set('Content-Type', 'application/json');
  let res: Response;
  try {
    res = await fetch(path, {
      cache: 'no-store',
      ...rest,
      headers: requestHeaders,
      signal: init.signal ?? AbortSignal.timeout(rest.body instanceof FormData ? 65000 : 15000),
    });
  } catch {
    throw new Error('Cannot reach the journal. Check your connection and try again.');
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error?.message || 'Request failed. Please try again.');
  }
  return res.json() as Promise<T>;
}
export function query(values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values))
    if (value !== undefined && value !== '') params.set(key, String(value));
  return params.size ? '?' + params.toString() : '';
}
