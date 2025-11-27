import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMovementDto } from './dto/create-movement.dto';
import { AuditService } from '../audit/audit.service';
import { MoveType } from '@prisma/client';

@Injectable()
export class MovementsService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async itemActivity(itemId: string, limit = 100) {
    // 1) Trae el ítem para conocer su barcode (por si tus AuditLogs usan barcode como entityId)
    const item = await this.prisma.item.findUnique({
      where: { id: itemId },
      select: { id: true, name: true, barcode: true },
    });
    if (!item) throw new NotFoundException('Item no encontrado');

    // 2) Movimientos del ítem
    const movs = await this.prisma.movement.findMany({
      where: { itemId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true, type: true, qty: true, note: true, createdAt: true,
        user: { select: { username: true } },
      },
    });

    // 3) Auditoría de cambios del ítem
    //    Considera que entityId pudo ser item.id o item.barcode (según tu resolveEntityId actual)
    const logs = await this.prisma.auditLog.findMany({
      where: {
        entity: 'Item',
        entityId: { in: [item.id, item.barcode] },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true, action: true, entityId: true, diff: true, createdAt: true,
        user: { select: { username: true } },
      },
    });

    // 4) Normaliza a un mismo tipo
    type ActivityEvent = {
      kind: 'MOVE' | 'ITEM_UPDATE';
      id: string;
      at: Date;
      who?: string | null;
      title: string;
      details?: string;
      meta?: any;
    };

    const moveEvents: ActivityEvent[] = movs.map(m => ({
      kind: 'MOVE',
      id: m.id,
      at: m.createdAt,
      who: m.user?.username ?? null,
      title: `Movimiento: ${m.type} ${m.qty}`,
      details: m.note || undefined,
      meta: { type: m.type, qty: m.qty },
    }));

    // Para logs de Item, usamos los "changes" del diff si existen
    const auditEvents: ActivityEvent[] = logs.map(l => {
      // diff tiene forma { method, actor?, target?, changes?, before?, after? }
      const changes = (l.diff as any)?.changes as Record<string, { from:any; to:any }> | undefined;
      const keys = changes ? Object.keys(changes) : [];
      // Arma un resumen legible (prioriza campos útiles)
      const interestingOrder = ['locationId', 'name', 'barcode', 'hasStock', 'quantity', 'inUse'];
      const sorted = keys.sort((a,b)=> interestingOrder.indexOf(a) - interestingOrder.indexOf(b));

      const lines = sorted.slice(0,5).map(k => {
        const c = changes![k];
        return `• ${k}: ${JSON.stringify(c.from)} → ${JSON.stringify(c.to)}`;
      });

      return {
        kind: 'ITEM_UPDATE',
        id: l.id,
        at: l.createdAt,
        who: l.user?.username ?? null,
        title: 'Actualización de ítem',
        details: lines.length ? lines.join('\n') : undefined,
        meta: { action: l.action, changes },
      };
    });

    // 5) Merge + sort + limitar
    const merged = [...moveEvents, ...auditEvents]
      .sort((a,b)=> b.at.getTime() - a.at.getTime())
      .slice(0, limit);

    return {
      item: { id: item.id, name: item.name, barcode: item.barcode },
      total: merged.length,
      events: merged,
    };
  }

  async create(dto: CreateMovementDto, userId?: string) {
    const qty = Number(dto.qty);
    if (!Number.isFinite(qty)) {
      throw new BadRequestException('Cantidad inválida');
    }

    // Ejecuta la transacción sin hooks de auditoría y con timeout extendido
    const { movement, auditDiff } = await this.prisma.runWithoutAudit(async (p) => {
      return p.$transaction(async (tx) => {
        // Selección mínima para evitar payloads grandes
        const item = await tx.item.findUnique({
          where: { id: dto.itemId },
          select: { id: true, name: true, barcode: true, hasStock: true, quantity: true },
        });
        if (!item) throw new NotFoundException('Item no encontrado');
        if (!item.hasStock) throw new BadRequestException('Este item no usa movimientos');

        if (dto.type !== MoveType.ADJUST && qty < 1) {
          throw new BadRequestException('Cantidad inválida');
        }

        const current = item.quantity ?? 0;
        let newQty = current;

        if (dto.type === MoveType.IN) {
          newQty = current + qty;
        } else if (dto.type === MoveType.OUT) {
          if (qty > current) throw new BadRequestException('Stock insuficiente');
          newQty = current - qty;
        } else if (dto.type === MoveType.ADJUST) {
          if (qty < 0) throw new BadRequestException('Ajuste no puede ser negativo');
          newQty = qty;
        }

        // Crear movimiento con select mínimo (sin include)
        const movement = await tx.movement.create({
          data: {
            itemId: item.id,
            itemName: item.name,
            itemBarcode: item.barcode,
            type: dto.type,
            qty,
            note: dto.note ?? null,
            userId: userId ?? null,
          },
          select: { id: true, type: true, qty: true, note: true, itemId: true },
        });

        // Actualizar existencias
        await tx.item.update({
          where: { id: item.id },
          data: { quantity: newQty },
        });

        // Devuelve lo necesario para auditar fuera del tx
        return {
          movement,
          auditDiff: {
            item: { id: item.id, barcode: item.barcode, name: item.name },
            qty,
            type: dto.type,
            note: dto.note ?? null,
            prevQty: current,
            newQty,
          },
        };
      }, { timeout: 15000 });
    });

    // Auditoría fuera de la transacción (no bloquea/ensancha el tx)
    try {
      await this.audit.log({
        action:
          dto.type === MoveType.IN ? 'MOVE_IN' :
          dto.type === MoveType.OUT ? 'MOVE_OUT' : 'MOVE_ADJUST',
        entity: 'Movement',
        entityId: movement.id,          // usa el id del movimiento
        userId: userId ?? undefined,
        diff: auditDiff,
        device: 'api',
      });
    } catch {
      // No romper el flujo si falla el log
    }

    return movement;
  }

  findRecent(limit: number) {
    return this.prisma.movement.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        item: { select: { name: true, barcode: true } },
        user: { select: { username: true } },
      },
    });
  }

  findByItem(itemId: string) {
    return this.prisma.movement.findMany({
      where: { itemId },
      orderBy: { createdAt: 'desc' },
      include: {
        item: { select: { name: true, barcode: true } },
        user: { select: { username: true } },
      },
    });
  }
}
