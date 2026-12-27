import { Roles } from '@domain/roles/roles.enum';
import { ApiProperty } from '@nestjs/swagger';

export class UsuarioInhabilitadoDto {
  @ApiProperty({
    format: 'uuid',
    example: '44444444-4444-4444-8444-444444444444',
  })
  usuario_id!: string;

  @ApiProperty({ example: 'Lic. Patricia Herrera Ríos' })
  nombre_completo!: string;

  @ApiProperty({
    format: 'email',
    example: 'patricia.herrera@academicos.udg.mx',
  })
  correo!: string;

  @ApiProperty({
    enum: [Roles.CONTRALOR, Roles.AUDITOR],
    example: Roles.CONTRALOR,
  })
  rol!: Roles;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: '2026-11-10T18:00:00.000Z',
  })
  fecha_baja!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Cambio de adscripción fuera de la red de contralorías.',
  })
  motivo_baja!: string | null;
}
