import { api } from './http';
import { clearToken, setToken, setUser, type UserInfo } from './base';

export async function login(username: string, password: string) {
  const r = await api<{ access_token: string; user: UserInfo }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setToken(r.access_token);
  setUser(r.user);
  return r;
}

export async function me() {
  return api('/auth/me');
}

export function logout() {
  clearToken();
  location.reload();
}
