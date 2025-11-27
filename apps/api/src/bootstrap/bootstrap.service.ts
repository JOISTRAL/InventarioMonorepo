import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class BootstrapService implements OnApplicationBootstrap {
  private readonly log = new Logger(BootstrapService.name);
  private prisma = new PrismaClient();

  async onApplicationBootstrap() {
    const username = process.env.ADMIN_USERNAME ?? 'admin';
    const plain    = process.env.ADMIN_PASSWORD ?? 'admin123';
    const name     = process.env.ADMIN_NAME ?? 'Administrador';
    const passwordHash = await bcrypt.hash(plain, 10);

    await this.prisma.user.upsert({
      where: { username },
      update: {}, // ya existe => no cambia nada
      create: {
        username,
        passwordHash,     // <-- correcto
        role: Role.ADMIN,
        isActive: true,    // <-- correcto
        name,
      },
    });

    this.log.log(`Admin asegurado: ${username}`);
  }
}
