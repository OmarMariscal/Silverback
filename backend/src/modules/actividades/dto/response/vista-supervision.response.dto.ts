import { ApiProperty } from '@nestjs/swagger';
import { EstadosActividades } from '@domain/actividad/estados-actividades.enum';
import { EstadosDictamen } from '@domain/actividad/estados-dictamen.enum';
import { EstadosSolvencia } from '@domain/actividad/estados-solvencia.enum';
import { TipoSubActividad } from '@domain/actividad/tipos-de-actividades.enum';
import { EstadosSemaforo } from '@domain/semaforo/estados-semaforo-enum';

export class DictaminadorResumenDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'Mtra. Elena Vázquez Morales' })
  nombre_completo!: string;
}

export class PeriodoEjecucionSupervisionDto {
  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-01-15T00:00:00.000Z',
  })
  inicio!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-02-15T00:00:00.000Z',
  })
  fin!: string;
}

export class ResumenObservacionesDto {
  @ApiProperty({ type: Number, minimum: 0, example: 3 })
  total!: number;

  @ApiProperty({ type: Number, minimum: 0, example: 1 })
  solventadas!: number;

  @ApiProperty({ type: Number, minimum: 0, example: 1 })
  parcialmente_solventadas!: number;

  @ApiProperty({ type: Number, minimum: 0, example: 1 })
  no_solventadas!: number;
}

export class EvidenciaSupervisionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({
    type: String,
    example: 'firmas_computacionales_corregido.pdf',
  })
  nombre_original!: string;

  @ApiProperty({ type: Number, example: 2516582 })
  peso_bytes!: number;

  @ApiProperty({ type: Number, example: 2.4 })
  peso_mb!: number;

  @ApiProperty({ type: String, example: '2.4 MB' })
  peso_formateado!: string;

  @ApiProperty({ type: String, example: 'application/pdf' })
  tipo_mime!: string;

  @ApiProperty({
    type: Boolean,
    description:
      'True si el navegador puede renderizar el archivo inline (ej. application/pdf).',
    example: true,
  })
  permite_previsualizacion!: boolean;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-10-14T16:12:00.000Z',
  })
  fecha_subida!: string;
}

export class ObservacionSupervisionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: Number, minimum: 1, example: 2 })
  numero_secuencia!: number;

  @ApiProperty({
    type: String,
    description:
      'Etiqueta formateada según tipo (Observación #2 o Recomendación #2).',
    example: 'Observación #2',
  })
  correlativo!: string;

  @ApiProperty({ type: String })
  descripcion!: string;

  @ApiProperty({
    enum: EstadosSolvencia,
    enumName: 'EstadoSolvenciaEvaluacion',
    example: EstadosSolvencia.NO_SOLVENTADA,
  })
  estado_solvencia!: EstadosSolvencia;

  @ApiProperty({ type: Number, minimum: 1, example: 1 })
  version_origen!: number;

  @ApiProperty({ type: Number, minimum: 1, nullable: true, example: null })
  version_solventada!: number | null;

  @ApiProperty({
    type: Boolean,
    description:
      'True si proviene de una versión dictaminada anterior (no eliminable).',
    example: true,
  })
  es_arrastrada!: boolean;
}

export class HistorialVersionSupervisionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: Number, minimum: 1, example: 3 })
  version!: number;

  @ApiProperty({
    enum: EstadosActividades,
    example: EstadosActividades.DEVUELTA,
  })
  estado_operativo!: EstadosActividades;

  @ApiProperty({
    enum: EstadosDictamen,
    example: EstadosDictamen.DEVUELTA_CON_OBSERVACIONES,
  })
  estado_dictamen!: EstadosDictamen;

  @ApiProperty({ type: String, example: 'Devuelto con Observaciones (V2)' })
  etiqueta!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-10-12T22:30:00.000Z',
  })
  fecha!: string;

  @ApiProperty({ type: Boolean, example: false })
  es_version_actual!: boolean;

  @ApiProperty({ type: Boolean, example: true })
  tiene_observaciones!: boolean;

  @ApiProperty({ type: Boolean, example: true })
  tiene_archivos_subidos!: boolean;

  @ApiProperty({ type: Boolean, example: false })
  autorizada_con_pendientes!: boolean;
}

export class MetaCabeceraSupervisionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  actividad_id!: string;

  @ApiProperty({ type: String, example: '05' })
  actividad_folio!: string;

  @ApiProperty({
    type: String,
    example: 'Control de Asistencias del Personal Académico',
  })
  actividad_titulo!: string;

  @ApiProperty({ type: String, example: '05.1' })
  folio!: string;

  @ApiProperty({
    type: String,
    example:
      'Verificación de reportes de asistencia en formato físico y digital',
  })
  titulo!: string;

  @ApiProperty({
    enum: TipoSubActividad,
    example: TipoSubActividad.AUDITORIA,
  })
  tipo!: TipoSubActividad;

  @ApiProperty({ type: String, example: 'CUCEI' })
  centro_clave!: string;

  @ApiProperty({ type: Number, minimum: 0, example: 3 })
  version_actual!: number;

  @ApiProperty({
    enum: EstadosActividades,
    example: EstadosActividades.EN_REVISION,
  })
  estado_actual!: EstadosActividades;

  @ApiProperty({
    enum: EstadosSemaforo,
    example: EstadosSemaforo.PRECAUCION,
  })
  semaforo!: EstadosSemaforo;

  @ApiProperty({ type: String, example: 'Próximo a Vencer' })
  etiqueta_semaforo!: string;

  @ApiProperty({
    type: Boolean,
    description:
      'True solo si estado_actual === EN_REVISION y POA === AUTORIZADO.',
    example: true,
  })
  permite_dictamen!: boolean;

  @ApiProperty({ type: Boolean, example: false })
  es_rezago!: boolean;
}

export class InformacionPlantelSupervisionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  centro_id!: string;

  @ApiProperty({ type: String, example: 'CUCEI' })
  centro_clave!: string;

  @ApiProperty({
    type: String,
    example: 'Centro Universitario de Ciencias Exactas e Ingenierías',
  })
  centro_nombre!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Lic. Carlos Mendoza Ruiz' })
  contralor_nombre!: string | null;

  @ApiProperty({ type: PeriodoEjecucionSupervisionDto })
  periodo_ejecucion!: PeriodoEjecucionSupervisionDto;

  @ApiProperty({ type: Number, minimum: 1, example: 5 })
  duracion_estimada_semanas!: number;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-31T23:59:59.000Z',
  })
  cierre_global_poa!: string;
}

export class EntregaSupervisionActualDto {
  @ApiProperty({ type: String, format: 'uuid' })
  entrega_id!: string;

  @ApiProperty({ type: Number, minimum: 1, example: 3 })
  version!: number;

  @ApiProperty({
    enum: EstadosDictamen,
    example: EstadosDictamen.EN_REVISION,
  })
  estado_dictamen!: EstadosDictamen;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-10-14T16:15:00.000Z',
  })
  fecha_envio!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: null,
  })
  fecha_dictamen!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Se adjuntan las firmas solicitadas.',
  })
  comentarios_entrega!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: null,
  })
  comentario_dictamen!: string | null;

  @ApiProperty({ type: Boolean, example: false })
  autorizada_con_pendientes!: boolean;

  @ApiProperty({
    type: DictaminadorResumenDto,
    nullable: true,
    example: null,
  })
  dictaminado_por!: DictaminadorResumenDto | null;

  @ApiProperty({
    type: DictaminadorResumenDto,
    nullable: true,
    example: null,
  })
  enviado_por!: DictaminadorResumenDto | null;

  @ApiProperty({ type: [EvidenciaSupervisionDto] })
  evidencias!: EvidenciaSupervisionDto[];
}

export class VistaSupervisionResponseDto {
  @ApiProperty({ type: MetaCabeceraSupervisionDto })
  meta_cabecera!: MetaCabeceraSupervisionDto;

  @ApiProperty({ type: InformacionPlantelSupervisionDto })
  informacion_plantel!: InformacionPlantelSupervisionDto;

  @ApiProperty({
    type: EntregaSupervisionActualDto,
    nullable: true,
    description:
      'Null cuando la subactividad nunca ha recibido una entrega del Contralor.',
  })
  entrega_actual!: EntregaSupervisionActualDto | null;

  @ApiProperty({
    type: [ObservacionSupervisionDto],
    description:
      'Listado acumulativo completo ordenado por numero_secuencia (incluye solventadas previas para soporte de reapertura).',
  })
  observaciones_para_evaluar!: ObservacionSupervisionDto[];

  @ApiProperty({
    type: Number,
    minimum: 1,
    description:
      'Número correlativo que corresponde a la próxima nueva observación/recomendación.',
    example: 4,
  })
  siguiente_numero_secuencia!: number;

  @ApiProperty({ type: ResumenObservacionesDto })
  resumen_observaciones!: ResumenObservacionesDto;

  @ApiProperty({ type: [HistorialVersionSupervisionDto] })
  historial_versiones!: HistorialVersionSupervisionDto[];
}
