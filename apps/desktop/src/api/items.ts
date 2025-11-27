import { api, q } from './http';
import type { Item } from './types';

/** Lista de ítems (catálogo) */
export const listItems = async () => {
  const res = await api<Item[]>('/items');
  return Array.isArray(res) ? res : [];
};

/** Obtener un ítem */
export const getItem = (id: string) => api<Item>(`/items/${id}`);

/**
 * Crear ítem
 * NOTA: el backend genera automáticamente `barcode` EAN-13.
 * Campos requeridos: name, locationId
 * Campos opcionales:
 *  - hasStock (default false)
 *  - quantity (si hasStock=true, default sugerido 1+)
 *  - inUse (cuando hasStock=false)
 */
export type CreateItemInput = {
  name: string;
  locationId: string;
  hasStock?: boolean;
  quantity?: number;
  inUse?: boolean | null;
};
export const createItem = (payload: CreateItemInput) =>
  api<Item>('/items', { method: 'POST', body: JSON.stringify(payload) });

/**
 * Actualizar ítem
 * Para tu flujo actual, principalmente cambiar `locationId`.
 * Dejamos campos opcionales por si habilitas edición admin.
 */
export type UpdateItemInput = Partial<{
  locationId: string;
  status: 'LIBRE' | 'EN_USO' | 'REPARACION' | 'BAJA';
}>;

export const updateItem = (id: string, patch: UpdateItemInput) =>
  api<Item>(`/items/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });

/** Buscar por código de barras (EAN-13) — parámetro `code` */
export const scanByBarcode = (barcode: string) =>
  api<Item>(`/items/scan${q({ code: barcode })}`);

/** Eliminar ítem (solo ADMIN; operadores deben usar solicitudes de eliminación) */
export const deleteItem = (id: string) =>
  api<{ ok: true }>(`/items/${id}`, { method: 'DELETE' });

export const setItemEncargado = (id: string, encargadoId: string | null) =>
  api<Item>(`/items/${id}/encargado`, {
    method: 'PATCH',
    body: JSON.stringify({ encargadoId }),
  });
