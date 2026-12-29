// frontend/src/types/personal-contratos.ts
// Contratos de props puras (camelCase) para la pantalla /jefa/usuarios y sus 8 modales
// (mocks/06-gestion-usuarios-centros.html — FE-UI-04 y FE-UI-05).
// Ningún componente en src/components/personal/** debe importar Axios, servicios ni stores.

import type { CentroResumenUI } from './auth-contratos';
import type { EstadoInvitacionApi, RolInvitablePersonalApi } from './personal-api';

// ==========================================
// 1. MODELOS UI DE GESTIÓN DE PERSONAL
// ==========================================

export type RolPersonalOperativoUI = 'CONTRALOR' | 'AUDITOR';

export type PestanaGestionPersonalUI = 'centros' | 'invitaciones' | 'otros';

export type TonoToastPersonalUI = 'emerald' | 'amber' | 'indigo' | 'red';

export interface ToastPersonalUI {
  mensaje: string;
  tono: TonoToastPersonalUI;
}

export interface PersonalKpisUI {
  totalCentros: number;
  centrosConTitular: number;
  centrosVacantes: number;
  invitacionesPendientes: number;
  usuariosSinCentro: number;
  usuariosInhabilitados: number;
  totalOtrosUsuarios: number;
  permiteIntercambio: boolean;
}

export interface IntegrantePlantelUI {
  usuarioId: string;
  nombreCompleto: string;
  iniciales: string;
  correo: string;
  fechaAsignacionTexto: string | null; // "DD/MM/AAAA" en America/Mexico_City
}

export interface CentroPersonalUI {
  id: string;
  clave: string;
  nombre: string;
  contralorActual: IntegrantePlantelUI | null;
  auditores: IntegrantePlantelUI[];
  totalAuditores: number;
  etiquetaAuditores: string; // "2 Auditores" | "1 Auditor" | "0 Auditores"
  estaVacante: boolean;
}

export interface InvitacionPendienteUI {
  id: string;
  nombreCompleto: string;
  correo: string;
  rol: RolInvitablePersonalApi;
  rolEtiqueta: string;
  centro: CentroResumenUI | null;
  centroClaveTexto: string; // "CUCEA" | "Sin centro asignado"
  estado: EstadoInvitacionApi;
  fechaCreacionTexto: string; // "DD/MM/AAAA"
  expiraEnTexto: string; // "DD/MM/AAAA"
}

export interface UsuarioSinCentroUI {
  usuarioId: string;
  nombreCompleto: string;
  iniciales: string;
  correo: string;
  rol: RolPersonalOperativoUI;
  rolEtiqueta: string;
  ultimoCentroClave: string | null;
  fechaSalidaTexto: string | null; // "DD/MM/AAAA"
}

export interface UsuarioInhabilitadoUI {
  usuarioId: string;
  nombreCompleto: string;
  iniciales: string;
  correo: string;
  rol: RolPersonalOperativoUI;
  rolEtiqueta: string;
  fechaBajaTexto: string | null; // "DD/MM/AAAA"
  motivoBaja: string | null;
}

export interface HistorialAdscripcionUI {
  id: string;
  centroClave: string;
  centroNombre: string;
  rol: RolPersonalOperativoUI;
  fechaInicioTexto: string; // "DD/MM/AAAA"
  fechaFinTexto: string | null; // "DD/MM/AAAA" | null
  esVigente: boolean;
  periodoTexto: string; // "Vigente desde 15/01/2026" | "12/01/2024 — 14/01/2026"
  motivo: string | null;
  asignadoPorNombre: string | null;
}

// ==========================================
// 2. COMPONENTES PRINCIPALES DE VISTA (FE-UI-04)
// ==========================================

export interface TarjetaCentroPersonalProps {
  centro: CentroPersonalUI;
  permiteIntercambio: boolean;
  tooltipIntercambioDeshabilitado?: string;
  onEnviarRecuperacion: (usuarioId: string, nombre: string, correo: string) => void;
  onVerHistorial: (usuarioId: string, nombre: string, correo: string) => void;
  onIntercambiar: (centroId: string) => void;
  onGestionarPlantel: (centroId: string) => void;
  onAsignarExistente: (centroId: string) => void;
  onInvitarNuevo: (centroId: string) => void;
}

export interface TablaInvitacionesPendientesProps {
  invitaciones: InvitacionPendienteUI[];
  invitacionEnProcesoId: string | null;
  onReenviar: (invitacionId: string) => void | Promise<void>;
  onRevocar: (invitacion: InvitacionPendienteUI) => void;
}

