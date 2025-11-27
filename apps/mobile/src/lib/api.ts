// src/lib/api.ts
import { getApiBase } from './config';

type HttpOptions = {
  method?: string;
  headers?: Record<string, string>;
  body?: any;
};

export async function http<T>(
  path: string,
  options: HttpOptions = {}
): Promise<T> {
  const base = await getApiBase(); // aquí ya tienes algo tipo http://192.168.x.x:3000
  const url = `${base}${path}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      body: options.body,
    });
  } catch (err: any) {
    console.warn('[http] network error', err);
    throw new Error('No se pudo conectar con el servidor.');
  }

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      if ((data as any)?.message) {
        msg = String((data as any).message);
      }
    } catch {
      // ignore parse error
    }
    throw new Error(msg);
  }

  if (res.status === 204) {
    // sin contenido
    return undefined as unknown as T;
  }

  const data = (await res.json()) as T;
  return data;
}

/**
 * Comprueba que el backend responde en /health.
 * Acepta baseOverride para usar la URL escaneada antes de guardarla.
 */
export async function pingHealth(baseOverride?: string): Promise<void> {
  const baseRaw = baseOverride ?? (await getApiBase());
  const base = baseRaw.replace(/\/+$/, '');
  const url = `${base}/health`;

  let res: Response;
  try {
    res = await fetch(url);
  } catch (err: any) {
    console.warn('[pingHealth] network error', err);
    throw new Error(
      'No se pudo conectar con el servidor. Verifica que el móvil y la PC estén en la misma red y que el backend esté encendido.'
    );
  }

  if (!res.ok) {
    throw new Error(`Servidor respondió ${res.status} al hacer /health.`);
  }
}
