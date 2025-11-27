import { api } from './http';
import type { Location } from './types';

export const listLocations = () => api<Location[]>('/locations');

export const createLocation = (name: string) =>
  api<Location>('/locations', { method: 'POST', body: JSON.stringify({ name }) });

export const updateLocation = (id: string, patch: Partial<Pick<Location, 'name' | 'isActive'>>) =>
  api<Location>(`/locations/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });

export const renameLocation = (id: string, name: string): Promise<Location> =>
  api<Location>(`/locations/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) });

export const deleteLocation = (id: string): Promise<{ ok: true }> =>
  api(`/locations/${id}`, { method: 'DELETE' });
