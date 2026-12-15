import { stagingToken } from './staging-token';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

type ApiOptions = RequestInit & { token?: string };

/** Server-side only: attaches the staging admin token when one is configured. */
export async function apiRequest(path: string, options: ApiOptions = {}): Promise<Response> {
  const { token = stagingToken(), ...init } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return fetch(`${API_BASE}${path}`, { ...init, headers, cache: 'no-store' });
}

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const res = await apiRequest(path, options);
  if (!res.ok) {
    // Pages fall back to an empty state, so log the reason or it is invisible.
    console.error(`API ${path} failed: ${res.status}`);
    throw new Error(`API ${path} failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}
