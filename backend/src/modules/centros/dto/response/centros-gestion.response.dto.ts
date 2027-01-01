import { ApiProperty } from '@nestjs/swagger';

export class CentroUsuarioResumenDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  nombre_completo!: string;

  @ApiProperty({ type: String })
  correo!: string;
}

export class CentroGestionItemDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'CUCEI' })
  clave!: string;

  @ApiProperty({ type: String })
  nombre!: string;

  @ApiProperty({ type: Boolean })
  activo!: boolean;

  @ApiProperty({ type: () => CentroUsuarioResumenDto, nullable: true })
  jefa!: CentroUsuarioResumenDto | null;

  @ApiProperty({ type: () => CentroUsuarioResumenDto, nullable: true })
  contralor_actual!: CentroUsuarioResumenDto | null;

  @ApiProperty({ type: Number, minimum: 0 })
  total_auditores!: number;
}

export class CentrosGestionListResponseDto {
  @ApiProperty({ type: [CentroGestionItemDto] })
  data!: CentroGestionItemDto[];
}
