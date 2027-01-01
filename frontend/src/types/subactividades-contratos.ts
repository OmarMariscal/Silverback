// frontend/src/types/subactividades-contratos.ts
// Este archivo define los contratos y props de interfaz de usuario (UI) para los componentes React de la pantalla
// de entrega de subactividades, carga de archivos a S3 y consulta del histórico inmutable (Módulo del Contralor).
// En palabras sencillas: Es el contrato para que el equipo Frontend (Rogelio y compañeros) construya los componentes
// de la vista (Dropzone, Timeline, Observaciones, Detalles y Banner Histórico) mientras se implementa el backend.

import type {
  EstadoSubActividadAPI,
  EstadoDictamenAPI,
  EstadoSolvenciaAPI,
  TipoSubActividadAPI,
} from './subactividades-api';
import type { ObservacionSolventadaUI } from './subactividades-supervision-contratos';

// ==========================================
// 1. CONSTANTES Y REGLAS DE NEGOCIO EN UI
// ==========================================

/** Peso máximo permitido por archivo: 50MB (en bytes) */
export const LIMITE_MAXIMO_PESO_BYTES = 50 * 1024 * 1024; // 52,428,800 bytes

/** Tipos MIME autorizados por la lista blanca de seguridad */
export const TIPOS_MIME_PERMITIDOS: readonly string[] = [
  'application/pdf',
  'application/msword', // .doc
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
  'application/vnd.ms-excel', // .xls
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/vnd.ms-powerpoint', // .ppt
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
  'application/zip', // .zip
  'application/x-zip-compressed',
];

/** Extensiones amigables para mostrar en el Dropzone */
export const EXTENSIONES_PERMITIDAS_LABEL = 'PDF, Excel, Word, PPTX y ZIP (Máx. 50MB por archivo)';

// ==========================================
// 2. CONTRATOS DE COMPONENTES UI
// ==========================================

// --- A. Cabecera y Badges de la Subactividad ---
export interface BreadcrumbItem {
  etiqueta: string;
  href?: string;
  esActual?: boolean;
}

export interface SemáforoSubActividadUI {
  etiqueta: string; // Ej: "Próximo a Vencer" o "A tiempo"
  esAlerta: boolean; // true si faltan menos de 7 días naturales
  claseBadge: string; // Tailwind clases para fondo y texto
}

export interface CabeceraSubActividadProps {
  actividadId?: string;
  actividadFolio?: string;
  actividadTitulo?: string;
  folio: string; // Ej: "05.1"
  titulo: string; // Ej: "Verificación de reportes de asistencia..."
  centroClave: string; // Ej: "CUCEI"
  versionTexto: string; // Ej: "Versión 3" o "Viendo Versión 1"
  esModoHistorico: boolean;
  semaforo?: SemáforoSubActividadUI;
  breadcrumbs: BreadcrumbItem[];
  tipoActividad: TipoSubActividadAPI;
  tipoEtiqueta: string;
}

// --- B. Banner de Advertencia de Registro Histórico (US_03) ---
export interface BannerAvisoHistoricoProps {
  versionNumero: number; // Ej: 1
  onVolverAVersionActual: () => void;
}

// --- C. Observaciones Versión Actual (US_01 / US_07) ---
export interface ObservacionActivaUI {
  id: string;
  numeroSecuencia?: number;
  correlativo: string; // Ej: "Observación #2" o "Recomendación #2"
  descripcion: string; // Texto emitido por la Jefatura
  estadoSolvencia: EstadoSolvenciaAPI; // "NO_SOLVENTADA" | "PARCIALMENTE_SOLVENTADA" | ...
  estadoSolvenciaEtiqueta: string; // Ej: "No Solventada" o "Parcialmente Solventada"
  colorBadge: 'red' | 'amber' | 'emerald' | 'slate';
  versionOrigen?: number;
  versionSolventada?: number | null;
}

export interface UltimaResolucionUI {
  version: number;
  estadoDictamen: EstadoDictamenAPI;
  estadoDictamenTexto: string;
  comentarioDictamen: string | null;
  autorizadaConPendientes: boolean;
  fechaDictamenTexto: string | null;
  dictaminadoPorNombre: string | null;
}

