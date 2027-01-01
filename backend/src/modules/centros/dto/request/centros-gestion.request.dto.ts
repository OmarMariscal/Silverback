import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CrearCentroRequestDto {
  @ApiProperty({ minLength: 3, maxLength: 200, example: 'Centro Universitario de los Altos' })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  nombre!: string;

  @ApiProperty({ minLength: 2, maxLength: 30, example: 'CUALTOS' })
  @IsString()
  @MinLength(2)
  @MaxLength(30)
  clave!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  jefa_usuario_id?: string | null;
}

export class ActualizarCentroRequestDto {
  @ApiPropertyOptional({ minLength: 3, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  nombre?: string;

  @ApiPropertyOptional({ minLength: 2, maxLength: 30 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(30)
  clave?: string;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class AsignarJefaCentroRequestDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  jefa_usuario_id!: string | null;
}
