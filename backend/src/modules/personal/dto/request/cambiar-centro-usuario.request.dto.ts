import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class CambiarCentroUsuarioRequestDto {
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'UUID del centro destino o null para dejar sin centro asignado.',
    example: '33333333-3333-4333-8333-333333333333',
  })
  @ValidateIf((_obj: unknown, value: unknown) => value !== null)
  @IsUUID()
  centro_id!: string | null;

  @ApiPropertyOptional({
    type: String,
    maxLength: 500,
    nullable: true,
    example: 'Rotación bienal programada.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  motivo?: string | null;
}
