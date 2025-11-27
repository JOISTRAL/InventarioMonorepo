// src/base.ts

const API_BASE = 'http://localhost:3000';
const LS_KEY = 'inv.api.base';      // lo seguimos usando solo para QR / settings si quieres
const TOKEN_KEY = 'token';
const USER_KEY = 'user';

export type UserInfo = {
  id: string;
  username: string;
  role: 'ADMIN' | 'OPERADOR';
};

/**
 * 🔹 Para la app de escritorio: SIEMPRE localhost:3000
 * Ignoramos lo que haya en localStorage o en variables de entorno.
 */
export function getApiBase(): string {
  return API_BASE.replace(/\/+$/, '');
}

/**
 * Se mantiene para no romper SettingsPage (por ejemplo para el QR),
 * pero ya NO afecta la base real que usa http.ts / api().
 */
export function setApiBase(url: string) {
  // Si quieres seguir guardando algo para el QR, lo dejamos:
  localStorage.setItem(LS_KEY, url.replace(/\/+$/, ''));
  console.warn('[setApiBase] Ignorado para la API de escritorio. Base real = http://localhost:3000');
}

/* ====== token & user ====== */

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function setUser(u: UserInfo) {
  localStorage.setItem(USER_KEY, JSON.stringify(u));
}

export function getUser(): UserInfo | null {
  const s = localStorage.getItem(USER_KEY);
  return s ? (JSON.parse(s) as UserInfo) : null;
}

/** Headers de auth que usa http.ts */
export function authHeaders(): HeadersInit {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}
