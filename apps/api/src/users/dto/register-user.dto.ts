import { IsEnum, IsString, MinLength } from 'class-validator';

export class RegisterUserDto {
  @IsString() username!: string;
  @IsString() @MinLength(6) password!: string;
  @IsEnum(['ADMIN','OPERADOR'] as const) role!: 'ADMIN'|'OPERADOR';
}
