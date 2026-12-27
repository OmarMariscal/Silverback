import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  EvaluacionObservacionArrastradaDto,
  NuevaObservacionDictamenDto,
} from './dictaminar-devolucion.request.dto';

export class DictaminarAutorizacionRequestDto {
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'UUID de la entrega activa EN_REVISION (optimistic locking).',
    example: 'e3333333-aaaa-4bbb-8ccc-dddddddddddd',
  })
  @IsUUID('4')
  entrega_id!: string;

  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description:
      'Debe ser true para confirmar explícitamente el cierre cuando existan hallazgos abiertos.',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  forzar_autorizacion_con_pendientes: boolean = false;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 2000,
    description:
      'Opcional en cierre limpio; obligatorio (mínimo 15 caracteres) cuando forzar_autorizacion_con_pendientes es true.',
    example:
      'Todas las observaciones fueron solventadas conforme a la normativa.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comentario_dictamen?: string | null;

  @ApiPropertyOptional({
    type: [EvaluacionObservacionArrastradaDto],
    default: [],
    description:
      'Calificación final de todas las observaciones arrastradas de versiones anteriores.',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EvaluacionObservacionArrastradaDto)
  observaciones_arrastradas: EvaluacionObservacionArrastradaDto[] = [];

  @ApiPropertyOptional({
    type: [NuevaObservacionDictamenDto],
    default: [],
    description:
      'Opcional: hallazgos adicionales registrados durante un cierre con salvedades.',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NuevaObservacionDictamenDto)
  nuevas_observaciones: NuevaObservacionDictamenDto[] = [];
}
