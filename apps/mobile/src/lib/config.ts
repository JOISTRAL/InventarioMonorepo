import AsyncStorage from "@react-native-async-storage/async-storage";

const LS_KEY_API_BASE = 'inv.api.base';

// sin DEFAULT_API_BASE

function normalizeBase(base: string): string {
  return base.trim().replace(/\/+$/, '');
}

export async function getApiBase(): Promise<string> {
  const saved = await AsyncStorage.getItem(LS_KEY_API_BASE);
  if (!saved) {
    throw new Error('No hay servidor configurado. Escanea el QR primero.');
  }
  return normalizeBase(saved);
}

export async function setApiBase(url: string): Promise<void> {
  const norm = normalizeBase(url);
  await AsyncStorage.setItem(LS_KEY_API_BASE, norm);
}

export async function clearApiBase(): Promise<void> {
  await AsyncStorage.removeItem(LS_KEY_API_BASE);
}

export async function hasCustomBase(): Promise<boolean> {
  const saved = await AsyncStorage.getItem(LS_KEY_API_BASE);
  return !!saved;
}
