// src/lib/items.ts
import { http } from './api';
import { getToken, getCurrentUser } from './auth';

// Tipo base de Item (ajústalo si tu backend devuelve más cosas)
export type Item = {
  id: string;
  name: string;
  barcode: string;
  hasStock?: boolean;
  quantity?: number | null;
  inUse?: boolean | null;
  location?: { id: string; name: string } | null;
  status?: 'LIBRE' | 'EN_USO' | 'REPARACION' | 'BAJA';
  encargado?: { id: string; username: string } | null;
};

async function authHeaders() {
  const token = await getToken();
  return token ? { Authorization: `Bearer ${token}` } : undefined;
}

function q(params: Record<string, any>): string {
  const usp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      usp.append(key, String(value));
    }
  });
  const s = usp.toString();
  return s ? `?${s}` : '';
}

/** Lista de ítems (catálogo) */
export async function listItems(): Promise<Item[]> {
  const headers = await authHeaders();
  const res = await http<Item[]>('/items', { headers });
  return Array.isArray(res) ? res : [];
}

/** Obtener un ítem */
export async function getItem(id: string): Promise<Item> {
  const headers = await authHeaders();
  return http<Item>(`/items/${id}`, { headers });
}

/**
 * Crear ítem
 */
export type CreateItemInput = {
  name: string;
  locationId: string;
  hasStock?: boolean;
  quantity?: number;
  inUse?: boolean | null;
};

export async function createItem(payload: CreateItemInput): Promise<Item> {
  const headers = await authHeaders();
  return http<Item>('/items', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
}

/**
 * Actualizar ítem (estado, ubicación, etc.)
 */
export type UpdateItemInput = Partial<{
  locationId: string;
  status: 'LIBRE' | 'EN_USO' | 'REPARACION' | 'BAJA';
}>;

export async function updateItem(
  id: string,
  patch: UpdateItemInput,
): Promise<Item> {
  const headers = await authHeaders();
  return http<Item>(`/items/${id}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(patch),
  });
}

/** Buscar por código de barras (EAN-13) — parámetro `code` */
export async function scanByBarcode(barcode: string): Promise<Item> {
  const headers = await authHeaders();
  return http<Item>(`/items/scan${q({ code: barcode })}`, { headers });
}

/** Eliminar ítem (solo ADMIN) */
export async function deleteItem(id: string): Promise<{ ok: true }> {
  const headers = await authHeaders();
  return http<{ ok: true }>(`/items/${id}`, {
    method: 'DELETE',
    headers,
  });
}

export async function setItemEncargado(
  id: string,
  encargadoId: string | null,
): Promise<Item> {
  const headers = await authHeaders();
  return http<Item>(`/items/${id}/encargado`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ encargadoId }),
  });
}

/**
 * Solicitar eliminación (OPERADOR / ADMIN) – igual que en desktop
 * POST /items/:id/delete-request
 * body: { reason?, userId: username }
 */
export async function requestDeleteItem(
  id: string,
  reason?: string,
) {
  const headers = await authHeaders();
  const user = await getCurrentUser();

  return http(`/items/${id}/delete-request`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      reason,
      // igual que en desktop: userId contiene el username
      userId: user?.username ?? 'anonymous',
    }),
  });
}
