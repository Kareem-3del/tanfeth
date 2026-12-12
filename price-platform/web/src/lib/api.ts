'use client';
import { useAuth } from './auth-store';

export class ApiError extends Error {
  constructor(public status: number, public code: string | null, message: string, public details?: unknown) {
    super(message);
  }
}

/** All HTTP goes through here: bearer token attached, 401 signs out, errors normalised. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const token = useAuth.getState().token;
  const headers = new Headers(init.headers);
  if (token) headers.set('authorization', `Bearer ${token}`);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set('content-type', 'application/json');
    body = JSON.stringify(init.json);
  }
  const res = await fetch(`/api${path}`, { ...init, headers, body });
  if (res.status === 401 && token) useAuth.getState().signOut();
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new ApiError(res.status, err.code ?? null, err.message ?? res.statusText, err.details);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
