import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'super-secreto-cambialo',
    });
  }

  async validate(payload: any) {
    if (!payload?.sub || !payload?.username) throw new UnauthorizedException();
    return { sub: payload.sub, username: payload.username, role: payload.role };
  }
}
