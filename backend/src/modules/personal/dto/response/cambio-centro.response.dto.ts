import { CentroResumenDto } from '@core/auth/dto/response/centro-resumen.dto';
import { Roles } from '@domain/roles/roles.enum';
import { ApiProperty } from '@nestjs/swagger';

export class CambioCentroResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: 'a8f99f0d-c949-4feb-b849-44a5305e2f45',
  })
  usuario_id!: string;

  @ApiProperty({
    enum: [Roles.CONTRALOR, Roles.AUDITOR],
    example: Roles.CONTRALOR,
  })
  rol!: Roles;

  @ApiProperty({
    type: () => CentroResumenDto,
    nullable: true,
  })
  centro_anterior!: CentroResumenDto | null;

  @ApiProperty({
    type: () => CentroResumenDto,
    nullable: true,
  })
  centro_nuevo!: CentroResumenDto | null;

  @ApiProperty({ example: 'Adscripción actualizada correctamente.' })
  mensaje!: string;
}
