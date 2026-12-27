// frontend/src/types/auth-contratos.ts
// Contratos de props puras (camelCase) para los componentes presentacionales de
// Autenticación, Recuperación, Invitación, /sin-centro y Menú de Perfil (FE-UI-01..03).
// Ningún componente en src/components/auth/** ni HeaderPoa.tsx debe importar Axios o servicios.

import type { ReactNode } from 'react';
import type { RolUsuario } from './roles';
import type { EstadoUsuarioApi, RolInvitableApi } from './auth-api';

// ==========================================
// 1. MODELOS UI COMPARTIDOS DE SESIÓN
// ==========================================

export interface CentroResumenUI {
  id: string;
  clave: string;
  nombre: string;
}

export interface UsuarioSesionUI {
  id: string;
  nombreCompleto: string;
  iniciales: string;
  correo: string;
  rol: RolUsuario;
  rolEtiqueta: string;
  estado: EstadoUsuarioApi;
  perfilId: string | null;
  centro: CentroResumenUI | null;
  permisos: string[];
}

// ==========================================
// 2. PRIMITIVOS COMPARTIDOS DE AUTH (FE-UI-01)
// ==========================================

export interface AuthSplitLayoutProps {
  badgeTexto: string;
  badgeTono?: 'dorado' | 'esmeralda';
  badgeConPulso?: boolean;
  titulo: string;
  descripcion: string;
  pieDerecho?: string;
  contenidoIzquierdoExtra?: ReactNode;
  children: ReactNode;
}

export interface PasswordInputToggleProps {
  id: string;
  name: string;
  value: string;
  onChange: (valor: string) => void;
  placeholder?: string;
  autoComplete?: 'current-password' | 'new-password';
  disabled?: boolean;
  required?: boolean;
  hasError?: boolean;
  iconoIzquierdo?: ReactNode;
  ariaLabelToggleMostrar?: string;
  ariaLabelToggleOcultar?: string;
  ariaDescribedBy?: string;
}

export interface ReglasPoliticaPasswordUI {
  longitudMinima: boolean;
  tieneMayuscula: boolean;
  tieneMinuscula: boolean;
  tieneNumero: boolean;
  coinciden: boolean;
  distintaActual: boolean;
  esValida: boolean;
}

export interface ChecklistPoliticaPasswordProps {
  password: string;
  confirmacion: string;
  passwordActual?: string;
  validarDistintaActual?: boolean;
}

// ==========================================
// 3. LOGIN (mocks/01-login.html — FE-UI-01)
// ==========================================

export type TipoBannerLoginUI =
  | 'reset_exitoso'
  | 'sesion_expirada'
  | 'credenciales_invalidas'
  | 'cuenta_inactiva'
  | 'cuenta_bloqueada'
  | 'error_general';

export interface BannerLoginUI {
  tipo: TipoBannerLoginUI;
  titulo?: string;
  mensaje?: string;
  minutosRestantes?: number;
}

export interface LoginFormValuesUI {
  correo: string;
  password: string;
  recordarDispositivo: boolean;
}

export interface FormularioLoginProps {
  estaCargando: boolean;
  banner: BannerLoginUI | null;
  correoInicial?: string;
  onSubmit: (datos: LoginFormValuesUI) => void | Promise<void>;
  onLimpiarBanner?: () => void;
}

// ==========================================
// 4. RECUPERAR CONTRASEÑA (mocks/02 — FE-UI-01)
// ==========================================

export type EstadoRecuperarPasswordUI = 'formulario' | 'enviando' | 'enviado';

export type TipoErrorRecuperarPasswordUI =
  | 'formato_correo'
  | 'limite_solicitudes'
  | 'error_red';

export interface ErrorRecuperarPasswordUI {
  tipo: TipoErrorRecuperarPasswordUI;
  mensaje: string;
}

export interface FormularioRecuperarPasswordProps {
  estado: EstadoRecuperarPasswordUI;
  error: ErrorRecuperarPasswordUI | null;
  mensajeConfirmacion?: string | null;
  onSubmit: (correo: string) => void | Promise<void>;
  onIntentarOtroCorreo: () => void;
}

// ==========================================
// 5. RESTABLECER CONTRASEÑA (mocks/03 — FE-UI-02)
// ==========================================

export type EstadoRestablecerPasswordUI =
  | 'validando'
  | 'valido'
  | 'guardando'
  | 'expirado'
  | 'exito';

export interface FormularioRestablecerPasswordProps {
  estado: EstadoRestablecerPasswordUI;
  errorEnvio: string | null;
  onSubmit: (nuevaPassword: string) => void | Promise<void>;
}

// ==========================================
// 6. ACTIVAR CUENTA POR INVITACIÓN (mocks/04 — FE-UI-02)
// ==========================================

export type EstadoActivarCuentaUI =
  | 'validando'
  | 'valida'
  | 'activando'
  | 'centro_ocupado'
  | 'invalida';

export interface DatosInvitacionUI {
  nombreCompleto: string;
  iniciales: string;
  correo: string;
  rol: RolInvitableApi;
  rolEtiqueta: string;
  centro: CentroResumenUI | null;
  expiraEnTexto: string;
}

export interface VistaActivarCuentaProps {
  estado: EstadoActivarCuentaUI;
  invitacion: DatosInvitacionUI | null;
  centroOcupadoClave?: string | null;
  errorEnvio: string | null;
  onSubmit: (password: string) => void | Promise<void>;
}

// ==========================================
// 7. USUARIO SIN CENTRO (mocks/05 — FE-UI-02)
// ==========================================

export interface VistaSinCentroProps {
  nombreUsuario: string;
  inicialesUsuario: string;
  rol: 'CONTRALOR' | 'AUDITOR';
  rolEtiqueta: string;
  fueRedirigido403: boolean;
  estaVerificando: boolean;
  mostrarAvisoSinCambios: boolean;
  estaCerrandoSesion?: boolean;
  toastMensaje?: string | null;
  onCerrarToast?: () => void;
  onVerificarAsignacion: () => void | Promise<void>;
  onAbrirCambiarPassword: () => void;
  onCerrarSesion: () => void | Promise<void>;
}

// ==========================================
// 8. HEADER PERFIL Y MODALES DE SEGURIDAD (mocks/07 — FE-UI-03)
// ==========================================

export interface HeaderPoaProps {
  tituloPantalla?: string;
  nombreUsuario?: string;
  cargoUsuario?: string;
  correoUsuario?: string;
  rolEtiqueta?: string;
  centroClave?: string | null;
  urlImagenPerfil?: string;
  onAbrirCambiarPassword?: () => void;
  onAbrirLogoutGlobal?: () => void;
  onCerrarSesion?: () => void | Promise<void>;
}

export type TipoErrorCambiarPasswordUI =
  | 'password_actual_incorrecta'
  | 'password_invalida'
  | 'error_red';

export interface ErrorCambiarPasswordUI {
  tipo: TipoErrorCambiarPasswordUI;
  mensaje: string;
}

export interface CambiarPasswordFormValuesUI {
  passwordActual: string;
  nuevaPassword: string;
}

export interface ModalCambiarPasswordProps {
  estaAbierto: boolean;
  estaGuardando: boolean;
  error: ErrorCambiarPasswordUI | null;
  onCerrar: () => void;
  onConfirmar: (
    datos: CambiarPasswordFormValuesUI,
  ) => void | Promise<boolean | void>;
}

export interface ModalConfirmarLogoutGlobalProps {
  estaAbierto: boolean;
  estaCerrando: boolean;
  errorMensaje?: string | null;
  onCancelar: () => void;
  onConfirmar: () => void | Promise<void>;
}
