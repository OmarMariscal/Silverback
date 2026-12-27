import { Roles } from '@domain/roles/roles.enum';
import { ApiProperty } from '@nestjs/swagger';

export class UsuarioSinCentroDto {
  @ApiProperty({
    format: 'uuid',
    example: '55555555-5555-4555-8555-555555555555',
  })
  usuario_id!: string;

  @ApiProperty({ example: 'Mtro. Sergio Delgado Navarro' })
  nombre_completo!: string;

  @ApiProperty({
    format: 'email',
    example: 'sergio.delgado@academicos.udg.mx',
  })
  correo!: string;

  @ApiProperty({
    enum: [Roles.CONTRALOR, Roles.AUDITOR],
    example: Roles.CONTRALOR,
  })
  rol!: Roles;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'CUCEA',
  })
  ultimo_centro_clave!: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: '2026-12-18T18:00:00.000Z',
  })
  fecha_salida!: string | null;
}
