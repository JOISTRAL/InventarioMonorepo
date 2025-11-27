// src/lib/locations.ts
import { http } from './api';
import { getToken } from './auth';

export type Location = {
  id: string;
  name: string;
  isActive?: boolean;
};

async function authHeaders(): Promise<Record<string, string> | undefined> {
  const token = await getToken();
  return token ? { Authorization: `Bearer ${token}` } : undefined;
}

/** Listar ubicaciones */
export async function listLocations(): Promise<Location[]> {
  const headers = await authHeaders();
  const res = await http<Location[]>('/locations', { headers });
  return Array.isArray(res) ? res : [];
}

/** Crear ubicación (solo admin, igual que desktop) */
export async function createLocation(name: string): Promise<Location> {
  const headers = await authHeaders();
  return http<Location>('/locations', {
    method: 'POST',
    headers,
    body: JSON.stringify({ name }),
  });
}

/** Actualizar ubicación (nombre / isActive) */
export async function updateLocation(
  id: string,
  patch: Partial<Pick<Location, 'name' | 'isActive'>>,
): Promise<Location> {
  const headers = await authHeaders();
  return http<Location>(`/locations/${id}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(patch),
  });
}

/** Renombrar ubicación (helper) */
export async function renameLocation(
  id: string,
  name: string,
): Promise<Location> {
  const headers = await authHeaders();
  return http<Location>(`/locations/${id}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ name }),
  });
}

/** Eliminar ubicación (solo admin) */
export async function deleteLocation(
  id: string,
): Promise<{ ok: true }> {
  const headers = await authHeaders();
  return http<{ ok: true }>(`/locations/${id}`, {
    method: 'DELETE',
    headers,
  });
}
