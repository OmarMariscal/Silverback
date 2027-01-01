import { PaginacionMetadata } from '@core/common/dto/response/paginacion-metadata';
import { TipoSubActividad } from '@domain/actividad/tipos-de-actividades.enum';
import { FiltrosDirectorio } from './filtros/subactividaddirectorio.filtro.interface';
import { PaginacionParams } from './filtros/paginacion-params.filtro.interface';
import { FiltrosSupervision } from './filtros/subactividad-supervision.filtro.interface';
import { SubActividadPoaResult } from './results/subactividad-para-poa.result';
import { SubActividadProximaVencerResult } from './results/subactividad-proxima-a-vencer.result';
import { SubActividadSelectResult } from './results/subactividad-select.result';
import { SubActividadSupervisionResult } from './results/subactividad-supervision.result';
import { SubActividadesDirectorioResult } from './results/subactividades-directorio.result';
import { FiltroProximasAVencer } from './filtros/subactividad-proximas-a-vencer.filtro.interface';
import { FiltroObtenerPorActividadId } from './filtros/subactividad-obtener-por-actividad.filtro';
import { FiltroSeleccionadas } from './filtros/subactividad-seleccionadas.filtro';
import { FiltroActividades } from './filtros/subactividad-get-actividades.filtro.interface';
import { SubActividadGetResult } from './results/subactividad-get.result';

export const SUBACTIVIDADES_QUERY_REPOSITORY_TOKEN = Symbol(
  'SUBACTIVIDADES_QUERY_REPOSITORY_TOKEN',
);

export interface ISubactividadesQueryRepository {
  /**
   * Endpoint: GET /api/v1/actividades
   * Propósito: Construir la tabla de las actividades completas para las vistas de la Jefa y Contralor
   * Reglas: Debe devolvar un arrays con las actividades filtradas
   */
  obtenerActividades(
    filtros: FiltroActividades,
  ): Promise<SubActividadGetResult[]>;

  /**
   * Endpoint: GET /api/v1/actividades/proximas-vencer
   * Propósito: Dashboard - Alertas rápidas.
   * Reglas: No devuelve entidades, solo fechas y textos crudos para ser
   * evaluados por el SemaforoService en la capa de aplicación.
   */
  obtenerProximasAVencer(
    filtros: FiltroProximasAVencer,
  ): Promise<SubActividadProximaVencerResult[]>;

  /*
   * Endpoint: GET /api/v1/actividades/supervision
   * Propósito: Tabla de rechazos y seguimientos
   */
  obtenerSupervision(
    filtros: FiltrosSupervision,
    paginacion: PaginacionParams,
  ): Promise<{
    meta: PaginacionMetadata;
    data: SubActividadSupervisionResult[];
  }>;

  /**
   * Endpoint: GET /api/v1/actividades/directorio
   * Propósito: Buscador central del sistema.
   * Reglas: Debe soportar paginación concurrente y filtros dinámicos (CQRS).
   */
  obtenerDirectorio(
    filtros: FiltrosDirectorio,
    paginacion: PaginacionParams,
  ): Promise<{
    meta: PaginacionMetadata;
    data: SubActividadesDirectorioResult[];
  }>;

  /**
   * Endpoint: GET /api/v1/actividades/{actividadId}/sub-actividades-poa
   * Propósito: Vista de generación del POA.
   * Reglas: Retorna la estructura exacta de folios y fechas anidadas.
   */
  obtenerPorActividadIdParaPoa(
    filtro: FiltroObtenerPorActividadId,
  ): Promise<SubActividadPoaResult[]>;

  /**
   * Endpoint: GET /api/v1/actividades/{actividadId}/sub-actividades-select
   * Propósito: Vista de las sub-actividades totales y seleccionadas una POA y su banco
   * Reglas: Retorna la estructura exacta de folios, fechas anidades y un booleano de selección
   */
  obtenerPorActividadIdParaPoaSeleccionadas(
    filtro: FiltroSeleccionadas,
  ): Promise<SubActividadSelectResult[]>;

