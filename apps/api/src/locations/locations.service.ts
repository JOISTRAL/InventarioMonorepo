import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LocationsService {
  constructor(private prisma: PrismaService) {}

  listActive() {
    return this.prisma.location.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  listAll() {
    return this.prisma.location.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async create(name: string) {
    try {
      return await this.prisma.location.create({ data: { name } });
    } catch (e: any) {
      // P2002 = unique constraint failed
      if (e?.code === 'P2002') {
        throw new BadRequestException('Ya existe una ubicación con ese nombre');
      }
      throw e;
    }
  }

  async update(id: string, data: { name?: string; isActive?: boolean }) {
    if (!data.name && typeof data.isActive !== 'boolean') {
      // nada que actualizar
      return this.prisma.location.findUnique({ where: { id } });
    }
    try {
      return await this.prisma.location.update({ where: { id }, data });
    } catch (e: any) {
      if (e?.code === 'P2002') {
        throw new BadRequestException('Ya existe una ubicación con ese nombre');
      }
      throw e;
    }
  }
}
