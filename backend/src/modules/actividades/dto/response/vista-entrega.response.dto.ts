// [TASK-04] DTO de respuesta para GET /api/v1/sub-actividades/:id/vista-entrega
import { ApiProperty } from '@nestjs/swagger';
import { TipoSubActividad } from '@domain/actividad/tipos-de-actividades.enum';
import { DictaminadorResumenDto } from './vista-supervision.response.dto';

export class MetaCabeceraDto {
  @ApiProperty() actividad_id: string;
  @ApiProperty() actividad_folio: string;
  @ApiProperty() actividad_titulo: string;
  @ApiProperty() folio: string;
  @ApiProperty() titulo: string;
  @ApiProperty({ enum: TipoSubActividad }) tipo: TipoSubActividad;
  @ApiProperty() centro_clave: string;
  @ApiProperty() version_actual: number;
  @ApiProperty() etiqueta_semaforo: string;
  @ApiProperty() permite_entrega: boolean;
  @ApiProperty({ description: 'Indica si se permite carga de evidencias en este estado y año fiscal' }) permite_carga_evidencias: boolean;
}

export class ObservacionActivaDto {
  @ApiProperty() id: string;
  @ApiProperty() numero_secuencia: number;
  @ApiProperty() correlativo: string;
  @ApiProperty() estado: string;
  @ApiProperty() descripcion: string;
  @ApiProperty() version_origen: number;
  @ApiProperty({ type: Number, nullable: true })
  version_solventada: number | null;
}

export class UltimaResolucionResumenDto {
  @ApiProperty() version: number;
  @ApiProperty() estado_dictamen: string;
  @ApiProperty({ type: String, nullable: true })
  comentario_dictamen: string | null;
  @ApiProperty() autorizada_con_pendientes: boolean;
  @ApiProperty({ type: String, nullable: true }) fecha_dictamen: string | null;
  @ApiProperty({ type: () => DictaminadorResumenDto, nullable: true })
  dictaminado_por: DictaminadorResumenDto | null;
}

export class EvidenciaBorradorDto {
  @ApiProperty() id: string;
  @ApiProperty() nombre_archivo: string;
  @ApiProperty() peso_mb: number;
  @ApiProperty() url_descarga: string;
}

export class PeriodoEjecucionDto {
  @ApiProperty() inicio: string;
  @ApiProperty() fin: string;
}

export class DetallesOperacionDto {
  @ApiProperty() estado_actual: string;
  @ApiProperty({ type: PeriodoEjecucionDto }) periodo_ejecucion: PeriodoEjecucionDto;
  @ApiProperty() duracion_estimada_semanas: number;
  @ApiProperty({ type: String, nullable: true })
  cierre_global_poa: string | null;
}

export class BuzonBorradorDto {
  @ApiProperty({ type: [EvidenciaBorradorDto] }) evidencias: EvidenciaBorradorDto[];
  @ApiProperty({ type: String, nullable: true })
  comentarios_entrega: string | null;
}

export class HistorialVersionDto {
  @ApiProperty() id: string;
  @ApiProperty() estado_operativo: string;
  @ApiProperty() etiqueta: string;
  @ApiProperty() fecha: string;
  @ApiProperty() es_version_actual: boolean;
  @ApiProperty() tiene_observaciones: boolean;
  @ApiProperty({ required: false }) tiene_archivos_subidos?: boolean;
}

export class VistaEntregaResponseDto {
  @ApiProperty({ type: MetaCabeceraDto }) meta_cabecera: MetaCabeceraDto;
  @ApiProperty({ type: [ObservacionActivaDto] }) observaciones_activas: ObservacionActivaDto[];
  @ApiProperty({ type: [ObservacionActivaDto] })
  observaciones_solventadas: ObservacionActivaDto[];
  @ApiProperty({ type: () => UltimaResolucionResumenDto, nullable: true })
  ultima_resolucion: UltimaResolucionResumenDto | null;
  @ApiProperty({ type: DetallesOperacionDto }) detalles_operacion: DetallesOperacionDto;
  @ApiProperty({ type: BuzonBorradorDto }) buzon_borrador: BuzonBorradorDto;
  @ApiProperty({ type: [HistorialVersionDto] }) historial_versiones: HistorialVersionDto[];
}