  // [TASK-04] Vista de entrega (pantalla principal del módulo del Contralor)
  obtenerVistaEntrega(subActividadId: string): Promise<VistaEntregaRaw | null>;

  // [TASK-06] Historial de versiones (índice ligero)
  obtenerHistorialVersiones(subActividadId: string): Promise<HistorialVersionRaw[]>;

  // [TASK-06] Detalle pesado de una versión específica
  obtenerVersionDetalle(
    subActividadId: string,
    versionId: string,
  ): Promise<VersionDetalleRaw | null>;

  // [TASK-06] Archivo de una versión para validación IDOR
  obtenerArchivoDeVersion(
    subActividadId: string,
    versionId: string,
    archivoId: string,
  ): Promise<ArchivoVersionRaw | null>;
}

// ─── Raw shapes retornados por el repositorio ──────────────────────────────

/** [TASK-04] Payload completo para armar la vista de entrega */
export interface VistaEntregaRaw {
  actividadId: string;
  actividadFolio: string;
  actividadTitulo: string;
  folio: string;
  titulo: string;
  tipo: TipoSubActividad;
  centroClave: string;
  fechaInicio: Date;
  fechaTermino: Date;
  poaEstado: string;
  poaAnioFiscal: number;
  poaCierreGlobal: Date | null;
  ultimoComentarioEntrega: string | null;
  evidenciasBorrador: {
    id: string;
    nombre_original: string;
    s3_key: string;
    peso_bytes: number;
  }[];
  observacionesActivas: {
    id: string;
    numero_secuencia: number;
    descripcion: string;
    estado_solvencia: string;
    version_origen: number;
    version_solventada: number | null;
  }[];
  observacionesSolventadas: {
    id: string;
    numero_secuencia: number;
    descripcion: string;
    estado_solvencia: string;
    version_origen: number;
    version_solventada: number | null;
  }[];
  ultimaResolucion: {
    version: number;
    estado_dictamen: string;
    comentario_dictamen: string | null;
    autorizada_con_pendientes: boolean;
    fecha_dictamen: Date | null;
    dictaminado_por: {
      id: string;
      nombre_completo: string;
    } | null;
  } | null;
  historialVersiones: {
    id: string;
    version: number;
    estado_dictamen: string;
    fecha_envio: Date;
    fecha_dictamen: Date | null;
    total_observaciones: number;
    total_evidencias: number;
  }[];
}

/** [TASK-06] Item del índice de historial */
export interface HistorialVersionRaw {
  id: string;
  version: number;
  estado_dictamen: string;
  autorizada_con_pendientes: boolean;
  fecha_envio: Date;
  fecha_dictamen: Date | null;
}

/** [TASK-06] Detalle pesado de una versión */
export interface VersionDetalleRaw {
  actividad_folio: string;
  actividad_titulo: string;
  folio: string;
  titulo: string;
  tipo: TipoSubActividad;
  centroClave: string;
  version: number;
  estado_dictamen: string;
  autorizada_con_pendientes: boolean;
  comentarios_entrega: string | null;
  comentario_dictamen: string | null;
  fecha_envio: Date;
  fecha_dictamen: Date | null;
  dictaminado_por: {
    id: string;
    nombre_completo: string;
  } | null;
  enviado_por: {
    id: string;
    nombre_completo: string;
  } | null;
  evidencias: {
    id: string;
    nombre_original: string;
    peso_bytes: number;
    tipo_mime: string;
    fecha_creacion: Date;
  }[];
  observaciones: {
    id: string;
    numero_secuencia: number;
    descripcion: string;
    estado_solvencia: string;
    version_origen: number;
    version_solventada: number | null;
  }[];
}

/** [TASK-06] Archivo para validación IDOR */
export interface ArchivoVersionRaw {
  id: string;
  nombre_original: string;
  s3_key: string;
  tipo_mime: string;
}
