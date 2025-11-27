import { PrismaClient } from '@prisma/client';

type AuditInput = {
  prisma: PrismaClient;
  userId?: string | null;
  action: string;         // p.ej. ITEM_CREATE, ITEM_UPDATE, MOVE_CREATE
  entity: string;         // 'Item' | 'Movement' | ...
  entityId?: string | null;
  diff?: any;
  ip?: string | null;
  device?: string | null;
};

export async function logAudit(input: AuditInput) {
  const { prisma, ...data } = input;
  await prisma.auditLog.create({ data });
}
