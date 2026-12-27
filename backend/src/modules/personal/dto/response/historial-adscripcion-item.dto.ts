import { CentroResumenDto } from '@core/auth/dto/response/centro-resumen.dto';
import { Roles } from '@domain/roles/roles.enum';
import { ApiProperty } from '@nestjs/swagger';
import { UsuarioResumenDto } from './usuario-resumen.dto';

export class HistorialAdscripcionItemDto {
  @ApiProperty({
    format: 'uuid',
    example: '88888888-aaaa-4888-8888-888888888888',
  })
  id!: string;

  @ApiProperty({ type: () => CentroResumenDto })
  centro!: CentroResumenDto;

  @ApiProperty({
    enum: [Roles.CONTRALOR, Roles.AUDITOR],
    example: Roles.CONTRALOR,
  })
  rol!: Roles;

  @ApiProperty({
    format: 'date-time',
    example: '2026-01-15T16:00:00.000Z',
  })
  fecha_inicio!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: null,
  })
  fecha_fin!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Asignación inicial migrada',
  })
  motivo!: string | null;

  @ApiProperty({
    type: () => UsuarioResumenDto,
    nullable: true,
  })
  asignado_por!: UsuarioResumenDto | null;
}
