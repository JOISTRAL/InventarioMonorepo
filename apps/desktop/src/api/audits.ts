import { api, q } from './http';

export type AuditRow = {
  id: string;
  action: string;
  entity: string;
  entityId?: string | null;
  diff?: any;
  user?: { username: string } | null;
  createdAt: string;
};

export async function listAudits(params?: { take?: number; cursor?: string; entity?: string }) {
  const res = await api<AuditRow[]>(`/audits${q(params)}`);
  return Array.isArray(res) ? res : (res as any)?.items ?? [];
}