export interface PanelObservacionesActivasProps {
  estaVisible: boolean; // Solo visible si la subactividad está en DEVUELTA
  observaciones: ObservacionActivaUI[];
}

// --- D. Buzón de Evidencias y Carga S3 (US_02) ---

export type EstadoArchivoCarga =
  | 'LOCAL_PREPARADO' // Seleccionado en dropzone, esperando envío
  | 'SOLICITANDO_FIRMA' // Pidiendo pre-signed URL al backend
  | 'SUBIENDO_S3' // PUT binario directo a S3 con progreso
  | 'CONFIRMANDO' // POST /confirmar hacia NestJS
  | 'BORRADOR_CONFIRMADO' // Archivo confirmado y persistido en DB
  | 'ERROR_CARGA'; // Ocurrió un fallo en S3 o red

export interface ArchivoEvidenciaUI {
  id: string; // UUID (del backend o temporal local si está en proceso)
  nombreOriginal: string; // Ej: "firmas_computacionales.pdf"
  nombreSanitizado: string; // Nombre limpio sin acentos ni eñes
  pesoFormateado: string; // Ej: "2.4 MB" o "450 KB"
  pesoBytes: number;
  tipoMime: string;
  progresoPorcentaje: number; // 0 a 100
  estadoCarga: EstadoArchivoCarga;
  urlDescarga?: string;
  mensajeError?: string;
  fileObject?: File; // Objeto File nativo para el PUT a S3
}

export type ModoBuzonEvidencias =
  | 'REQUIERE_OFICIO'
  | 'ESPERANDO_OFICIO'
  | 'CARGA'
  | 'BLOQUEADO'
  | 'OCULTO';

export interface BuzonEvidenciasProps {
  modo: ModoBuzonEvidencias; // "CARGA" (en progreso/devuelta), "BLOQUEADO" (en revisión), "OCULTO" (autorizada/histórico), "REQUIERE_OFICIO", "ESPERANDO_OFICIO"
  archivos: ArchivoEvidenciaUI[];
  comentariosEntrega: string;
  estaEnviandoRevision: boolean;
  errorEnvioGeneral?: string | null;
  estaSolicitandoOficio?: boolean;
  onSolicitarOficio?: () => void | Promise<boolean>;

  // Handlers para eventos de usuario
  onArchivosSeleccionados: (archivos: File[]) => void;
  onEliminarArchivo: (archivoId: string) => void | Promise<void>;
  onChangeComentarios: (comentarios: string) => void;
  onConfirmarEnvioRevision: () => void | Promise<void> | Promise<boolean>;
  onDescargarArchivo?: (archivoId: string) => void;
}

// --- E. Ficha Técnica y Detalles de Operación (Sidebar 1/3) ---
export interface DetallesOperacionUI {
  estadoActualTexto: string; // Ej: "Devuelta por Jefatura", "En Progreso", "En Revisión"
  estadoColor: 'red' | 'amber' | 'purple' | 'emerald' | 'slate';
  periodoEjecucionTexto: string; // Ej: "15 Ene 2026 — 15 Feb 2026"
  duracionSemanasTexto: string; // Ej: "4 Semanas Totales"
  cierreGlobalPoaTexto: string; // Ej: "31 Dic 2026"
  diasParaCierreGlobal: number; // Días naturales calculados
  esProximoAVencer: boolean; // True si faltan menos de 7 días
}

export interface PanelDetallesOperacionProps {
  detalles: DetallesOperacionUI;
}

// --- F. Historial de Versiones / Mapa de Línea de Tiempo (US_03) ---
export interface NodoLineaTiempoHistorialUI {
  idVersion: string; // UUID de la entrega
  numeroVersion: number; // 1, 2, 3...
  tituloEvento: string; // Ej: "Devuelto con Observaciones", "Enviado a Revisión (V2)"
  fechaTexto: string; // Ej: "14/10/2026, 10:30 hrs"
  esVersionActual: boolean; // Si es la última versión activa
  estaSeleccionadaEnVista: boolean; // Si es la versión que el usuario está consultando en este momento
  estadoDictamen?: EstadoDictamenAPI | EstadoSubActividadAPI;
  colorPunto: 'red' | 'indigo' | 'emerald' | 'slate';
  tieneObservaciones?: boolean;
  tieneEvidencias?: boolean;
  autorizadaConPendientes?: boolean;
  onClickSeleccionarVersion: (idVersion: string) => void;
}

