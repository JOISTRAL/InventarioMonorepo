import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ensureDefaultAdmin } from './bootstrap/ensure-admin';
import { ValidationPipe } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Usa el PrismaService del contenedor de Nest
  const prisma = app.get(PrismaService);
  await ensureDefaultAdmin(prisma);
  await prisma.enableShutdownHooks(app);

  app.enableCors({
    origin: (origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) => {
      if (!origin) return cb(null, true); // curl, apps nativas, file://
      const allow = [
        /^https?:\/\/localhost(:\d+)?$/i,
        /^https?:\/\/127\.0\.0\.1(:\d+)?$/i,
        /^tauri:\/\/localhost$/i,
        /^https?:\/\/10\.\d{1,3}\.\d{1,3}\.\d{1,3}(:\d+)?$/i,
        /^https?:\/\/192\.168\.\d{1,3}\.\d{1,3}(:\d+)?$/i,
        /^https?:\/\/172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}(:\d+)?$/i,
      ].some(rx => rx.test(origin));
      cb(null, allow);
    },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );

  const PORT = Number(process.env.PORT) || 3000;
  const HOST = process.env.HOST || '0.0.0.0';

  const db = process.env.DATABASE_URL ?? '';
  console.log('[API] DATABASE_URL:', db.replace(/(.*\/\/[^:]*:)([^@]*)(@.*)/, '$1***$3'));
  console.log(`[API] Listening on http://${HOST}:${PORT}`);

  await app.listen(PORT, HOST);
}
bootstrap();
