import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class IntercambiarContraloresRequestDto {
  @ApiProperty({
    format: 'uuid',
    example: 'a8f99f0d-c949-4feb-b849-44a5305e2f45',
  })
  @IsUUID()
  contralor_a_usuario_id!: string;

  @ApiProperty({
    format: 'uuid',
    example: '66666666-6666-4666-8666-666666666666',
  })
  @IsUUID()
  contralor_b_usuario_id!: string;

  @ApiPropertyOptional({
    type: String,
    maxLength: 500,
    nullable: true,
    example: 'Intercambio bienal de adscripción.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  motivo?: string | null;
}
