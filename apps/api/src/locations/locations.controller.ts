import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { LocationsService } from './locations.service';
import { CreateLocationDto } from './dto/create-location.dto';
import { UpdateLocationDto } from './dto/update-location.dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('locations')
export class LocationsController {
  constructor(private svc: LocationsService) {}

  // Para selects en UI: solo ubicaciones activas
  @Get()
  listActive() {
    return this.svc.listActive();
  }

  // Vista administrativa (todas): solo ADMIN
  @Roles('ADMIN')
  @Get('admin')
  listAll() {
    return this.svc.listAll();
  }

  // Crear ubicación: solo ADMIN
  @Roles('ADMIN')
  @Post()
  create(@Body() dto: CreateLocationDto) {
    return this.svc.create(dto.name);
  }

  // Renombrar / activar / desactivar: solo ADMIN
  @Roles('ADMIN')
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateLocationDto) {
    return this.svc.update(id, dto);
  }
}
