import { api } from './http';

export type HealthPing = { ok: boolean; ts: number };
export type LanInfo = {
  port: number;
  baseUrl: string;
  ips: string[];
  nics: { name: string; address: string }[];
  qrPayload: { t: 'inv.config'; api: string; v: number };
};

/** Ping básico al backend */
export const health = () => api<HealthPing>('/health');

/** Info de red LAN expuesta por tu API (/lan) */
export const lanInfo = () => api<LanInfo>('/lan');
