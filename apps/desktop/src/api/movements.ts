import { api, q } from './http';
import type { Movement } from './types';

export type ListMovementsParams = {
  limit?: number;      // usa 'limit' como en el backend
  itemId?: string;     // si viene, usamos /by-item/:id
};

export type ActivityEvent = {
  kind: 'MOVE' | 'ITEM_UPDATE';
  id: string;
  at: string; // ISO del servidor
  who?: string | null;
  title: string;
  details?: string;
  meta?: any;
};

export type ItemActivityResponse = {
  item: { id: string; name: string; barcode: string };
  total: number;
  events: ActivityEvent[];
};

export const getItemActivity = (itemId: string, limit = 100) =>
  api<ItemActivityResponse>(`/movements/activity/${itemId}?limit=${limit}`);

export const listMovements = (p: ListMovementsParams = {}) => {
  const { limit = 50, itemId } = p;
  if (itemId) return movementsByItem(itemId);
  return recentMovs(limit);
};

export const recentMovs = (limit = 50) =>
  api<Movement[]>(`/movements${q({ limit })}`);

export const movementsByItem = (itemId: string) =>
  api<Movement[]>(`/movements/by-item/${itemId}`);

export type PostMovementInput = {
  itemId: string;
  type: 'IN' | 'OUT' | 'ADJUST';
  qty: number;
  note?: string;
};

export const postMovement = (m: PostMovementInput) => {
  const payload = { ...m, qty: Number(m.qty) }; // <- asegura número
  return api<Movement>('/movements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

