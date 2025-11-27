import { Controller, Get, Query } from '@nestjs/common';
import { AuditService } from './audit.service';

@Controller('audits')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  async list(@Query('take') take?: string, @Query('cursor') cursor?: string, @Query('entity') entity?: string) {
    const n = take ? Math.min(Math.max(parseInt(take, 10), 1), 200) : 100;
    return this.audit.findRecent({ take: n, cursor, entity });
  }
}
