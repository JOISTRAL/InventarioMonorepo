// apps/api/src/common/request-context.interceptor.ts
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { RequestContext } from './request-context';

function getIp(req: any) {
  return (
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.ip || req.socket?.remoteAddress || null
  );
}

@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<any> {
    const req = ctx.switchToHttp().getRequest();
    return RequestContext.run(() => {
      const u = req?.user ?? {};
      RequestContext.set({
        userId:  u.id ?? u.sub ?? null,      // <-- clave
        method:  req?.method ?? null,
        ip:      getIp(req),
        device:  req?.headers?.['user-agent'] ?? null,
        // opcional: guardar el username legible en el contexto
        // @ts-ignore
        userName: u.username ?? null,
      });
      return next.handle();
    });
  }
}
