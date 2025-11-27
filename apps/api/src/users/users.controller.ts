import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { SetActiveDto } from './dto/set-active.dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  // Solo ADMIN: listar usuarios
  @Roles('ADMIN')
  @Get()
  list() {
    return this.users.list();
  }

  // Solo ADMIN: crear usuario
  @Roles('ADMIN')
  @Post()
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto.username, dto.password, dto.role, dto.isActive ?? true);
  }

  // Solo ADMIN: ver un usuario
  @Roles('ADMIN')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.users.findById(id);
  }

  // Solo ADMIN: activar/desactivar usuario
  @Roles('ADMIN')
  @Patch(':id/active')
  setActive(@Param('id') id: string, @Body() dto: SetActiveDto) {
    return this.users.setActive(id, dto.isActive);
  }

  // Solo ADMIN: eliminar usuario
  @Roles('ADMIN')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.users.remove(id);
  }
}
