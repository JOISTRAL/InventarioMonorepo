import { Body, Controller, Get, Param, Post, Query, Req, UseGuards, UsePipes, ValidationPipe } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { MovementsService } from './movements.service';
import { CreateMovementDto } from './dto/create-movement.dto';

@UseGuards(AuthGuard('jwt'), RolesGuard)
@UsePipes(new ValidationPipe({ whitelist: true, transform: true })) // <- importante
@Controller('movements')
export class MovementsController {
  constructor(private readonly service: MovementsService) {}

  @Roles('ADMIN','OPERADOR')   // <- permite a ambos registrar
  @Post()
  create(@Body() dto: CreateMovementDto, @Req() req: any) {
    const userId = req?.user?.sub ?? null;
    return this.service.create(dto, userId);
  }

  // acepta 'limit' (tu UI ya lo usa) y deja 50 por defecto
  @Roles('ADMIN','OPERADOR')
  @Get()
  recent(@Query('limit') limit?: string) {
    const n = limit ? Math.min(Math.max(parseInt(limit, 10), 1), 200) : 50;
    return this.service.findRecent(n);
  }

  @Roles('ADMIN','OPERADOR')
  @Get('by-item/:itemId')
  byItem(@Param('itemId') itemId: string) {
    return this.service.findByItem(itemId);
  }
  
  @Roles('ADMIN','OPERADOR')
  @Get('activity/:itemId')
  activity(@Param('itemId') itemId: string, @Query('limit') limit?: string) {
    const n = limit ? Math.min(Math.max(parseInt(limit, 10), 1), 200) : 100;
    return this.service.itemActivity(itemId, n);
  }
}
