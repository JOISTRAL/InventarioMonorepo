import { IsOptional, IsString, IsIn } from 'class-validator';

export class UpdateItemDto {
  @IsOptional()
  @IsString()
  locationId?: string;

  @IsOptional()
  @IsString()
  @IsIn(['LIBRE', 'EN_USO', 'REPARACION', 'BAJA'])
  status?: string;
}
