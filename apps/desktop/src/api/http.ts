// http.ts
import { authHeaders, getApiBase } from './base';

export async function api<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  const base = getApiBase();
  const url  = `${base}${path}`;

  const headers = new Headers({
    ...authHeaders(),
    ...(opts.headers || {}),
  });

  // Si hay body y no está serializado, serialízalo y pon Content-Type
  let body = opts.body as any;
  if (body !== undefined && body !== null) {
    const isString = typeof body === 'string';
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    if (!isString && headers.get('Content-Type')?.includes('application/json')) {
      body = JSON.stringify(body);
    }
  }

  const res = await fetch(url, { ...opts, headers, body });

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      // intenta JSON con shape Nest
      const j = await res.json();
      if (j?.message) msg = Array.isArray(j.message) ? j.message.join(', ') : j.message;
      else if (j?.error) msg = j.error;
      else msg = JSON.stringify(j);
    } catch {
      try { msg = await res.text(); } catch {}
    }
    throw new Error(msg || `HTTP ${res.status}`);
  }

  if (res.status === 204) return null as T;

  // intenta JSON; si no, devuelve texto
  const ct = res.headers.get('Content-Type') || '';
  if (ct.includes('application/json')) return (await res.json()) as T;

  const text = await res.text();
  return (text as unknown) as T;
}

export function q(params?: Record<string, string | number | boolean | undefined>) {
  const usp = new URLSearchParams();
  if (!params) return '';
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) usp.set(k, String(v));
  }
  const s = usp.toString();
  return s ? `?${s}` : '';
}
