import { BadRequestException, Injectable } from '@nestjs/common';
import { DeletionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DeletionRequestsService {
  constructor(private prisma: PrismaService) {}

  async request(itemId: string, userId: string, reason?: string) {
    const item = await this.prisma.item.findUnique({ where: { id: itemId } });
    if (!item) throw new BadRequestException('Item no encontrado');

    // evita duplicar solicitudes pendientes del mismo item
    const pending = await this.prisma.deletionRequest.findFirst({
      where: { itemId, status: DeletionStatus.PENDING },
    });
    if (pending) return pending;

    return this.prisma.deletionRequest.create({
      data: { itemId, requestedBy: userId, reason },
    });
  }

  listPending() {
    return this.prisma.deletionRequest.findMany({
      where: { status: DeletionStatus.PENDING },
      include: { item: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  async approve(id: string, adminId: string) {
    const req = await this.prisma.deletionRequest.findUnique({ where: { id } });
    if (!req || req.status !== DeletionStatus.PENDING) {
      throw new BadRequestException('Solicitud inválida');
    }

    // Si por el onDelete:SetNull ya no hay itemId, solo marcamos como aprobada
    if (!req.itemId) {
      return this.prisma.deletionRequest.update({
        where: { id },
        data: {
          status: DeletionStatus.APPROVED,
          decidedBy: adminId,
          decidedAt: new Date(),
        },
      });
    }

    // borrar movimientos relacionados y luego el ítem
    await this.prisma.movement.deleteMany({ where: { itemId: req.itemId } });
    await this.prisma.item.delete({ where: { id: req.itemId } });

    return this.prisma.deletionRequest.update({
      where: { id },
      data: {
        status: DeletionStatus.APPROVED,
        decidedBy: adminId,
        decidedAt: new Date(),
      },
    });
  }

  async reject(id: string, adminId: string) {
    const req = await this.prisma.deletionRequest.findUnique({ where: { id } });
    if (!req || req.status !== DeletionStatus.PENDING) {
      throw new BadRequestException('Solicitud inválida');
    }

    return this.prisma.deletionRequest.update({
      where: { id },
      data: {
        status: DeletionStatus.REJECTED,
        decidedBy: adminId,
        decidedAt: new Date(),
      },
    });
  }
}
