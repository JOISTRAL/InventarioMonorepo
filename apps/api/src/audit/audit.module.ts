import { Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuditController } from './audits.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [AuditService],
  controllers: [AuditController],
  exports: [AuditService],
})
export class AuditModule {}
