import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { DeletionRequestsService } from './deletion-requests.service';
// import { Roles } from '../auth/roles.decorator';
// import { RoleType } from '../auth/roles.decorator';

@Controller()
export class DeletionRequestsController {
  constructor(private svc: DeletionRequestsService) {}

  // Operador/Admin crean solicitud (si eres Admin podrías borrar directo, pero permitimos ambas)
  @Post('items/:id/delete-request')
  // @Roles('ADMIN', 'OPERADOR')
  request(
    @Param('id') itemId: string,
    @Body() body: { reason?: string; userId?: string },
    @Req() req: any,
  ) {
    // Si tienes JWT, toma el userId real del token:
    const tokenUserId: string | undefined = req?.user?.sub;
    const userId = tokenUserId ?? body?.userId ?? 'anonymous';
    return this.svc.request(itemId, userId, body?.reason);
  }

  // Solo ADMIN: ver todas las pendientes
  @Get('admin/delete-requests')
  // @Roles('ADMIN')
  listPending() {
    return this.svc.listPending();
  }

  // Solo ADMIN: aprobar
  @Post('admin/delete-requests/:id/approve')
  // @Roles('ADMIN')
  approve(@Param('id') id: string, @Body() body: { adminId?: string }, @Req() req: any) {
    const tokenAdminId: string | undefined = req?.user?.sub;
    const adminId = tokenAdminId ?? body?.adminId ?? 'admin';
    return this.svc.approve(id, adminId);
  }

  // Solo ADMIN: rechazar
  @Post('admin/delete-requests/:id/reject')
  // @Roles('ADMIN')
  reject(@Param('id') id: string, @Body() body: { adminId?: string }, @Req() req: any) {
    const tokenAdminId: string | undefined = req?.user?.sub;
    const adminId = tokenAdminId ?? body?.adminId ?? 'admin';
    return this.svc.reject(id, adminId);
  }
}
