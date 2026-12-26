import { Roles } from '@domain/roles/roles.enum';
import { ApiProperty } from '@nestjs/swagger';
import { CentroResumenDto } from './centro-resumen.dto';

export class ValidarInvitacionResponseDto {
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
    format: 'date-time',
    example: '2026-12-26T18:00:00.000Z',
  })
  expira_en!: string;
}
