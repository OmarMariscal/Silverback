import { ApiProperty } from '@nestjs/swagger';
import { EstadosActividades } from '@domain/actividad/estados-actividades.enum';
import { EstadosDictamen } from '@domain/actividad/estados-dictamen.enum';
import { TipoSubActividad } from '@domain/actividad/tipos-de-actividades.enum';
import {
  DictaminadorResumenDto,
  ObservacionSupervisionDto,
  ResumenObservacionesDto,
} from './vista-supervision.response.dto';

export class DictamenDevolucionResponseDto {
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
    example: EstadosActividades.DEVUELTA,
  })
  estado_nuevo!: EstadosActividades;

  @ApiProperty({
    enum: EstadosDictamen,
    example: EstadosDictamen.DEVUELTA_CON_OBSERVACIONES,
  })
  estado_dictamen!: EstadosDictamen;

  @ApiProperty({
    type: String,
    nullable: true,
    example:
      'Favor de corregir el sello faltante y atender la nueva observación #4.',
  })
  comentario_dictamen!: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-10-15T18:30:00.000Z',
  })
  fecha_dictamen!: string;

  @ApiProperty({ type: DictaminadorResumenDto })
  dictaminado_por!: DictaminadorResumenDto;

  @ApiProperty({ type: ResumenObservacionesDto })
  resumen_observaciones!: ResumenObservacionesDto;

  @ApiProperty({ type: [ObservacionSupervisionDto] })
  observaciones!: ObservacionSupervisionDto[];

  @ApiProperty({
    type: String,
    example:
      'La subactividad ha sido devuelta al Contralor con 2 observaciones abiertas.',
  })
  mensaje!: string;
}
