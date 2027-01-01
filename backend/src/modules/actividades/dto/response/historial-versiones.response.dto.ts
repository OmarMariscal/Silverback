// [TASK-06] DTO de respuesta para GET /api/v1/sub-actividades/:id/historial
import { ApiProperty } from '@nestjs/swagger';
import { TipoSubActividad } from '@domain/actividad/tipos-de-actividades.enum';
import { DictaminadorResumenDto } from './vista-supervision.response.dto';

export class HistorialIndexItemDto {
  @ApiProperty() id_version: string;
  @ApiProperty() numero_version: number;
  @ApiProperty() titulo_evento: string;
  @ApiProperty() estado: string;
  @ApiProperty() estado_dictamen: string;
  @ApiProperty() autorizada_con_pendientes: boolean;
  @ApiProperty() fecha_evento: string;
}

export class HistorialIndexResponseDto {
  @ApiProperty({ enum: TipoSubActividad }) tipo: TipoSubActividad;
  @ApiProperty({ type: [HistorialIndexItemDto] }) data: HistorialIndexItemDto[];
}

export class EvidenciaVersionDto {
  @ApiProperty() id: string;
  @ApiProperty() nombre: string;
  @ApiProperty() peso_formateado: string;
  @ApiProperty() tipo_mime: string;
  @ApiProperty() permite_previsualizacion: boolean;
  @ApiProperty() fecha_subida: string;
}

export class ObservacionVersionDto {
  @ApiProperty() id: string;
  @ApiProperty() numero: number;
  @ApiProperty() correlativo: string;
  @ApiProperty() texto: string;
  @ApiProperty() estado_solvencia: string;
  @ApiProperty() version_origen: number;
  @ApiProperty({ type: Number, nullable: true })
  version_solventada: number | null;
}

export class VersionDetalleResponseDto {
  @ApiProperty() actividad_folio: string;
  @ApiProperty() actividad_titulo: string;
  @ApiProperty() folio: string;
  @ApiProperty() centro_clave: string;
  @ApiProperty() titulo_subactividad: string;
  @ApiProperty({ enum: TipoSubActividad }) tipo: TipoSubActividad;
  @ApiProperty() version_visualizada: number;
  @ApiProperty() es_version_actual: boolean;
  @ApiProperty() fecha_envio_contralor: string;
  @ApiProperty({ type: String, nullable: true }) mensaje_envio: string | null;
  @ApiProperty({ type: [EvidenciaVersionDto] }) evidencias: EvidenciaVersionDto[];
  @ApiProperty({ type: String, nullable: true })
  resolucion_estado: string | null;
  @ApiProperty() estado_dictamen: string;
  @ApiProperty() autorizada_con_pendientes: boolean;
  @ApiProperty({ type: String, nullable: true })
  comentario_dictamen: string | null;
  @ApiProperty({ type: String, nullable: true }) fecha_dictamen: string | null;
  @ApiProperty({ type: () => DictaminadorResumenDto, nullable: true })
  dictaminado_por: DictaminadorResumenDto | null;
  @ApiProperty({ type: () => DictaminadorResumenDto, nullable: true })
  enviado_por: DictaminadorResumenDto | null;
  @ApiProperty({ type: [ObservacionVersionDto] }) observaciones: ObservacionVersionDto[];
}

export class LinkDescargaResponseDto {
  @ApiProperty() url_descarga_efimera: string;
  @ApiProperty({ enum: ['attachment', 'inline'] })
  modo: 'attachment' | 'inline';
  @ApiProperty({ example: 300 }) expira_en_segundos: number;
}
