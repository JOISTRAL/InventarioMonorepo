import { INestApplication, Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { RequestContext } from '../common/request-context'; // ajusta si tu ruta difiere

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  // ===== interruptor para suprimir auditoría (hooks) =====
  private _suppressAudit = false;

  constructor() {
    super({
      log: process.env.NODE_ENV === 'development'
        ? ['query', 'info', 'warn', 'error']
        : ['warn', 'error'],
    });
  }

  /**
   * Ejecuta un bloque sin disparar los hooks de auditoría.
   * Úsalo alrededor de transacciones sensibles para evitar timeouts.
   */
  async runWithoutAudit<T>(fn: (p: PrismaClient) => Promise<T>): Promise<T> {
    this._suppressAudit = true;
    try {
      return await fn(this);
    } finally {
      this._suppressAudit = false;
    }
  }

  // ----------------- helpers de auditoría -----------------
  private scrub(x: any) {
    if (!x || typeof x !== 'object') return x;
    const c: any = { ...x };
    delete c.password; delete c.passwordHash; delete c.hash; delete c.salt;
    delete c.createdAt; delete c.updatedAt;
    return c;
  }

  private diffObjects(before: any, after: any) {
    const ignore = new Set(['createdAt', 'updatedAt', 'password', 'hash', 'salt', 'passwordHash']);
    const changes: Record<string, { from: any; to: any }> = {};
    const keys = new Set<string>([
      ...Object.keys(before ?? {}),
      ...Object.keys(after ?? {}),
    ]);
    for (const k of keys) {
      if (ignore.has(k)) continue;
      const from = (before ?? {})[k];
      const to   = (after  ?? {})[k];
      if (JSON.stringify(from) !== JSON.stringify(to)) {
        changes[k] = { from, to };
      }
    }
    return Object.keys(changes).length ? changes : undefined;
  }

  private async resolveEntityId(model: string, before: any, after: any, prisma: any) {
    if (model === 'User') {
      return (after?.username ?? before?.username) ?? null;
    }
    if (model === 'Item') {
      // tu modelo no tiene sku; usa barcode (o id como fallback)
      return (after?.barcode ?? before?.barcode ?? after?.id ?? before?.id) ?? null;
    }
    if (model === 'Movement') {
      // Evitar consultas extra. Usa lo que ya viene en el resultado:
      // - Si el servicio incluyó item: true -> after?.item?.barcode
      // - Si guardas itemBarcode en Movement -> after?.itemBarcode
      const itemCode =
        after?.item?.barcode ??
        before?.item?.barcode ??
        after?.itemBarcode ??
        before?.itemBarcode;

      if (itemCode) return itemCode;

      // Como último recurso (sin query): usa itemId o id del movimiento
      return (after?.itemId ?? before?.itemId ?? after?.id ?? before?.id) ?? null;
    }
    // Fallback genérico
    return (after?.code ?? before?.code ?? after?.id ?? before?.id) ?? null;
  }

  private resolveTargetLabel(model: string, before: any, after: any) {
    if (model === 'User') return after?.username ?? before?.username ?? null;
    if (model === 'Item') return after?.name ?? before?.name ?? null;
    if (model === 'Movement') return after?.note ?? before?.note ?? null;
    return null;
  }

  private async getActorName(prisma: any, userId?: string | null) {
    if (!userId) return null;
    try {
      const u = await prisma.user.findUnique({ where: { id: userId }, select: { username: true } });
      return u?.username ?? null;
    } catch { return null; }
  }

  // ----------------- hook de inicialización -----------------
  async onModuleInit() {
    await this.$connect();

    const self = this; // para usar dentro de handlers

    const auditExt = this.$extends({
      query: {
        $allModels: {
          // CREATE
          async create({ model, args, query }) {
            if (model === 'AuditLog') return query(args); // evitar recursión

            // salida temprana si está suprimida la auditoría
            const ctxAny: any = (RequestContext as any)?.get?.() ?? {};
            if (self._suppressAudit || ctxAny?.noAudit === true) {
              return query(args);
            }

            const result = await query(args);

            try {
              const ctx: any = ctxAny;
              const actorName = await self.getActorName(self, ctx.userId);
              const entityId  = await self.resolveEntityId(model, null, result, self);
              const target    = self.resolveTargetLabel(model, null, result);

              await (self as any).auditLog.create({
                data: {
                  userId: ctx.userId ?? null,
                  action: `${model}_CREATE`,
                  entity: model,
                  entityId: entityId ?? null,
                  ip: ctx.ip ?? null,
                  device: ctx.device ?? null,
                  diff: {
                    method: 'create',
                    actor: actorName,
                    target,
                    after: self.scrub(result),
                    // opcional: methodHttp: ctx.method
                  } as any,
                },
              });
            } catch { /* no romper la operación */ }

            return result;
          },

          // UPDATE
          async update({ model, args, query }) {
            if (model === 'AuditLog') return query(args);

            // salida temprana si está suprimida la auditoría
            const ctxAny: any = (RequestContext as any)?.get?.() ?? {};
            if (self._suppressAudit || ctxAny?.noAudit === true) {
              return query(args);
            }

            // "antes" best-effort (si hay where.id)
            let before: any = null;
            try {
              const delegate = (self as any)[model.toLowerCase()];
              const id = (args as any)?.where?.id;
              if (delegate && id) before = await delegate.findUnique({ where: { id } });
            } catch {}

            const result = await query(args);

            try {
              const ctx: any = ctxAny;
              const actorName = await self.getActorName(self, ctx.userId);
              const entityId  = await self.resolveEntityId(model, before, result, self);
              const target    = self.resolveTargetLabel(model, before, result);
              const changes   = self.diffObjects(self.scrub(before), self.scrub(result));

              await (self as any).auditLog.create({
                data: {
                  userId: ctx.userId ?? null,
                  action: `${model}_UPDATE`,
                  entity: model,
                  entityId: entityId ?? null,
                  ip: ctx.ip ?? null,
                  device: ctx.device ?? null,
                  diff: {
                    method: 'update',
                    actor: actorName,
                    target,
                    changes,
                    before: self.scrub(before),
                    after:  self.scrub(result),
                    // opcional: methodHttp: ctx.method
                  } as any,
                },
              });
            } catch {}

            return result;
          },

          // DELETE
          async delete({ model, args, query }) {
            if (model === 'AuditLog') return query(args);

            // salida temprana si está suprimida la auditoría
            const ctxAny: any = (RequestContext as any)?.get?.() ?? {};
            if (self._suppressAudit || ctxAny?.noAudit === true) {
              return query(args);
            }

            // captura "antes"
            let before: any = null;
            try {
              const delegate = (self as any)[model.toLowerCase()];
              const id = (args as any)?.where?.id;
              if (delegate && id) before = await delegate.findUnique({ where: { id } });
            } catch {}

            const result = await query(args);

            try {
              const ctx: any = ctxAny;
              const actorName = await self.getActorName(self, ctx.userId);
              const entityId  = await self.resolveEntityId(model, before, null, self);
              const target    = self.resolveTargetLabel(model, before, null);

              await (self as any).auditLog.create({
                data: {
                  userId: ctx.userId ?? null,
                  action: `${model}_DELETE`,
                  entity: model,
                  entityId: entityId ?? null,
                  ip: ctx.ip ?? null,
                  device: ctx.device ?? null,
                  diff: {
                    method: 'delete',
                    actor: actorName,
                    target,
                    before: self.scrub(before),
                    // opcional: methodHttp: ctx.method
                  } as any,
                },
              });
            } catch {}

            return result;
          },
        },
      },
    });

    // importante: “inyectar” el extendido a this
    Object.assign(this, auditExt);
  }

  async enableShutdownHooks(app: INestApplication) {
    process.on('beforeExit', async () => {
      await app.close();
    });
  }
}
