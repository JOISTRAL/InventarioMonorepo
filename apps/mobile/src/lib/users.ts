// src/lib/users.ts
import { http } from './api';
import { getToken } from './auth';

// Si ya tienes Role en otro lado, puedes importar type Role desde ahí.
// Aquí lo definimos local para que sea compatible.
export type Role = 'ADMIN' | 'OPERADOR';

export type UserRow = {
  id: string;
  username: string;
  role: Role;
  active?: boolean;
  createdAt?: string;
};

async function authHeaders() {
  const token = await getToken();
  return token ? { Authorization: `Bearer ${token}` } : undefined;
}

/** Listar usuarios (para que ADMIN pueda cambiar encargado) */
export async function listUsers(): Promise<UserRow[]> {
  const headers = await authHeaders();
  const res = await http<UserRow[]>('/users', { headers });
  return Array.isArray(res) ? res : [];
}
