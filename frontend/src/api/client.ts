import { getValidAccessToken } from '../supabase-auth';

export async function checkHealth(): Promise<{ status: string }> {
  const response = await fetch('/healthz', { cache: 'no-store' });
  if (!response.ok) throw new Error(`API respondeu ${response.status}`);
  return response.json() as Promise<{ status: string }>;
}

const jsonHeaders = { 'Content-Type': 'application/json' };

export function jsonRequest<T>(path: string, method: 'POST' | 'PUT' | 'PATCH', body: unknown): Promise<T> {
  return authenticatedRequest<T>(path, { method, headers: jsonHeaders, body: JSON.stringify(body) });
}

export async function authenticatedRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getValidAccessToken();
  if (!token) throw new ApiError(401, 'Entre na sua conta antes de continuar.');
  const response = await fetch(path, {
    ...init,
    cache: 'no-store',
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
  });
  const data: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = data as { error?: string };
    throw new ApiError(response.status, error.error || `API respondeu ${response.status}`,data);
  }
  return data as T;
}

export class ApiError extends Error {
  constructor(public readonly status: number, message: string,public readonly details?:unknown) { super(message); this.name = 'ApiError'; }
}
