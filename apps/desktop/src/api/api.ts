// src/api.ts

// En esta app de escritorio SIEMPRE usamos localhost:3000
const API_BASE = 'http://localhost:3000';

export function getApiBase(): string {
  // Devolvemos siempre la base fija (sin slashes extra al final)
  return API_BASE.replace(/\/+$/, '');
}

// Mantengo esta función para no romper SettingsPage, pero ya no cambia nada.
export function setApiBase(_url: string) {
  console.warn('[setApiBase] Ignorado: esta build usa siempre http://localhost:3000');
}

/* ====== token & user ====== */
type Role = 'ADMIN' | 'OPERADOR';
export type UserInfo = { id: string; username: string; role: Role };

export function setToken(token: string) { localStorage.setItem('token', token); }
export function getToken() { return localStorage.getItem('token'); }
export function clearToken() { localStorage.removeItem('token'); }

export function setUser(u: UserInfo) { localStorage.setItem('user', JSON.stringify(u)); }
export function getUser(): UserInfo | null {
  const s = localStorage.getItem('user');
  return s ? (JSON.parse(s) as UserInfo) : null;
}

/* ====== helpers ====== */
function authHeaders(): HeadersInit {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

export async function api(path: string, opts: RequestInit = {}) {
  const base = getApiBase();
  const headers: any = { 'Content-Type': 'application/json', ...authHeaders(), ...(opts.headers || {}) };
  const url = `${base}${path}`;
  const res = await fetch(url, { ...opts, headers });

  console.log('[api]', opts.method ?? 'GET', url, res.status);

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const j = await res.json();
      if (j?.message) msg = Array.isArray(j.message) ? j.message.join(', ') : j.message;
    } catch {}
    console.warn('[api:error]', url, msg);
    throw new Error(msg);
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  console.log('[api:ok]', url, Array.isArray(data) ? 'array' : typeof data);
  return data;
}

function q(params?: Record<string, string | number | boolean | undefined>) {
  const usp = new URLSearchParams();
  if (!params) return '';
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) usp.set(k, String(v));
  }
  const s = usp.toString();
  return s ? `?${s}` : '';
}

/* ====== Auth ====== */
export const login = async (u: string, p: string) => {
  const r = await api('/auth/login', { method: 'POST', body: JSON.stringify({ username: u, password: p }) });
  setToken(r.access_token); setUser(r.user);
  return r;
};

/* ====== LAN / Health ====== */
export const getLanInfo = () => api('/lan');
export const pingHealth = () => api('/health');

/* ====== Locations ====== */
export const listLocations        = () => api('/locations');              // activas (para selects)
export const listLocationsAdmin   = () => api('/locations/admin');        // todas (solo admin en server)
export const createLocation       = (name: string) => api('/locations', { method: 'POST', body: JSON.stringify({ name }) });
export const updateLocation       = (id: string, data: Partial<{ name: string; isActive: boolean }>) =>
  api(`/locations/${id}`, { method: 'PATCH', body: JSON.stringify(data) });

/* ====== Items / Movements ====== */
export const listItems = async () => {
  const res = await api('/items');
  return Array.isArray(res) ? res : (res?.items ?? res?.data ?? res?.rows ?? []);
};

// Crear item: el barcode se genera en el servidor
export const createItem = (i: { name: string; locationId: string; hasStock?: boolean }) =>
  api('/items', { method: 'POST', body: JSON.stringify(i) });

// Actualizar: solo locationId o inUse (según reglas del server)
export const updateItem = (id: string, i: Partial<{ locationId: string; inUse: boolean }>) =>
  api(`/items/${id}`, { method: 'PATCH', body: JSON.stringify(i) });

// Eliminar definitivo: solo admin
export const deleteItem = (id: string) => api(`/items/${id}`, { method: 'DELETE' });

// Escanear por barcode (EAN-13)
export const scanByCode = (code: string) => api(`/items/scan${q({ code })}`);

// Movements (solo items con hasStock=true)
export const recentMovs   = (limit = 20) => api(`/movements${q({ limit })}`);
export const postMovement = (m: { itemId: string; type: 'IN'|'OUT'|'ADJUST'; qty: number; note?: string }) =>
  api('/movements', { method: 'POST', body: JSON.stringify(m) });

/* ====== Deletion Requests (operador → admin) ====== */
export const requestDeletion       = (itemId: string, reason?: string) =>
  api(`/items/${itemId}/delete-request`, { method: 'POST', body: JSON.stringify({ reason }) });

export const listDeletionRequests  = () => api('/admin/delete-requests');
export const approveDeletion       = (reqId: string) => api(`/admin/delete-requests/${reqId}/approve`, { method: 'POST' });
export const rejectDeletion        = (reqId: string) => api(`/admin/delete-requests/${reqId}/reject`,  { method: 'POST' });

/* ====== Users (ADMIN) ====== */
// En server: POST /users (no /users/register)
export const listUsers     = () => api('/users');
export const createUser    = (u: { username: string; password: string; role: Role; isActive?: boolean }) =>
  api('/users', { method: 'POST', body: JSON.stringify(u) });

// Server espera { isActive } en PATCH /users/:id/active
export const setUserActive = (id: string, isActive: boolean) =>
  api(`/users/${id}/active`, { method: 'PATCH', body: JSON.stringify({ isActive }) });

export const deleteUserApi = (id: string) => api(`/users/${id}`, { method: 'DELETE' });

/* ====== Audit logs ====== */
export async function listAudits(params?: { take?: number; cursor?: string; entity?: string }) {
  const usp = new URLSearchParams();
  if (params?.take)   usp.set('take',   String(params.take));
  if (params?.cursor) usp.set('cursor', params.cursor);
  if (params?.entity) usp.set('entity', params.entity);

  const res = await api(`/audits${usp.toString() ? `?${usp.toString()}` : ''}`);
  return Array.isArray(res) ? res : (res?.data ?? res?.items ?? []);
}
