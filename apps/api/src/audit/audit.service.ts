import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

type AuditEntry = {
  action: string;           // p.ej. 'User_REGISTER', 'User_ACTIVATE', ...
  entity: string;           // 'User' | 'Item' | ...
  entityId?: string | null; // id del registro afectado
  diff?: any;               // { before?, after?, changes? }
  userId?: string | null;   // quién hizo la acción
  ip?: string | null;
  device?: string | null;
};

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  // <<== FALTABA ESTE MÉTODO
  async log(entry: AuditEntry) {
    const { action, entity, entityId, diff, userId, ip, device } = entry;
    return this.prisma.auditLog.create({
      data: {
        action,
        entity,
        entityId: entityId ?? null,
        diff: diff ?? undefined, // Json es opcional
        userId: userId ?? null,  // por si no hay sesión
        ip: ip ?? null,
        device: device ?? null,
      },
    });
  }

  async findRecent(params: { take?: number; cursor?: string; entity?: string }) {
    const take = Math.max(1, Math.min(params.take ?? 100, 200));
    const where = params.entity ? { entity: params.entity } : {};

    const rows = await this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: take + 1,
      ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
      include: { user: { select: { username: true } } },
    });

    let nextCursor: string | null = null;
    if (rows.length > take) {
      const next = rows.pop();
      nextCursor = next?.id ?? null;
    }
    return { items: rows, nextCursor };
  }
}
