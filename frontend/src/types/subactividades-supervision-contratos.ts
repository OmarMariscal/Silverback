// frontend/src/types/subactividades-supervision-contratos.ts
// Contratos de props puras (camelCase) para los componentes presentacionales de Supervisión de Jefatura (FE-UI).
// Ningún componente en src/components/supervision/** debe importar Axios, servicios o DTOs en snake_case.

import type {
  EstadoDictamenSupervisionApi,
  EstadoSemaforoSupervisionApi,
  EstadoSolvenciaEvaluacionApi,
  EstadoSolvenciaNuevaApi,
  EstadoSubActividadSupervisionApi,
  TipoSubActividadApi,
} from './subactividades-supervision-api';

// ==========================================
// 1. CABECERA DINÁMICA DE SUPERVISIÓN
// ==========================================

export interface BreadcrumbSupervisionItem {
  etiqueta: string;
  href?: string;
  esActual?: boolean;
}

export interface CabeceraSupervisionProps {
  actividadId: string;
  actividadFolio: string;
  actividadTitulo: string;
  folio: string;
  titulo: string;
  tipo: TipoSubActividadApi;
  tipoEtiqueta: string; // "Auditoría" | "Revisión"
  claseBadgeTipo: string;
  centroClave: string;
  versionActual: number;
  versionTexto: string; // Ej: "Versión 3 en Revisión"
  estadoActual: EstadoSubActividadSupervisionApi;
  semaforo: EstadoSemaforoSupervisionApi;
  etiquetaSemaforo: string;
  esAlertaSemaforo: boolean;
  permiteDictamen: boolean;
  esRezago: boolean;
  breadcrumbs: BreadcrumbSupervisionItem[];
}

// ==========================================
// 2. INFORMACIÓN DEL PLANTEL E HISTORIAL
// ==========================================

export interface EnviadoPorSupervisionUI {
  id: string;
  nombreCompleto: string;
}

export interface InformacionPlantelProps {
  centroId: string;
  centroClave: string;
  centroNombre: string;
  contralorNombre: string;
  contralorSinAsignar?: boolean;
  periodoAsignadoTexto: string; // "15/01/2026 — 15/02/2026"
  duracionSemanasTexto: string; // "5 semanas"
  cierreGlobalPoaTexto: string; // "31/12/2026"
}

export interface NodoHistorialSupervisionUI {
  idVersion: string;
  numeroVersion: number;
  tituloEvento: string;
  fechaTexto: string; // "14/10/2026, 10:15 hrs"
  estadoOperativo: EstadoSubActividadSupervisionApi;
  estadoDictamen: EstadoDictamenSupervisionApi;
  esVersionActual: boolean;
  estaSeleccionada: boolean;
  tieneObservaciones: boolean;
  tieneArchivosSubidos: boolean;
  autorizadaConPendientes: boolean;
  colorPunto: 'blue' | 'emerald' | 'red' | 'slate';
  etiquetaSecundaria?: string;
  onSeleccionarVersion: (versionId: string) => void;
}

export interface HistorialSupervisionProps {
  nodos: NodoHistorialSupervisionUI[];
  onVolverAVersionActual?: () => void;
  estaEnVersionHistorica: boolean;
}

// ==========================================
// 3. PANEL DE EVIDENCIAS RECIBIDAS (JEFA)
// ==========================================

export type TipoIconoArchivoUI = 'pdf' | 'excel' | 'word' | 'ppt' | 'zip' | 'generico';

export interface EvidenciaSupervisionItemUI {
  id: string;
  nombreOriginal: string;
  pesoFormateado: string; // "2.4 MB"
  tipoMime: string;
  tipoIcono: TipoIconoArchivoUI;
  etiquetaFormato: string; // "PDF" | "Excel" | "Word" | ...
  permitePrevisualizacion: boolean;
  fechaSubidaTexto: string; // "Subido 14/10/2026, 10:12 hrs"
  estaCargandoPreview: boolean;
  estaDescargando: boolean;
}

export interface PanelEvidenciasSupervisionProps {
  versionNumero: number;
  fechaEnvioTexto: string; // "14/10/2026 a las 10:15 hrs"
  enviadoPor?: EnviadoPorSupervisionUI | null;
  totalArchivosTexto: string; // "2 Archivos Adjuntos"
  comentarioContralor: string | null;
  evidencias: EvidenciaSupervisionItemUI[];
  onPrevisualizar: (archivoId: string) => void | Promise<void>;
  onDescargar: (archivoId: string) => void | Promise<void>;
}

// ==========================================
// 4. ACORDEÓN DE SOLVENTADAS (REUTILIZABLE)
// ==========================================

export interface ObservacionSolventadaUI {
  id: string;
  numeroSecuencia: number;
  correlativo: string; // "Observación #1" | "Recomendación #1"
  correlativoCorto: string; // "Obs #1" | "Rec #1"
  descripcion: string;
  versionOrigen: number;
  versionSolventada: number | null;
}

export interface AcordeonSolventadasProps {
  tipo: TipoSubActividadApi;
  items: ObservacionSolventadaUI[];
  permiteReapertura: boolean; // true en Jefa (EN_REVISION), false en Contralor o Solo Lectura
  abiertoPorDefecto?: boolean;
  onReabrir?: (numeroSecuencia: number) => void;
}