export interface PanelOtrosUsuariosProps {
  usuariosSinCentro: UsuarioSinCentroUI[];
  usuariosInhabilitados: UsuarioInhabilitadoUI[];
  onEnviarRecuperacion: (usuarioId: string, nombre: string, correo: string) => void;
  onVerHistorial: (usuarioId: string, nombre: string, correo: string) => void;
  onInhabilitar: (usuario: UsuarioObjetivoModalUI) => void;
  onAsignarACentro: (usuario: UsuarioObjetivoModalUI) => void;
  onReactivar: (usuario: UsuarioInhabilitadoUI) => void;
}

export interface EstadoVacioPersonalProps {
  pestana: PestanaGestionPersonalUI;
  terminoBusqueda: string;
  onLimpiarBusqueda?: () => void;
  onInvitarUsuario?: () => void;
}

// ==========================================
// 3. ESTRUCTURAS DE APOYO PARA LOS 8 MODALES (FE-UI-05)
// ==========================================

export interface UsuarioObjetivoModalUI {
  usuarioId: string;
  nombreCompleto: string;
  iniciales: string;
  correo: string;
  rol: RolPersonalOperativoUI;
  centroActualId: string | null;
  centroActualClave: string | null;
}

export interface OpcionCentroSelectorUI {
  centroId: string;
  clave: string;
  nombre: string;
  estaOcupado: boolean;
  contralorActualNombre: string | null;
}

export interface OpcionUsuarioAsignableUI {
  usuarioId: string;
  nombreCompleto: string;
  correo: string;
  rol: RolPersonalOperativoUI;
  centroOrigenId: string | null;
  centroOrigenClave: string | null;
}

export interface OpcionContralorIntercambioUI {
  usuarioId: string;
  nombreCompleto: string;
  centroId: string;
  centroClave: string;
}

// --- Modal 1: Asignar / Trasladar Centro (Bidireccional) ---

export type ModoAsignacionCentroUI = 'centro-fijo' | 'usuario-fijo';

export interface ModalAsignarCentroProps {
  estaAbierto: boolean;
  modo: ModoAsignacionCentroUI;
  rolObjetivo: RolPersonalOperativoUI;
  centroFijo: CentroPersonalUI | null;
  usuarioFijo: UsuarioObjetivoModalUI | null;
  usuariosDisponibles: OpcionUsuarioAsignableUI[];
  centrosDisponibles: OpcionCentroSelectorUI[];
  estaEnviando: boolean;
  errorMensaje: string | null;
  onCerrar: () => void;
  onConfirmar: (datos: {
    usuarioId: string;
    centroId: string | null;
    motivo?: string;
  }) => void | Promise<boolean | void>;
}

// --- Modal 2: Invitar Nuevo Usuario ---

export type TipoErrorInvitarUsuarioUI =
  | 'usuario_inactivo'
  | 'invitacion_pendiente'
  | 'correo_registrado'
  | 'dominio_no_permitido'
  | 'centro_ocupado'
  | 'general';

export interface ErrorInvitarUsuarioUI {
  tipo: TipoErrorInvitarUsuarioUI;
  mensaje: string;
  usuarioInactivo?: UsuarioInhabilitadoUI;
}

export interface ModalInvitarUsuarioProps {
  estaAbierto: boolean;
  rolInicial: RolPersonalOperativoUI;
  centroInicialId: string | null;
  centrosDisponibles: OpcionCentroSelectorUI[];
  estaEnviando: boolean;
  error: ErrorInvitarUsuarioUI | null;
  onCerrar: () => void;
  onIrAReactivar: (usuario: UsuarioInhabilitadoUI) => void;
  onConfirmar: (datos: {
    nombreCompleto: string;
    correo: string;
    rol: RolPersonalOperativoUI;
    centroId: string | null;
  }) => void | Promise<boolean | void>;
}

// --- Modal 3: Gestionar Plantel (Ocupado o Vacante) ---

export interface ModalGestionarPlantelProps {
  estaAbierto: boolean;
  centro: CentroPersonalUI | null;
  onCerrar: () => void;
  onVerHistorial: (usuarioId: string, nombre: string, correo: string) => void;
  onDejarContralorSinCentro: (
    usuarioId: string,
    nombre: string,
    centroClave: string,
  ) => void;
  onInhabilitarUsuario: (usuario: UsuarioObjetivoModalUI) => void;
  onAsignarContralorExistente: (centroId: string) => void;
  onInvitarContralor: (centroId: string) => void;
  onAsignarAuditorExistente: (centroId: string) => void;
  onInvitarAuditor: (centroId: string) => void;
  onTrasladarAuditor: (usuario: UsuarioObjetivoModalUI) => void;
}

// --- Modal 4: Intercambio Bienal (A <-> B) ---

export interface ModalIntercambioContraloresProps {
  estaAbierto: boolean;
  opcionesContralores: OpcionContralorIntercambioUI[];
  contralorAInicialId: string | null;
  estaEnviando: boolean;
  errorMensaje: string | null;
  onCerrar: () => void;
  onConfirmar: (datos: {
    contralorAUsuarioId: string;
    contralorBUsuarioId: string;
    motivo?: string;
  }) => void | Promise<boolean | void>;
}

