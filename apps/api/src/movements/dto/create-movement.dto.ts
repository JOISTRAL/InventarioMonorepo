import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { MoveType } from '@prisma/client';

export class CreateMovementDto {
  @IsString()                // cuidado: tus IDs son cuid(), no UUID
  itemId!: string;

  @IsEnum(MoveType)          // 'IN' | 'OUT' | 'ADJUST'
  type!: MoveType;

  @Type(() => Number)        // <- convierte "21" => 21
  @IsInt()
  @Min(0)                    // 0 solo será válido para ADJUST
  qty!: number;

  @IsOptional()
  @IsString()
  note?: string;
}
