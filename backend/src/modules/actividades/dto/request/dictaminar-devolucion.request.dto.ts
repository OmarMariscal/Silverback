import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { EstadosSolvencia } from '@domain/actividad/estados-solvencia.enum';

export class EvaluacionObservacionArrastradaDto {
  @ApiProperty({
    type: Number,
    minimum: 1,
    description:
      'Correlativo inmutable de la observación/recomendación arrastrada.',
    example: 1,
  })
  @IsInt()
  @Min(1)
  numero_secuencia!: number;

  @ApiProperty({
    type: String,
    minLength: 5,
    maxLength: 2000,
    description:
      'Redacción o comentario de seguimiento vigente para esta versión.',
    example:
      'Se adjuntaron firmas pero sigue faltando el sello del coordinador.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  descripcion!: string;

  @ApiProperty({
    enum: EstadosSolvencia,
    enumName: 'EstadoSolvenciaEvaluacion',
    description: 'Estado de solvencia asignado en el dictamen actual.',
    example: EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
  })
  @IsEnum(EstadosSolvencia)
  estado_solvencia!: EstadosSolvencia;
}

export class NuevaObservacionDictamenDto {
  @ApiProperty({
    type: String,
    minLength: 5,
    maxLength: 2000,
    description:
      'Descripción detallada de la nueva observación o recomendación.',
    example:
      'La hoja 2 de la cédula Excel presenta discrepancia en los nombres de los docentes.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  descripcion!: string;

  @ApiProperty({
    enum: [
      EstadosSolvencia.NO_SOLVENTADA,
      EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
    ],
    default: EstadosSolvencia.NO_SOLVENTADA,
    description:
      'Estado inicial permitido al crear una nueva observación o recomendación.',
    example: EstadosSolvencia.NO_SOLVENTADA,
  })
  @IsEnum(EstadosSolvencia)
  estado_solvencia: EstadosSolvencia = EstadosSolvencia.NO_SOLVENTADA;
}

export class DictaminarDevolucionRequestDto {
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'UUID de la entrega activa EN_REVISION (optimistic locking).',
    example: 'e3333333-aaaa-4bbb-8ccc-dddddddddddd',
  })
  @IsUUID('4')
  entrega_id!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 2000,
    description:
      'Comentario general opcional de la Jefatura dirigido al Contralor.',
    example:
      'Favor de corregir el sello faltante y atender las observaciones señaladas.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comentario_dictamen?: string | null;

  @ApiPropertyOptional({
    type: [EvaluacionObservacionArrastradaDto],
    default: [],
    description:
      'Evaluación completa de todas las observaciones arrastradas (vacío solo si es la primera devolución).',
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
      'Nuevas observaciones/recomendaciones añadidas en esta versión (el backend asigna numero_secuencia consecutivo).',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NuevaObservacionDictamenDto)
  nuevas_observaciones: NuevaObservacionDictamenDto[] = [];
}
