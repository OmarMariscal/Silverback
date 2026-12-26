import { ApiProperty } from '@nestjs/swagger';

export class IntegrantePlantelDto {
  @ApiProperty({
    format: 'uuid',
    example: 'a8f99f0d-c949-4feb-b849-44a5305e2f45',
  })
  usuario_id!: string;

  @ApiProperty({ example: 'Mtro. Braulio Vicente Rodríguez' })
  nombre_completo!: string;

  @ApiProperty({
    format: 'email',
    example: 'braulio.vicente@academicos.udg.mx',
  })
  correo!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: '2026-01-15T16:00:00.000Z',
  })
  fecha_asignacion!: string | null;
}