// --- Modal 5: Inhabilitar Cuenta (Unificado) ---

export interface ModalInhabilitarUsuarioProps {
  estaAbierto: boolean;
  usuario: UsuarioObjetivoModalUI | null;
  minCaracteresMotivo?: number; // 10
  estaEnviando: boolean;
  errorMensaje: string | null;
  onCerrar: () => void;
  onConfirmar: (datos: {
    usuarioId: string;
    motivoBaja: string;
  }) => void | Promise<boolean | void>;
}

// --- Modal 6: Reactivar Cuenta ---

export interface ModalReactivarUsuarioProps {
  estaAbierto: boolean;
  usuario: UsuarioInhabilitadoUI | null;
  centrosDisponibles: OpcionCentroSelectorUI[];
  estaEnviando: boolean;
  errorMensaje: string | null;
  onCerrar: () => void;
  onConfirmar: (datos: {
    usuarioId: string;
    centroId: string | null;
    motivo?: string;
  }) => void | Promise<boolean | void>;
}

// --- Modal 7: Historial de Adscripciones (Carga lazy) ---

export interface ModalHistorialAdscripcionesProps {
  estaAbierto: boolean;
  usuarioNombre: string;
  usuarioCorreo: string;
  estaCargando: boolean;
  errorMensaje: string | null;
  historial: HistorialAdscripcionUI[];
  onCerrar: () => void;
}

// --- Modal 8: Confirmación de Acción Sensible ---

export type TipoConfirmacionAccionPersonalUI =
  | 'recuperacion'
  | 'revocar'
  | 'sin_centro';

export interface ModalConfirmacionAccionProps {
  estaAbierto: boolean;
  tipo: TipoConfirmacionAccionPersonalUI;
  titulo: string;
  descripcion: string;
  etiquetaBotonConfirmar: string;
  estaEjecutando: boolean;
  errorMensaje: string | null;
  onCancelar: () => void;
  onConfirmar: () => void | Promise<boolean | void>;
}

// ==========================================
// 4. CONTENEDOR Y VIEWMODEL INTEGRAL (/jefa/usuarios)
// ==========================================

export interface ContenedorGestionPersonalProps {
  estaCargando: boolean;
  errorCarga: string | null;
  esAccesoDenegado: boolean;
  kpis: PersonalKpisUI;
  pestanaActiva: PestanaGestionPersonalUI;
  busqueda: string;
  toast: ToastPersonalUI | null;
  centrosFiltrados: CentroPersonalUI[];
  invitacionesFiltradas: InvitacionPendienteUI[];
  usuariosSinCentroFiltrados: UsuarioSinCentroUI[];
  usuariosInhabilitadosFiltrados: UsuarioInhabilitadoUI[];
  invitacionEnProcesoId: string | null;
  onCambiarPestana: (pestana: PestanaGestionPersonalUI) => void;
  onCambiarBusqueda: (valor: string) => void;
  onLimpiarBusqueda: () => void;
  onCerrarToast: () => void;
  onReintentarCarga: () => void | Promise<void>;
  onAbrirInvitarGlobal: () => void;
  onAbrirIntercambioGlobal: () => void;
  onAbrirIntercambioDesdeCentro: (centroId: string) => void;
  onAbrirGestionarPlantel: (centroId: string) => void;
  onAbrirAsignarPorCentro: (rol: RolPersonalOperativoUI, centroId: string) => void;
  onAbrirAsignarPorUsuario: (usuario: UsuarioObjetivoModalUI) => void;
  onAbrirInvitarEnCentro: (rol: RolPersonalOperativoUI, centroId: string) => void;
  onAbrirInhabilitar: (usuario: UsuarioObjetivoModalUI) => void;
  onAbrirReactivar: (usuario: UsuarioInhabilitadoUI) => void;
  onAbrirHistorial: (usuarioId: string, nombre: string, correo: string) => void;
  onSolicitarRecuperacion: (usuarioId: string, nombre: string, correo: string) => void;
  onReenviarInvitacion: (invitacionId: string) => void | Promise<void>;
  onSolicitarRevocarInvitacion: (invitacion: InvitacionPendienteUI) => void;
  modalAsignar: ModalAsignarCentroProps;
  modalInvitar: ModalInvitarUsuarioProps;
  modalPlantel: ModalGestionarPlantelProps;
  modalIntercambio: ModalIntercambioContraloresProps;
  modalInhabilitar: ModalInhabilitarUsuarioProps;
  modalReactivar: ModalReactivarUsuarioProps;
  modalHistorial: ModalHistorialAdscripcionesProps;
  modalConfirmacion: ModalConfirmacionAccionProps;
}
