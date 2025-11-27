// src/lib/auth.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { http } from './api';

export type Role = 'ADMIN' | 'OPERADOR';

export type UserInfo = {
  id: string;
  username: string;
  role: Role;
};

// aquí no confiamos aún en la forma exacta de la respuesta
type RawLoginResponse = {
  token?: string;
  access_token?: string;
  user?: UserInfo;
  [key: string]: any;
};

const LS_KEY_TOKEN = 'inv.auth.token';
const LS_KEY_USER = 'inv.auth.user';

export async function doLogin(
  username: string,
  password: string
): Promise<void> {
  const res = await http<RawLoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });

  // soporta token o access_token
  const token = res.token ?? res.access_token;

  if (!token) {
    console.warn('[auth] Respuesta de login sin token:', res);
    throw new Error(
      'Respuesta de login inválida (no se recibió token). Revisa el backend.'
    );
  }

  const user: UserInfo | undefined = res.user;

  // 🚫 NUNCA guardar undefined
  await AsyncStorage.setItem(LS_KEY_TOKEN, token);
  if (user) {
    await AsyncStorage.setItem(LS_KEY_USER, JSON.stringify(user));
  } else {
    // por si aún no tienes user en la respuesta
    await AsyncStorage.removeItem(LS_KEY_USER);
  }
}

export async function doLogout(): Promise<void> {
  await AsyncStorage.multiRemove([LS_KEY_TOKEN, LS_KEY_USER]);
}

export async function getCurrentUser(): Promise<UserInfo | null> {
  const raw = await AsyncStorage.getItem(LS_KEY_USER);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserInfo;
  } catch {
    return null;
  }
}

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(LS_KEY_TOKEN);
}
