// apps/api/src/users/users.service.ts
import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { RequestContext } from '../common/request-context';

type Role = 'ADMIN' | 'OPERADOR';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  // ===== Helpers solo para reglas (no auditan) =====
  private getCtx() {
    try { return RequestContext.get?.(); } catch { return undefined; }
  }

  // ========== CRUD (sin auditoría manual; la hace Prisma hook) ==========

  async create(
    username: string,
    password: string,
    role: Role = 'OPERADOR',
    isActive = true,
  ) {
    const exists = await this.prisma.user.findUnique({ where: { username } });
    if (exists) throw new ConflictException('Usuario ya existe');

    const passwordHash = await bcrypt.hash(password, 10);

    return this.prisma.user.create({
      data: { username, passwordHash, role, isActive },
      select: { id: true, username: true, role: true, isActive: true, createdAt: true },
    });
  }

  list() {
    return this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, username: true, role: true, isActive: true, createdAt: true },
    });
  }

  async findByUsername(username: string) {
    return this.prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        role: true,
        isActive: true,
        passwordHash: true,
      },
    });
  }

  async findById(id: string) {
    const u = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true, role: true, isActive: true, createdAt: true },
    });
    if (!u) throw new NotFoundException('Usuario no encontrado');
    return u;
  }

  async setActive(id: string, isActive: boolean) {
    const before = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true, role: true, isActive: true, createdAt: true },
    });
    if (!before) throw new NotFoundException('Usuario no encontrado');

    // Reglas:
    if (before.role === 'ADMIN' && isActive === false) {
      throw new BadRequestException('No se puede desactivar un ADMIN');
    }
    const ctx = this.getCtx();
    if (ctx?.userId === id && isActive === false) {
      throw new BadRequestException('No puedes desactivarte a ti mismo');
    }

    return this.prisma.user.update({
      where: { id },
      data: { isActive },
      select: { id: true, username: true, role: true, isActive: true, createdAt: true },
    });
  }

  async remove(id: string) {
    const before = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true, role: true, isActive: true, createdAt: true },
    });
    if (!before) throw new NotFoundException('Usuario no encontrado');

    // Reglas:
    if (before.role === 'ADMIN') {
      throw new BadRequestException('No se puede eliminar un ADMIN');
    }
    const ctx = this.getCtx();
    if (ctx?.userId === id) {
      throw new BadRequestException('No puedes eliminar tu propia cuenta');
    }

    await this.prisma.user.delete({ where: { id } });
    return { ok: true };
  }
}