// ==========================================
// 5. PANEL INTERACTIVO DE DICTAMEN (JEFA)
// ==========================================

export interface ObservacionArrastradaEditableUI {
  id: string;
  numeroSecuencia: number;
  correlativo: string;
  correlativoCorto: string;
  descripcion: string;
  estadoSolvencia: EstadoSolvenciaEvaluacionApi;
  estadoPrevioEtiqueta: string; // "Previo: No Solventada" | "Previo: Parcial" | "Reabierta"
  versionOrigen: number;
  fueReabierta: boolean;
}

export interface NuevaObservacionEditableUI {
  tempId: string;
  numeroSecuenciaPreview: number;
  correlativo: string;
  correlativoCorto: string;
  descripcion: string;
  estadoSolvencia: EstadoSolvenciaNuevaApi;
}

export interface ResumenSolvenciaVivoUI {
  total: number;
  solventadas: number;
  parcialmenteSolventadas: number;
  noSolventadas: number;
  abiertasTotales: number;
}

export interface PanelDictamenObservacionesProps {
  tipo: TipoSubActividadApi;
  versionActual: number;
  siguienteNumeroSecuencia: number;
  resumen: ResumenSolvenciaVivoUI;
  solventadas: ObservacionSolventadaUI[];
  arrastradas: ObservacionArrastradaEditableUI[];
  nuevas: NuevaObservacionEditableUI[];
  comentarioDictamen: string;
  estaEnviando: boolean;
  puedeDevolver: boolean;
  errorValidacion: string | null;
  onReabrirSolventada: (numeroSecuencia: number) => void;
  onCambiarEstadoArrastrada: (
    numeroSecuencia: number,
    estado: EstadoSolvenciaEvaluacionApi,
  ) => void;
  onActualizarTextoArrastrada: (numeroSecuencia: number, descripcion: string) => void;
  onAgregarNueva: () => void;
  onCambiarEstadoNueva: (tempId: string, estado: EstadoSolvenciaNuevaApi) => void;
  onActualizarTextoNueva: (tempId: string, descripcion: string) => void;
  onEliminarNueva: (tempId: string) => void;
  onChangeComentarioDictamen: (texto: string) => void;
  onDevolver: () => void | Promise<void>;
  onAutorizar: () => void | Promise<void>;
}

// ==========================================
// 6. MODAL DE CIERRE CON SALVEDADES (409)
// ==========================================

export interface HallazgoPendienteModalUI {
  numeroSecuencia: number;
  correlativoCorto: string;
  descripcion: string;
  estadoSolvencia: EstadoSolvenciaEvaluacionApi;
}

export interface ModalCierreSalvedadesProps {
  estaAbierto: boolean;
  tipo: TipoSubActividadApi;
  subActividadFolio: string;
  centroClave: string;
  versionNumero: number;
  pendientes: HallazgoPendienteModalUI[];
  conteoPendientes: {
    totales: number;
    noSolventadas: number;
    parcialmenteSolventadas: number;
  };
  justificacion: string;
  minCaracteresJustificacion: number; // 15
  estaConfirmando: boolean;
  errorEnvio: string | null;
  onChangeJustificacion: (texto: string) => void;
  onCancelar: () => void;
  onConfirmar: () => void | Promise<void>;
}

// ==========================================
// 7. MODO SOLO LECTURA (permite_dictamen = false)
// ==========================================

export interface ObservacionSoloLecturaUI {
  id: string;
  numeroSecuencia: number;
  correlativoCorto: string;
  descripcion: string;
  estadoSolvencia: EstadoSolvenciaEvaluacionApi;
  versionOrigen: number;
  versionSolventada: number | null;
}

export interface VistaSoloLecturaSupervisionProps {
  tipo: TipoSubActividadApi;
  estadoActual: EstadoSubActividadSupervisionApi;
  etiquetaBanner: string;
  subtituloBanner: string;
  colorBanner: 'emerald' | 'red' | 'purple' | 'slate' | 'amber';
  versionNumero: number | null;
  enviadoPor?: EnviadoPorSupervisionUI | null;
  autorizadaConPendientes: boolean;
  cantidadPendientesAlCierre: number;
  comentarioDictamen: string | null;
  dictaminadoPorNombre: string | null;
  fechaDictamenTexto: string | null;
  observaciones: ObservacionSoloLecturaUI[];
}

// ==========================================
// 8. VIEWMODEL INTEGRAL DE SUPERVISIÓN
// ==========================================

export interface SupervisionSubActividadViewModel {
  subActividadId: string;
  estaCargando: boolean;
  errorCarga: string | null;
  esAccesoDenegado: boolean;
  mensajeAvisoGlobal: string | null;
  cabecera: CabeceraSupervisionProps | null;
  informacionPlantel: InformacionPlantelProps | null;
  panelEvidencias: PanelEvidenciasSupervisionProps | null;
  panelDictamen: PanelDictamenObservacionesProps | null;
  vistaSoloLectura: VistaSoloLecturaSupervisionProps | null;
  modalSalvedades: ModalCierreSalvedadesProps;
  historial: HistorialSupervisionProps;
}
