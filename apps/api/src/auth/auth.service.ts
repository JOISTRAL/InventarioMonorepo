import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import * as bcrypt from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
  constructor(private users: UsersService, private jwt: JwtService) {}

  async validateUser(username: string, password: string) {
    const user = await this.users.findByUsername(username);
    // Ajusta a tu UsersService: que retorne passwordHash e isActive
    if (!user || !user.isActive) throw new UnauthorizedException('Credenciales inválidas');

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Credenciales inválidas');

    // Opcional: omitir passwordHash al retornar
    const { passwordHash, ...safeUser } = user;
    return safeUser as typeof user;
  }

  async signToken(user: { id: string; username: string; role: 'ADMIN' | 'OPERADOR' }) {
    return this.jwt.signAsync(
      { sub: user.id, username: user.username, role: user.role },
      { expiresIn: (process.env.JWT_EXPIRES || '7d') as any },
    );
  }
}