export interface PanelHistorialVersionesProps {
  nodos: NodoLineaTiempoHistorialUI[];
}

// --- G. Consulta Inmutable de Versión Histórica (US_03 / US_07) ---
export interface EvidenciaHistoricaItemUI {
  id: string;
  nombre: string;
  pesoFormateado: string; // Ej: "1.2 MB"
  fechaSubidaTexto: string; // Ej: "Subido el 08/10/2026"
  tipoIcono: 'pdf' | 'excel' | 'word' | 'generico';
  tipoMime?: string;
  permitePrevisualizacion?: boolean;
  estaCargandoPreview?: boolean;
  estaDescargando: boolean;
  onPrevisualizar?: () => void | Promise<void>;
  onDescargar: () => void | Promise<void>;
}

export interface ObservacionHistoricaItemUI {
  id: string;
  numero: number;
  correlativo: string; // "Observación #1" | "Recomendación #1"
  correlativoCorto: string; // "Obs #1" | "Rec #1"
  texto: string;
  estadoSolvencia?: EstadoSolvenciaAPI;
  estadoSolvenciaEtiqueta?: string;
  colorBadge?: 'red' | 'amber' | 'emerald' | 'slate';
  versionOrigen?: number;
  versionSolventada?: number | null;
}

export interface EnviadoPorUI {
  id: string;
  nombreCompleto: string;
}

export interface PanelVersionHistoricaDetalleProps {
  actividadFolio?: string;
  actividadTitulo?: string;
  folioSubactividad?: string;
  centroClave?: string;
  tituloSubactividad?: string;
  tipoActividad?: TipoSubActividadAPI;
  tipoEtiqueta?: string;
  versionNumero: number;
  esVersionActual?: boolean;
  fechaEnvioTexto: string;
  enviadoPor?: EnviadoPorUI | null;
  comentarioEnvioContralor?: string | null;
  evidencias: EvidenciaHistoricaItemUI[];
  resolucionJefaturaTexto: string; // Ej: "Devuelta al Contralor", "Aprobada por Jefatura"
  estadoDictamen?: EstadoDictamenAPI;
  autorizadaConPendientes?: boolean;
  comentarioDictamen?: string | null;
  dictaminadoPorId?: string | null;
  dictaminadoPorNombre?: string | null;
  fechaDictamenTexto?: string | null;
  observacionesHistoricas: ObservacionHistoricaItemUI[];
}

// ==========================================
// 3. VIEWMODEL INTEGRAL DE LA PANTALLA
// ==========================================

export interface SubActividadEntregaViewModel {
  // Identificadores de ruta
  subActividadId: string;
  versionHistoricaSeleccionadaId: string | null; // null si se ve la actual
  tipoActividad: TipoSubActividadAPI;

  // Estados de carga
  estaCargandoVista: boolean;
  estaCargandoVersionHistorica: boolean;
  mensajeError: string | null;

  // Propiedades de la vista actual
  cabecera: CabeceraSubActividadProps;
  detallesOperacion: DetallesOperacionUI;
  observacionesActivas: ObservacionActivaUI[];
  observacionesSolventadas: ObservacionSolventadaUI[];
  ultimaResolucion: UltimaResolucionUI | null;
  buzon: BuzonEvidenciasProps;
  historialNodos: NodoLineaTiempoHistorialUI[];

  // Propiedades si se encuentra en modo histórico (solo lectura)
  esModoHistorico: boolean;
  versionHistoricaDetalle?: PanelVersionHistoricaDetalleProps;

  // Acciones globales
  onSeleccionarVersionHistorica: (versionId: string) => void | Promise<void>;
  onVolverAVersionActual: () => void;
}

