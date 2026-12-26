import { CentroResumenDto } from '@core/auth/dto/response/centro-resumen.dto';
import { EstadoInvitacion } from '@domain/personal/estado-invitacion.enum';
import { Roles } from '@domain/roles/roles.enum';
import { ApiProperty } from '@nestjs/swagger';

export class InvitacionItemDto {
  @ApiProperty({
    format: 'uuid',
    example: '77777777-aaaa-4777-8777-777777777777',
  })
  id!: string;

  @ApiProperty({ example: 'Mtra. Laura Méndez Ruiz' })
  nombre_completo!: string;

  @ApiProperty({
    format: 'email',
    example: 'laura.mendez@academicos.udg.mx',
  })
  correo!: string;

  @ApiProperty({
    enum: [Roles.JEFA, Roles.CONTRALOR, Roles.AUDITOR],
    enumName: 'RolInvitable',
    example: Roles.CONTRALOR,
  })
  rol!: Roles;

  @ApiProperty({
    type: () => CentroResumenDto,
    nullable: true,
  })
  centro!: CentroResumenDto | null;

  @ApiProperty({
    enum: EstadoInvitacion,
    enumName: 'EstadoInvitacion',
    example: EstadoInvitacion.PENDIENTE,
  })
  estado!: EstadoInvitacion;

  @ApiProperty({
    format: 'date-time',
    example: '2026-12-23T18:00:00.000Z',
  })
  fecha_creacion!: string;

  @ApiProperty({
    format: 'date-time',
    example: '2026-12-26T18:00:00.000Z',
  })
  expira_en!: string;
}
