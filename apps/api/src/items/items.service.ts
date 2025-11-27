import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MoveType, Prisma, User } from '@prisma/client';
import { CreateItemDto } from './dto/create-item.dto';
import { UpdateItemDto } from './dto/update-item.dto';
import { AuditService } from '../audit/audit.service';
import { makeInternalEAN13 } from '../common/barcode';

type Role = 'ADMIN' | 'OPERADOR';
type CurrentUser = { id: string; role: Role } | null | undefined;

@Injectable()
export class ItemsService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  count() {
    return this.prisma.item.count();
  }

  // Soporta SQLite y Postgres para debug
  async dbInfo() {
    try {
      // Postgres
      const [pg] =
        await this.prisma.$queryRaw<
          Array<{ host: string; port: number; db: string; schema: string; version: string }>
        >(Prisma.sql`
        select inet_server_addr()::text as host,
               inet_server_port()      as port,
               current_database()      as db,
               current_schema()        as schema,
               version()               as version
      `);
      return { engine: 'postgres', ...pg };
    } catch {
      // SQLite
      const [sqlite] =
        await this.prisma.$queryRaw<Array<{ version: string }>>`select sqlite_version() as version`;
      return { engine: 'sqlite', version: sqlite.version, db: 'SQLite file', schema: 'main' };
    }
  }

  // ====== helper permisos por encargado ======
  private assertPuedeOperarItem(
    item: { encargadoId: string | null },
    user: CurrentUser,
  ) {
    if (!user || !user.id || !user.role) {
      throw new ForbiddenException('No autenticado');
    }

    // ADMIN siempre puede
    if (user.role === 'ADMIN') return;

    // Si no hay encargado, bloqueamos a operadores
    if (!item.encargadoId) {
      throw new ForbiddenException('Este ítem no tiene encargado asignado');
    }

    if (item.encargadoId !== user.id) {
      throw new ForbiddenException('No eres el encargado de este ítem');
    }
  }

  findAll() {
    return this.prisma.item.findMany({
      include: {
        location: true,
        // mostramos también el encargado (para que el front sepa quién es)
        encargado: { select: { id: true, username: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const item = await this.prisma.item.findUnique({
      where: { id },
      include: {
        location: true,
        encargado: { select: { id: true, username: true } },
      },
    });
    if (!item) throw new NotFoundException('Item no encontrado');
    return item;
  }

  async findByBarcode(barcode: string) {
    const item = await this.prisma.item.findUnique({
      where: { barcode },
      include: {
        location: true,
        encargado: { select: { id: true, username: true } },
      },
    });
    if (!item) throw new NotFoundException('Código no encontrado');
    return item;
  }

  // ---- Escritura con auditoría ----
  async createWithAudit(dto: CreateItemDto, currentUser?: CurrentUser) {
    // Validar ubicación activa
    const loc = await this.prisma.location.findUnique({ where: { id: dto.locationId } });
    if (!loc || !loc.isActive) throw new BadRequestException('Ubicación inválida');

    // Generar barcode único
    let barcode = '';
    for (let i = 0; i < 6; i++) {
      const candidate = makeInternalEAN13();
      const exists = await this.prisma.item.findUnique({ where: { barcode: candidate } });
      if (!exists) {
        barcode = candidate;
        break;
      }
    }
    if (!barcode) throw new BadRequestException('No se pudo generar barcode único');

    // 👉 ahora todos los ítems son objetos únicos:
    // hasStock=false, quantity=1, inUse=null, status='LIBRE'
    const created = await this.prisma.item.create({
      data: {
        name: dto.name,
        barcode,
        hasStock: false,
        quantity: 1,
        inUse: null,
        status: 'LIBRE',
        locationId: dto.locationId,
        createdById: currentUser?.id ?? undefined,
        // Al crear, el creador se vuelve encargado por defecto
        encargadoId: currentUser?.id ?? undefined,
      },
      include: {
        location: true,
        encargado: { select: { id: true, username: true } },
      },
    });

    await this.audit.log({
      action: 'ITEM_CREATE',
      entity: 'Item',
      entityId: created.barcode,
      userId: currentUser?.id ?? undefined,
      device: 'api',
      diff: {
        name: created.name,
        barcode: created.barcode,
        hasStock: created.hasStock,
        quantity: created.quantity,
        inUse: created.inUse,
        status: created.status,
        locationId: created.locationId,
        encargadoId: created.encargadoId,
      },
    });

    return created;
  }

  async updateWithAudit(id: string, dto: UpdateItemDto, currentUser?: CurrentUser) {
    const before = await this.prisma.item.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Item no encontrado');

    // Solo ADMIN o encargado pueden modificar el item
    this.assertPuedeOperarItem(before, currentUser);

    const data: any = {};

    if (dto.locationId) {
      const loc = await this.prisma.location.findUnique({ where: { id: dto.locationId } });
      if (!loc || !loc.isActive) throw new BadRequestException('Ubicación inválida');
      data.locationId = dto.locationId;
    }

    // 🔁 ahora se cambia STATUS en lugar de inUse/stock
    if (dto.status) {
      const allowed = ['LIBRE', 'EN_USO', 'REPARACION', 'BAJA'];
      if (!allowed.includes(dto.status)) {
        throw new BadRequestException('Estado inválido');
      }
      data.status = dto.status; // string, compatible con enum
    }

    // No permitir cambiar name/barcode/hasStock/quantity/encargado aquí
    const updated = await this.prisma.item.update({
      where: { id },
      data,
      include: {
        location: true,
        encargado: { select: { id: true, username: true } },
      },
    });

    const changed: Record<string, any> = {};
    (['locationId', 'status'] as const).forEach((k) => {
      if ((before as any)[k] !== (updated as any)[k]) {
        changed[k] = { from: (before as any)[k], to: (updated as any)[k] };
      }
    });

    if (Object.keys(changed).length > 0) {
      await this.audit.log({
        action: 'ITEM_UPDATE',
        entity: 'Item',
        entityId: updated.barcode,
        userId: currentUser?.id ?? undefined,
        device: 'api',
        diff: { changes: changed },
      });
    }

    return updated;
  }

  async removeWithAudit(id: string, userId?: string | null) {
    const before = await this.prisma.item.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Item no encontrado');

    // 1) registrar “movimiento” especial de eliminación (opcional)
    await this.prisma.movement.create({
      data: {
        itemId: before.id, // si luego se borra el item, quedará NULL según FK
        itemName: before.name,
        itemBarcode: before.barcode,
        type: MoveType.DELETE_ITEM,
        qty: 0,
        note: `Ítem eliminado: ${before.name} (${before.barcode})`,
        userId: userId ?? undefined,
      },
    });

    // 2) limpiar solicitudes de eliminación vinculadas (si las hay)
    await this.prisma.deletionRequest.deleteMany({ where: { itemId: before.id } });

    // 3) borrar ítem
    await this.prisma.item.delete({ where: { id } });

    // 4) auditoría
    await this.audit.log({
      action: 'ITEM_DELETE',
      entity: 'Item',
      entityId: before.barcode,
      userId: userId ?? undefined,
      device: 'api',
      diff: {
        from: {
          id: before.id,
          barcode: before.barcode,
          name: before.name,
          quantity: before.quantity,
          locationId: before.locationId,
          hasStock: before.hasStock,
          inUse: before.inUse,
          status: (before as any).status, // por si TS aún no ve el campo
          encargadoId: before.encargadoId,
        },
      },
    });

    return { ok: true };
  }

  // ====== SOLO ADMIN: cambiar encargado de un item ======
  async setEncargado(
    id: string,
    encargadoId: string | null,
    currentUser?: CurrentUser,
  ) {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new ForbiddenException('Solo ADMIN puede asignar encargados');
    }

    const before = await this.prisma.item.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Item no encontrado');

    let encargado: User | null = null;

    if (encargadoId) {
      encargado = await this.prisma.user.findUnique({ where: { id: encargadoId } });

      if (!encargado || !encargado.isActive) {
        throw new BadRequestException('Encargado inválido');
      }
    }

    const updated = await this.prisma.item.update({
      where: { id },
      data: { encargadoId },
      include: {
        location: true,
        encargado: { select: { id: true, username: true } },
      },
    });

    await this.audit.log({
      action: 'ITEM_SET_ENCARGADO',
      entity: 'Item',
      entityId: updated.barcode,
      userId: currentUser.id,
      device: 'api',
      diff: {
        encargadoId: {
          from: before.encargadoId,
          to: updated.encargadoId,
        },
      },
    });

    return updated;
  }
}
