import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { APP_INTERCEPTOR } from '@nestjs/core';
import { RequestContextInterceptor } from './common/request-context.interceptor';

import { AppController } from './app.controller';
import { LanController } from './lan.controller';
import { HealthController } from './health.controller';

import { AppService } from './app.service';

import { PrismaModule } from './prisma/prisma.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ItemsModule } from './items/items.module';
import { MovementsModule } from './movements/movements.module';
import { LocationsModule } from './locations/locations.module';
import { DeletionRequestsModule } from './deletion-requests/deletion-requests.module';

import { BootstrapService } from './bootstrap/bootstrap.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['apps/api/.env', '.env'],
    }),
    PrismaModule,
    AuditModule,
    AuthModule,
    UsersModule,
    LocationsModule,
    ItemsModule,
    MovementsModule,
    DeletionRequestsModule,
  ],
  controllers: [
    AppController,
    LanController,
    HealthController,
  ],
  providers: [
    AppService,
    BootstrapService,
    {provide: APP_INTERCEPTOR, 
    useClass: RequestContextInterceptor,}
  ],
})
export class AppModule {}
