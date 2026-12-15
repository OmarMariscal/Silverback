import { ApiProperty } from '@nestjs/swagger';
import { EstadosActividades } from '@domain/actividad/estados-actividades.enum';
import { EstadosDictamen } from '@domain/actividad/estados-dictamen.enum';
import { TipoSubActividad } from '@domain/actividad/tipos-de-actividades.enum';
import {
  DictaminadorResumenDto,
  ObservacionSupervisionDto,
  ResumenObservacionesDto,
} from './vista-supervision.response.dto';

export class DictamenAutorizacionResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  sub_actividad_id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  entrega_id!: string;

  @ApiProperty({ type: Number, minimum: 1, example: 3 })
  version!: number;

  @ApiProperty({
    enum: TipoSubActividad,
    example: TipoSubActividad.AUDITORIA,
  })
  tipo!: TipoSubActividad;

  @ApiProperty({
    enum: EstadosActividades,
    example: EstadosActividades.EN_REVISION,
  })
  estado_anterior!: EstadosActividades;

  @ApiProperty({
    enum: EstadosActividades,
    example: EstadosActividades.CONCLUIDA,
  })
  estado_nuevo!: EstadosActividades;

  @ApiProperty({
    enum: EstadosDictamen,
    example: EstadosDictamen.APROBADA,
  })
  estado_dictamen!: EstadosDictamen;

  @ApiProperty({ type: Boolean, example: false })
  autorizada_con_pendientes!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    example:
      'Todas las observaciones fueron solventadas conforme a la normativa.',
  })
  comentario_dictamen!: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-10-15T18:40:00.000Z',
  })
  fecha_dictamen!: string;

  @ApiProperty({ type: DictaminadorResumenDto })
  dictaminado_por!: DictaminadorResumenDto;

  @ApiProperty({
    type: Number,
    minimum: 0,
    maximum: 100,
    description: 'Nuevo porcentaje global recalculado de la Actividad padre.',
    example: 100.0,
  })
  porcentaje_global_actividad!: number;

  @ApiProperty({ type: ResumenObservacionesDto })
  resumen_observaciones!: ResumenObservacionesDto;

  @ApiProperty({ type: [ObservacionSupervisionDto] })
  observaciones!: ObservacionSupervisionDto[];

  @ApiProperty({
    type: String,
    example: 'La subactividad ha sido autorizada y concluida exitosamente.',
  })
  mensaje!: string;
}
