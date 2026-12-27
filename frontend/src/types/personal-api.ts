// frontend/src/types/personal-api.ts
// Alias limpios de los contratos DTO (snake_case) de Gestión de Personal y Gobernanza de Centros
// generados desde docs/sprints/04-auth-y-gobernanza/openapi.yaml (Contract-First).

import type { components, operations } from './generated/auth-gobernanza';

// ==========================================
// 1. ENUMS Y TIPOS BASE
// ==========================================

export type EstadoInvitacionApi = components['schemas']['EstadoInvitacion'];
export type RolInvitablePersonalApi = components['schemas']['RolInvitable'];
export type EstadoUsuarioPersonalApi = components['schemas']['EstadoUsuario'];

export type EstadoInvitacionFiltroQueryApi = NonNullable<
  operations['personalListarInvitaciones']['parameters']['query']
>['estado'];

export type CodigoDeViolacionPersonalApi =
  | 'DOMINIO_CORREO_NO_PERMITIDO'
  | 'CORREO_YA_REGISTRADO'
  | 'USUARIO_EXISTENTE_INACTIVO'
  | 'INVITACION_PENDIENTE_EXISTENTE'
  | 'CENTRO_CON_CONTRALOR_ACTIVO'
  | 'ACCESO_DENEGADO'
  | 'ROL_INVALIDO'
  | 'ESTADO_INVALIDO'
  | 'DATOS_INSUFICIENTES'
  | 'ENTIDAD_REPETIDA';

// ==========================================
// 2. DETALLES DE CONFLICTOS 409
// ==========================================

export interface DetallesUsuarioExistenteInactivoDto {
  usuario_id: string;
  nombre_completo: string;
  rol: 'CONTRALOR' | 'AUDITOR';
  fecha_baja: string | null;
  motivo_baja: string | null;
}

export interface DetallesCentroConContralorActivoDto {
  centro_id: string;
  centro_clave: string;
  contralor_actual_nombre: string;
}

// ==========================================
// 3. PANEL DE GESTIÓN DE PERSONAL (/api/v1/personal/*)
// ==========================================

export type PersonalKpisDto = components['schemas']['PersonalKpisDto'];
export type IntegrantePlantelDto = components['schemas']['IntegrantePlantelDto'];
export type CentroPersonalDto = components['schemas']['CentroPersonalDto'];
export type UsuarioSinCentroDto = components['schemas']['UsuarioSinCentroDto'];
export type UsuarioInhabilitadoDto =
  components['schemas']['UsuarioInhabilitadoDto'];
export type PersonalResumenResponseDto =
  components['schemas']['PersonalResumenResponseDto'];

// ==========================================
// 4. INVITACIONES (/api/v1/personal/invitaciones*)
// ==========================================

export type CrearInvitacionRequestDto =
  components['schemas']['CrearInvitacionRequestDto'];
export type InvitacionItemDto = components['schemas']['InvitacionItemDto'];
export type InvitacionesListResponseDto =
  components['schemas']['InvitacionesListResponseDto'];

// ==========================================
// 5. MOVIMIENTOS, INTERCAMBIO A<->B, BAJAS E HISTORIAL
// ==========================================

export type CambiarCentroUsuarioRequestDto =
  components['schemas']['CambiarCentroUsuarioRequestDto'];
export type CambioCentroResponseDto =
  components['schemas']['CambioCentroResponseDto'];
export type IntercambiarContraloresRequestDto =
  components['schemas']['IntercambiarContraloresRequestDto'];
export type IntercambiarContraloresResponseDto =
  components['schemas']['IntercambiarContraloresResponseDto'];
export type InhabilitarUsuarioRequestDto =
  components['schemas']['InhabilitarUsuarioRequestDto'];
export type ReactivarUsuarioRequestDto =
  components['schemas']['ReactivarUsuarioRequestDto'];
export type EstadoUsuarioResponseDto =
  components['schemas']['EstadoUsuarioResponseDto'];
export type HistorialAdscripcionItemDto =
  components['schemas']['HistorialAdscripcionItemDto'];
export type HistorialCentrosResponseDto =
  components['schemas']['HistorialCentrosResponseDto'];

// ==========================================
// 6. CENTROS — GOBERNANZA GLOBAL (CONTRALOR_GENERAL)
// ==========================================

export type CrearCentroRequestDto =
  components['schemas']['CrearCentroRequestDto'];
export type ActualizarCentroRequestDto =
  components['schemas']['ActualizarCentroRequestDto'];
export type AsignarJefaCentroRequestDto =
  components['schemas']['AsignarJefaCentroRequestDto'];
export type CentroGestionItemDto =
  components['schemas']['CentroGestionItemDto'];
export type CentrosGestionListResponseDto =
  components['schemas']['CentrosGestionListResponseDto'];
