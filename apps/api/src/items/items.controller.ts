import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ItemsService } from './items.service';
import { CreateItemDto } from './dto/create-item.dto';
import { UpdateItemDto } from './dto/update-item.dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

type Role = 'ADMIN' | 'OPERADOR';
type CurrentUser = { id: string; role: Role } | null;

function toCurrentUser(req: any): CurrentUser {
  if (!req?.user) return null;
  return {
    id: req.user.sub as string,
    role: req.user.role as Role,
  };
}

@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('items')
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Get('debug/db')
  async debugDb(@Req() req: any) {
    const info = await this.itemsService.dbInfo();
    const count = await this.itemsService.count();
    return {
      envUrl: (process.env.DATABASE_URL ?? '').replace(/:[^@]*@/, ':***@'),
      server: info, // { engine, version, db, schema } o valores similares
      count,
      user: req?.user ?? null,
    };
  }

  // Lectura: cualquiera autenticado
  @Get()
  findAll() {
    return this.itemsService.findAll();
  }

  // Escanear por código de barras (EAN-13)
  @Get('scan')
  scan(@Query('code') code: string) {
    return this.itemsService.findByBarcode(code);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.itemsService.findOne(id);
  }

  // Crear: ADMIN u OPERADOR (barcode se autogenera en el service)
  @Roles('ADMIN', 'OPERADOR')
  @Post()
  create(@Body() dto: CreateItemDto, @Req() req: any) {
    const currentUser = toCurrentUser(req);
    return this.itemsService.createWithAudit(dto, currentUser);
  }

  // Actualizar solo ubicación o inUse (según reglas) y solo si es ADMIN o encargado
  @Roles('ADMIN', 'OPERADOR')
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateItemDto, @Req() req: any) {
    const currentUser = toCurrentUser(req);
    return this.itemsService.updateWithAudit(id, dto, currentUser);
  }

  // Eliminar definitivo: solo ADMIN (operador usa solicitudes)
  @Roles('ADMIN')
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: any) {
    const userId = req?.user?.sub ?? null;
    return this.itemsService.removeWithAudit(id, userId);
  }

  // SOLO ADMIN: cambiar encargado de un item
  @Roles('ADMIN')
  @Patch(':id/encargado')
  setEncargado(
    @Param('id') id: string,
    @Body() body: { encargadoId: string | null },
    @Req() req: any,
  ) {
    const currentUser = toCurrentUser(req);
    return this.itemsService.setEncargado(id, body.encargadoId ?? null, currentUser);
  }
}
