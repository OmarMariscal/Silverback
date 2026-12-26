import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class HttpErrorDto {
  @ApiProperty({ description: 'Código de estado HTTP', example: 401 })
  statusCode!: number;

  @ApiProperty({
    description: 'Mensaje descriptivo del error',
    example: 'Credenciales inválidas',
    type: 'string',
  })
  message!: string;

  @ApiPropertyOptional({
    description: 'Tipo de error HTTP',
    example: 'Unauthorized',
    type: String,
    nullable: true,
  })
  error?: string | null;

  @ApiPropertyOptional({
    description: 'Código semántico de violación de regla de negocio',
    example: 'CONFIRMACION_SALVEDADES_REQUERIDA',
    type: String,
  })
  violationCode?: string;

  @ApiPropertyOptional({
    description: 'Metadatos estructurados adicionales del error',
    type: Object,
    nullable: true,
    additionalProperties: true,
  })
  detalles?: Record<string, unknown> | null;
}
