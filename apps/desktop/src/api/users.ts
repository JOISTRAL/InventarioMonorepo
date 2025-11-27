import { api } from './http';
import type { Role } from './types';
import { getUser } from './base';

export type UserRow = {
  id: string;
  username: string;
  role: Role;        // 'ADMIN' | 'OPERADOR'
  active: boolean;   // alinea con la UI
  createdAt: string;
};

export type RegisterUserInput = {
  username: string;
  password: string;
  role: Role;
};

/** Listar usuarios */
export const listUsers = async (): Promise<UserRow[]> => {
  const res = await api<UserRow[]>('/users');
  return Array.isArray(res) ? res : [];
};

/** Registrar usuario con fallback de rutas */
export const registerUser = async (data: RegisterUserInput) => {
  // 1) /auth/register
  try {
    return await api<UserRow>('/users', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  } catch (e: any) {
    if (e?.status !== 404) throw e;
  }
  // 2) /users/register
  try {
    return await api<UserRow>('/users/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  } catch (e: any) {
    if (e?.status !== 404) throw e;
  }
  // 3) POST /users
  return api<UserRow>('/users', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

/** Activar/Desactivar usuario */
export const setUserActive = (id: string, isActive: boolean) =>
  api(`/users/${id}/active`, { method: 'PATCH', body: JSON.stringify({ isActive }) });

/** Eliminar usuario */
export const deleteUserApi = (id: string) =>
  api<{ ok: true }>(`/users/${id}`, { method: 'DELETE' });

/** Helper: usuario de sesión */
export const currentUser = () => getUser() as { id: string; username: string; role: Role } | null;
